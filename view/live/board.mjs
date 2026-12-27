import {hex,AVR} from './avr.mjs?v=061774ed'
import {Printer,hz} from './printer.mjs?v=de8eaa35'
import {Card} from './card.mjs?v=fbeaf6e6'
import {USB} from './usb.mjs?v=a337e005'

const ports='ABCDEFGHJKL'
const prescale=[0,1,8,64,256,1024,0,0], asyncScale=[0,1,8,32,64,128,256,1024]
class Timer {
  constructor(n,vector) {
    this.n=n
    this.base=[68,128,176,144,160,288][n]
    this.flag=53+n
    this.mask=110+n
    this.small=n===0||n===2
    this.counter=this.base+(this.small?2:4)
    this.compare=this.base+(this.small?3:8)
    this.vector=vector
    this.last=this.count=this.high=0
    this.channels=this.small?2:3
  }
  get(r,i) { return this.small?r[i]:r[i]|r[i+1]<<8 }
  update(r,t) {
    const b=r[this.base+1], div=(this.n===2?asyncScale:prescale)[b&7]
    if(!div){this.last=t;return}
    const ticks=Math.floor((t-this.last)/div)
    if(!ticks) return
    this.last+=ticks*div
    const mode=(r[this.base]&3)|((b>>1)&(this.small?4:12))
    const A=this.get(r,this.compare)
    let top=this.small?255:65535
    if(this.small ? mode===2||mode===5||mode===7 : mode===4||mode===9||mode===11||mode===15) top=A
    else if(!this.small && mode>=8 && !(mode&1)) top=this.get(r,this.base+6)
    else if(!this.small && (mode&3) && mode<8) top=(128<<(mode&3))-1
    const phase=this.small?mode===1||mode===5:mode>0&&mode<4||mode>=8&&mode<=11
    this.top=top
    const period=phase&&top?2*top:top+1
    const prev=this.count, next=prev+ticks
    if(next>=period) r[this.flag]|=1
    for(let k=0;k<this.channels;k++) {
      const v=k?this.get(r,this.compare+k*(this.small?1:2)):A
      if(v<=top && (v>prev?v:period+v)<=next ||
          phase && period-v>prev && period-v<=next) r[this.flag]|=2<<k
    }
    this.count=next%period
    const value=phase && this.count>top?period-this.count:this.count
    r[this.counter]=value
    if(!this.small) r[this.counter+1]=value>>8
  }
}

// Intel HEX carries no chip ID. Check the layout used by the supported
// Rev F build: 38 four-byte JMP vectors, with two distinct USB handlers.
function firmware(source,size,usb) {
  let bytes
  const wrong='This HEX does not match the Play’s AT90USB1286 chip. Choose Play Rev F firmware.'
  const broken='This HEX file is damaged or incomplete. Choose a complete Intel HEX file.'
  try {bytes=hex(source,size)}
  catch(e) {
    if(!usb) throw e
    throw Error(e.message==='Image exceeds flash size'?wrong:broken)
  }
  if(!usb) return bytes
  const words=new Uint16Array(bytes.buffer)
  const boot=(size-8192)/2
  if((words[0]===65535 || (words[0]===0x940c && words[1]>=boot)) &&
      words.subarray(boot).some(w=>w!==65535))
    throw Error('This file contains only a bootloader. Choose the Play firmware instead.')
  for(let i=0;i<38;i++) {
    if(words[2*i]!==0x940c) throw Error(wrong)
    if(words[words[2*i+1]]===65535) throw Error(broken)
  }
  if(words[76]===0x940c || words[21]===words[23]) throw Error(wrong)
  return bytes
}

