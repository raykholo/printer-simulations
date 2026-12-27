// Flash is byte addressed in HEX and LPM, word addressed in PC and return addresses.
export function hex(text, size) {
  const bytes = new Uint8Array(size).fill(255)
  let base = 0, count = 0, ended = false
  for (const line of text.trim().split(/\s+/)) {
    if (ended || line.length>521 || !/^:(?:[\da-f]{2})+$/i.test(line)) throw Error('Invalid Intel HEX')
    const b = line.slice(1).match(/../g).map(x => parseInt(x,16))
    if (b.length !== b[0]+5 || (b.reduce((a,v)=>a+v,0)&255)) throw Error('HEX checksum or length')
    const addr = b[1]*256+b[2], type = b[3]
    if (!type) {
      if (base+addr+b[0]>size) throw Error("Image exceeds flash size")
      bytes.set(b.slice(4,-1), base+addr)
      count += b[0]
    } else if (addr || b[0]!==[0,0,2,4,2,4][type]) throw Error('Invalid HEX record')
    else if (type===2 || type===4) base = (b[4]*256+b[5])*(type===2?16:65536)
    else if (type===1) ended=true
  }
  if (ended && count) return bytes
  throw Error('Incomplete HEX')
}

const wide = w => (w&0xfe0c)===0x940c || (w&0xfc0f)===0x9000
const signed = (n,b) => n<<(32-b)>>(32-b)
const reg = i => 'r['+i+']'
const pair = i => '(r['+i+']|r['+(i+1)+']<<8)'
const put = (i,v) => 'u='+v+';r['+i+']=u;r['+(i+1)+']=u>>8;'