export class Board {
  constructor(name,source,eeprom,print) {
    this.printer=new Printer(name)
    const {mcu,serial}=this.printer.spec
    const mega=mcu==='atmega2560', usb=mcu==='at90usb1286'
    this.select=this.printer.spec.sd?.select
    if(this.select) {
      this.card=new Card(print)
      if(this.printer.spec.sd.detect) this.printer.inputs[this.printer.spec.sd.detect]=0
    }
    this.cpu=new AVR(firmware(source,mega?262144:131072,usb),mega?0x21ff:usb?0x20ff:0x40ff,this)
    this.r=this.cpu.r
    this.r[84]=1
    this.eeprom=eeprom?hex(eeprom,4096):new Uint8Array(4096).fill(255)
    this.usb=usb?new USB(this):null
    this.uarts=(mega?[25,36,51,54]:usb?[28]:[20,28]).map((vector,i)=>{
      const base=usb?200:i===3?304:192+i*8
      this.r[base]=32
      return {base,vector,tx:0}
    })
    this.charTime=hz*10/(serial.baud||115200)
    this.queue=[]
    this.line=''
    this.next=this.sample=this.rx=this.pending=0
    this.adc=this.watch=this.spi=Infinity
    this.timers=(mega?[21,17,13,32,42,47]:usb?[21,17,13,32]:[16,13,9,32]).map((v,n)=>new Timer(n,v))
    this.timerAt=[]
    for(const a of this.timers) {
      for(let i=a.base;i<a.base+(a.small?5:14);i++) this.timerAt[i]=a
      this.timerAt[a.flag]=this.timerAt[a.mask]=a
    }
    // The timer output compare units override PORT when connected.
    // Use their mean duty for the thermal model, sampled once per ms.
    this.pwm=this.printer.loads.filter(l=>l.pwm).map(load=>{
      const a=this.timers[+load.pwm[0]], k=load.pwm.charCodeAt(1)-65
      return {load,a,shift:6-2*k,ocr:a.compare+k*(a.small?1:2)}
    })
    this.gpio=[]
    for(let n=0;n<(mega?11:usb?6:4);n++) {
      const base=n<7?32+3*n:256+3*(n-7)
      const pins=Array.from({length:8},(_,i)=>'P'+ports[n]+i)
      for(let i=0;i<3;i++) this.gpio[base+i]={base,pins}
    }
  }
  send(text) {
    this.printer.time=this.cpu.cycles
    this.printer.emit('serial',{dir:'to',text})
    this.queue.push(...new TextEncoder().encode(text+'\n'))
  }
  out(v) {
    if(v===10) {
      this.printer.time=this.cpu.cycles
      this.printer.emit('serial',{dir:'from',text:this.line})
      this.line=''
    } else if(v!==13 && this.line.length<4096) this.line+=String.fromCharCode(v)
  }
  read(i) {
    const r=this.r,g=this.gpio[i]
    if(g && i===g.base) {
      let v=r[i+2]
      for(let k=0;k<8;k++) {
        const p=this.printer.inputs[g.pins[k]]
        if(p!=null && !(r[i+1]&(1<<k))) v=(v&~(1<<k))|(p<<k)
      }
      return v
    }
    if(this.usb && i>=216 && i<=244) return this.usb.read(i)
    const timer=this.timerAt[i]
    if(timer) {
      timer.update(r,this.cpu.cycles)
      if(!timer.small && i===timer.counter) timer.high=r[i+1]
      if(!timer.small && i===timer.counter+1) return timer.high
    }
    if(i>=192 && (i&7)===6 && this.uarts.some(u=>u.base+6===i)) r[i-6]&=127
    return r[i]
  }
  write(i,v) {
    const r=this.r,g=this.gpio[i], t=this.cpu.cycles
    if(g) {
      const p=g.base+2
      if(i===g.base){i=p;v^=r[p]}
      const old=r[p]&r[p-1]
      r[i]=v
      const now=r[p]&r[p-1]
      for(let k=0;k<8;k++) if((now^old)&1<<k) this.printer.output(g.pins[k],now>>k&1,t)
      if(this.card && this.printer.pins[this.select] && g.pins.includes(this.select)) this.card.release()
      return
    }
    if(this.usb && i>=216 && i<=244) return this.usb.write(i,v)
    const a=this.timerAt[i]
    if(a) {
      a.update(r,t)
      if(i===a.flag) v=r[i]&~v
      if(!a.small && i===a.counter+1) {a.high=v;return}
      if(!a.small && i===a.counter) r[i+1]=a.high
      r[i]=v
      if(i===a.counter) a.count=a.get(r,i)
      return
    }
    if(i===63) {
      const addr=(r[65]|r[66]<<8)&4095
      if(v&1) r[64]=this.eeprom[addr]
      if((v&2) && (r[i]&4)) this.eeprom[addr]=r[64]
      v&=~3
    }
    if(i===122 && v&64) this.adc=t+13*(1<<Math.max(1,v&7))
    if(i===78) {this.spi=t+32;r[77]&=127;v=this.card && !this.printer.pins[this.select]?this.card.transfer(v):255}
    if(i===188 && v&128) { // TWI start, then no device acknowledges the address
      r[185]=v&32?8:32
      if(v&16) v&=~128
      v&=~48
    }
    if(i===73 && this.usb && v&2) v|=1
    if(i>=192) for(const u of this.uarts) {
      if(i===u.base) v=(r[i]&160)|(r[i]&~v&64)|(v&3)
      if(i===u.base+6) {
        this.out(v)
        r[u.base]&=~96
        u.tx=t+this.charTime
      }
    }
    r[i]=v
    if(i===96) this.wdr()
  }
  wdr() {
    const v=this.r[96]
    this.watch=v&72?this.cpu.cycles+256000*2**((v&7)|((v>>2)&8)):Infinity
  }
  tick() {
    const t=this.cpu.cycles,r=this.r
    this.next=t+96
    if(t>=this.sample) {
      for(const {load,a,shift,ocr} of this.pwm) {
        const mode=(r[a.base]>>shift)&3
        const duty=Math.min(1,a.get(r,ocr)/(a.top||255))
        load.pwmDuty=mode>=2?(mode===2?duty:1-duty):null
      }
      this.printer.advance(t)
      this.sample=t+16000
    }
    if(t>=this.adc) {
      let val=this.printer.adc[(r[124]&7)|(r[123]&8)]
      if(r[124]&32) val<<=6
      r[120]=val;r[121]=val>>8;r[122]=r[122]&~64|16
      this.adc=Infinity
    }
    if(t>=this.spi) {r[77]|=128;this.spi=Infinity}
    if(t>=this.watch) {
      if(r[96]&64) {r[96]|=128;this.wdr()}
      else {
        this.cpu.pc=0
        r[95]=0;r[84]=8
        this.watch=Infinity
      }
    }
    this.pending=0
    for(const a of this.timers) {
      if(!r[a.mask]) continue // Polled timers catch up on register access.
      a.update(r,t)
      this.pending|=r[a.flag]&r[a.mask]
    }
    for(const u of this.uarts) {
      const i=u.base
      if(u.tx && t>=u.tx){u.tx=0;r[i]|=96}
      if(!this.usb && i===192 && this.queue.length && t>=this.rx && (r[i+1]&16) && !(r[i]&128)) {
        r[i+6]=this.queue.shift()
        r[i]|=128
        this.rx=t+this.charTime
      }
      this.pending|=r[i]&r[i+1]&224
    }
    if(this.usb) this.pending|=this.usb.tick(t)
    this.pending|=r[96]&128
    if((r[188]&133)===133) this.pending|=1
  }
  interrupt() {
    const r=this.r,c=this.cpu
    let vector=this.usb?.vector()||100, flag=0,bit=0
    if(vector===100 && (r[188]&133)===133) vector=c.long?39:this.usb?36:26
    if(r[96]&128) {vector=c.long?12:this.usb?12:8;flag=96;bit=128}
    for(const a of this.timers) {
      const mask=r[a.flag]&r[a.mask]
      if(!mask) continue
      for(let k=0;k<(a.small?3:4);k++) {
        const m=[2,4,8,1][a.small && k===2?3:k]
        let v=a.vector+k
        if(!c.long && !this.usb && !a.small && k===3) v--
        if((mask&m) && v<vector) {vector=v;flag=a.flag;bit=m}
      }
    }
    for(const u of this.uarts) {
      const m=r[u.base]&r[u.base+1]&224
      if(!m) continue
      const v=u.vector+(m&128?0:m&32?1:2)
      if(v<vector){vector=v;flag=u.base;bit=v===u.vector+2?64:0}
    }
    this.pending=0
    if(vector===100) return
    r[flag]&=~bit
    r[95]&=127
    c.call(c.pc)
    c.pc=vector*2
    c.cycles+=4+Number(c.long)
  }
}