// Only decoded integer operands enter generated code. Stop at branches and
// interrupt enables so the board can dispatch pending vectors.
export class AVR {
  constructor(flash, ramEnd, io) {
    this.flash = flash
    this.words = new Uint16Array(flash.buffer)
    this.long = flash.length > 131072
    this.r = new Uint8Array(65536)
    this.r[93] = ramEnd
    this.r[94] = ramEnd>>8
    this.io = io
    this.pc = this.cycles = this.defer = 0
    this.blocks = []
    this.hits = null
  }
  read(i) { return i>=32 && i<512 ? this.io.read(i) : this.r[i] }
  write(i,v) {
    if (i>=32 && i<512) this.io.write(i,v&255)
    else this.r[i]=v
  }
  push(v) {
    const r=this.r, p=r[93]|r[94]<<8
    r[p]=v
    r[93]=p-1
    r[94]=(p-1)>>8
  }
  pop() {
    const r=this.r, p=(r[93]|r[94]<<8)+1
    r[93]=p
    r[94]=p>>8
    return r[p]
  }
  call(pc) {
    this.push(pc)
    this.push(pc>>8)
    if(this.long) this.push(pc>>16)
  }
  ret() { return (this.long?this.pop()<<16:0) | this.pop()<<8 | this.pop() }
  // V and N determine S. CPC and SBC propagate the previous zero flag.
  flags(x,v,mask,extra,chain=false) {
    const s=this.r[95], n=x>>5&4
    this.r[95]=(s&mask)|extra|n|v|((n^(v>>1))<<2)|((x&255)?0:chain?s&2:2)
    return x
  }
  alu(a,b,sub,carry) {
    const c=carry?this.r[95]&1:0
    const x=sub?a-b-c:a+b+c
    const v=((a^x)&(sub?a^b:~(a^b))&128)>>4
    return this.flags(x,v,192,(x>>8&1)|((a^b^x)&16)<<1,sub&&carry)
  }
  shift(a,x) { return this.flags(x,((a&1)^(x>>7))<<3,224,a&1) }
  word(a,b) {
    const x=a+b, n=x>>13&4, v=((a^x)&(b<0?a:x)&32768)>>12
    this.r[95]=(this.r[95]&224)|n|v|((n^(v>>1))<<2)|((x&65535)?0:2)|(x>>16&1)
    return x
  }
  run(end) {
    while(this.cycles<end) {
      if(this.cycles>=this.io.next) this.io.tick()
      if((this.r[95]&128) && !this.defer && this.io.pending) this.io.interrupt()
      this.defer=0
      const pc=this.pc
      if(this.hits) this.hits[pc]++
      const block=this.blocks[pc] || (this.blocks[pc]=this.compile(pc))
      this.pc=block(this,this.r)
    }
  }
  compile(pc) {
    // SBIW pair,1 / BRNE or BRCC back to the same instruction.
    // Collapse complete iterations only, retaining the last subtraction's flags.
    const first=this.words[pc], branch=this.words[pc+1]
    if((first&0xffcf)===0x9701 && (branch===0xf7f1 || branch===0xf7f0)) {
      const p=24+(first>>3&6), zero=branch===0xf7f1
      return (c,r)=>{
        const start=r[p]|r[p+1]<<8
        const total=zero?(start||65536):start+1
        const n=Math.min(total,Math.max(1,Math.ceil((c.io.next-c.cycles)/4)))
        const x=c.word((start-n+1)&65535,-1)
        r[p]=x
        r[p+1]=x>>8
        c.cycles+=4*n-(n===total)
        return n===total?pc+2:pc
      }
    }
    let code='let u,a,b,x;', cost=0
    const finish=(dest=pc)=>new Function('c','r',code+'c.cycles+='+cost+';return '+dest+';')
    const blockSize=24
    for(let j=0;j<blockSize;j++) {
      const w=this.words[pc++], d=w>>4&31, f=(w&15)|(w>>5&16)
      const D=reg(d), R=reg(f), K=(w&15)|(w>>4&240), H=reg(d|16)
      const bit=1<<(w&7), io=32+(w>>3&31), lo=w&15, op=w>>10
      const rel=pc+signed(w&4095,12), Z=pair(30)
      const skip=cond=>{
        const n=wide(this.words[pc])?2:1
        code+='if('+cond+'){c.cycles+='+(cost+n)+';return '+(pc+n)+';}'
        return finish()
      }
      cost++
      if(w===undefined) throw Error('PC outside flash')
      if(!w) continue
      if((w>>8)===1) code+=put(2*(d&15),pair(2*lo))
      else if((w>>8)===2 || (w>>8)===3 || op===39) {
        const frac=w>>8===3 && (w&136)
        let l=D,h=R
        if(w>>8===2) {l='('+H+'<<24>>24)';h=reg(lo+16)}
        if(w>>8===3) {
          l=reg(16+(d&7)); h=reg(16+(lo&7))
          if((w&128)||!(w&8)) l='('+l+'<<24>>24)'
          if((w&136)===128) h='('+h+'<<24>>24)'
        }
        code+='x='+l+'*'+h+';'+put(0,frac?'x<<1':'x')+'r[95]=(r[95]&252)|(x>>15&1)|((u&65535)?0:2);'
        cost++
      } else if(op===4) return skip(D+'==='+R)
      else if(op>=1 && op<=7) {
        code+=([1,5].includes(op)?'':D+'=')+'c.alu('+D+','+R+','+![3,7].includes(op)+','+[1,2,7].includes(op)+');'
      } else if(op>=8 && op<=10) code+=D+'=c.flags('+D+['&','^','|'][op-8]+R+',0,225,0);'
      else if(op===11) code+=D+'='+R+';'
      else if(w>=0x3000 && w<0x6000) code+=(w<0x4000?'':H+'=')+'c.alu('+H+','+K+',true,'+((w>>12)===4)+');'
      else if(w>=0x6000 && w<0x8000) code+=H+'=c.flags('+H+(w<0x7000?'|':'&')+K+',0,225,0);'
      else if((w&0xd000)===0x8000 || (w&0xfc00)===0x9000) {
        const disp=(w&0xd000)===0x8000, store=w&512
        cost++
        if(!disp && lo===15) code+=store?'c.push('+D+');':D+'=c.pop();'
        else if(!disp && !(w&512) && lo>=4 && lo<=7) {
          code+=D+'=c.flash['+Z+(lo>=6?'|r[91]<<16':'')+'];'
          if(lo&1) code+=put(30,Z+'+1')+(lo===7?'if(u===65536)r[91]++;':'')
          cost++
        } else {
          const p=disp?(w&8?28:30):lo>=12?26:lo>=8?28:30
          let addr=pair(p)
          if(disp) addr+='+'+((w&7)|(w>>7&24)|(w>>8&32))
          else if(!lo) addr=this.words[pc++]
          else if((lo&3)===2) code+=put(p,addr+'-1')
          code+=store?'c.write('+addr+','+D+');':D+'=c.read('+addr+');'
          if(!disp && (lo&3)===1) code+=put(p,pair(p)+'+1')
        }
      } else if((w&0xfe0c)===0x940c) {
        const target=this.words[pc++]|((w&1)|(w>>3&62))<<16
        cost+=2
        if(w&2){code+='c.call('+pc+');';cost+=1+Number(this.long)}
        return finish(target)
      } else if(w===0x9508 || w===0x9518) {
        if(w===0x9518) code+='r[95]|=128;c.defer=1;'
        cost+=3+Number(this.long)
        return finish('c.ret()')
      } else if((w&0xfeef)===0x9409) {
        if(w&256){code+='c.call('+pc+');';cost+=1+Number(this.long)}
        cost++
        return finish(Z+(w&16?'|r[92]<<16':''))
      } else if((w&0xff0f)===0x9408) {
        const m=1<<(w>>4&7)
        code+='r[95]'+(w&128?'&='+~m:'|='+m)+';'
        if(w===0x9478){code+='c.defer=1;';return finish()}
      } else if(w===0x95a8) code+='c.io.wdr();'
      else if(w===0x9588) return finish()
      else if(w===0x95c8 || w===0x95d8) {
        code+='r[0]=c.flash['+Z+(w&16?'|r[91]<<16':'')+'];'
        cost+=2
      } else if((w&0xfe00)===0x9400) {
        const expr={
          0:'c.flags(~a,0,224,1)',1:'c.alu(0,a,true,false)',2:'a<<4|a>>4',
          3:'c.flags(a+1,a===127?8:0,225,0)',5:'c.shift(a,(a>>1)|(a&128))',
          6:'c.shift(a,a>>1)',7:'c.shift(a,(a>>1)|((r[95]&1)<<7))',
          10:'c.flags(a-1,a===128?8:0,225,0)'
        }[lo]
        if(!expr) throw Error('Unsupported opcode '+w.toString(16)+' at '+(pc-1))
        code+='a='+D+';'+D+'='+expr+';'
      } else if((w&0xfe00)===0x9600) {
        const p=24+(d&3)*2, k=(lo|(w>>2&48))*(w&256?-1:1)
        code+=put(p,'c.word('+pair(p)+','+k+')')
        cost++
      } else if((w&0xfc00)===0x9800) {
        if(w&256) return skip((w&512?'':'!')+'(c.read('+io+')&'+bit+')')
        code+='c.write('+io+',c.read('+io+')'+(w&512?'|'+bit:'&'+~bit)+');'
        cost++
      } else if(w>>12===11) {
        const i=32+lo+(w>>5&48)
        // GCC restores SREG between SPH and SPL. Never dispatch an interrupt
        // with only the high byte of the new stack pointer installed.
        if(i===95 && (w&2048) && j+1===blockSize) code+='c.defer=1;'
        code+=w&2048?'c.write('+i+','+D+');':D+'=c.read('+i+');'
      } else if(w>>12===12 || w>>12===13) {
        if(w&4096){code+='c.call('+pc+');';cost+=1+Number(this.long)}
        cost++
        return finish(rel)
      } else if(w>>12===14) code+=H+'='+K+';'
      else if((w&0xf800)===0xf000) {
        code+='if('+(w&1024?'!':'')+'(r[95]&'+bit+')){c.cycles+='+(cost+1)+';return '+(pc+signed(w>>3&127,7))+';}'
        return finish()
      } else if(w>=0xfc00) return skip((w&512?'':'!')+'('+D+'&'+bit+')')
      else if(w>=0xf800) code+=w&512?'r[95]=(r[95]&191)|(('+D+'&'+bit+')?64:0);':D+'=('+D+'&'+~bit+')|((r[95]&64)?'+bit+':0);'
      else throw Error('Unknown instruction '+w)
    }
    return finish()
  }
}
