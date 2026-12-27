import {machines,physics} from './spec.mjs?v=dbece544'
export {machines}
export const hz=16000000

function adc(name,t) {
  const {table,pullup,gain}=physics.sensors[name]
  let ohms
  if(table) {
    let i=1
    while(i<table.length-1 && table[i][0]<t) i++
    const [a,b]=table[i-1], [c,d]=table[i]
    ohms=b+(d-b)*Math.min(1,Math.max(0,(t-a)/(c-a)))
  } else ohms=100*(1+.0039083*t-5.775e-7*t*t)
  return Math.min(1023,Math.floor(1023*(gain||1)*ohms/(pullup+ohms)))
}

// ST7920 serial interface. A sync byte selects instruction or data, then
// each pair of padded nibbles transfers a byte. Columns 8..15 wrap below.
class Display {
  constructor() {
    this.bits=new Uint8Array(1024)
    this.n=this.addr=this.row=this.col=0
  }
  clock(bit) {
    this.shift=(this.shift<<1|bit)&255
    if(++this.n!==8) return
    this.n=0
    const v=this.shift
    if((v&248)===248){this.data=v&2;this.high=null;return}
    if(this.high==null){this.high=v&240;return}
    const byte=this.high|(v>>4)
    this.high=null
    if(this.data) {
      const i=(this.row+(this.col>=16?32:0))*16+(this.col&15)
      this.dirty ||= this.bits[i]!==byte
      this.bits[i]=byte
      this.col=(this.col+1)&31
      this.addr=0
    } else if(byte&128) {
      if(this.addr) this.col=(byte&15)*2
      else this.row=byte&31
      this.addr^=1
    } else this.addr=0
  }
}

export class Printer {
  constructor(name) {
    this.spec=machines[name]
    this.time=this.last=this.sample=0
    this.events=[]
    this.pins={}
    this.inputs={}
    this.adc=new Uint16Array(16).fill(1023)
    this.axes={}
    this.controls=[]
    this.loads=[]
    for(const [key,a] of Object.entries(this.spec.axes)) {
      const axis=key.toLowerCase()
      this.axes[axis]={...a,pos:a.start||0,steps:0,net:0}
    }
    for(const [key,h] of Object.entries({...this.spec.heaters,...this.spec.fans})) {
      this.loads.push({...h,key,sensorName:h.sensor,temp:physics.ambient,sensor:physics.ambient,max:physics.ambient,
        watts:physics.heaters[h.physics],sum:0,last:0,level:0})
    }
    if(this.spec.screen) {
      this.display=new Display()
      for(const p of this.spec.screen.knob.slice(0,3)) this.inputs[p]=1
    }
    if(this.spec.sd?.detect) this.inputs[this.spec.sd.detect]=1
    this.switches()
    this.advance(0)
  }
  emit(kind,data) { this.events.push({t:this.time/hz,kind,...data}) }
  switches() {
    for(const s of Object.values(this.spec.switches)) {
      const a=s.axis.toLowerCase(), p=this.axes[a].pos
      let hit=s.side==='max'?p>=s.at-1e-7:p<=s.at+1e-7
      if(hit && s.probe) {
        const {x,y,bed_x,bed_y}=s.probe
        const X=this.axes.x.pos+x,Y=this.axes.y.pos+y
        hit=X>=0 && Y>=0 && X<=bed_x && Y<=bed_y
      }
      const value=+(hit===(s.closed==='high'))
      if(this.inputs[s.pin]!==value) this.emit('endstop',{name:a,pressed:+hit})
      this.inputs[s.pin]=value
    }
  }
  output(pin,v,time) {
    this.time=time
    this.pins[pin]=v
    if(this.display) {
      const [cs,data,clk]=this.spec.screen.pins
      if(pin===cs && !v) this.display.n=0
      if(pin===clk && v && this.pins[cs]) this.display.clock(this.pins[data]||0)
    }
    for(const axis in this.axes) {
      const a=this.axes[axis]
      if(pin===a.enable) this.emit('motor',{motor:axis,on:+!v})
      if(pin!==a.step || !v || this.pins[a.enable]) continue
      const sign=!!this.pins[a.dir]===(a.minus==='high')?-1:1
      a.steps++
      a.net+=sign
      a.pos=(a.start||0)+a.net/a.steps_per_mm
      if(a.travel) {
        a.pos=Math.max(a.travel[0],Math.min(a.travel[1],a.pos))
        if(a.pos===a.travel[0] || a.pos===a.travel[1]) a.net=Math.round((a.pos-a.start)*a.steps_per_mm)
        this.switches()
      }
    }
    for(const l of this.loads) if(l.pin===pin) {
      l.sum+=(time-l.last)*l.level
      l.level=v
      l.last=time
    }
  }
  knob(turn) {
    if(!this.display) return
    const [a,b,button]=this.spec.screen.knob
    // A full detent takes 140 ms to stay below menu acceleration.
    // Preserve the last edge's hold time when several turns are queued.
    let t=Math.max(this.time,this.knobReady||0)
    if(!turn) {
      this.controls.push([t,button,0],[t+.12*hz,button,1])
      t+=.4*hz
    }
    else {
      this.emit('knob',{turn})
      for(let i=0;i<Math.abs(turn);i++) for(const p of turn>0?[b,a,b,a]:[a,b,a,b]) {
        this.controls.push([t,p,null])
        t+=hz*.035
      }
    }
    this.knobReady=t
  }
  advance(time) {
    this.time=time
    while(this.controls.length && this.controls[0][0]<=time) {
      const [,p,v]=this.controls.shift()
      this.inputs[p]=v??(1-this.inputs[p])
    }
    const dt=(time-this.last)/hz, report=time>=this.sample
    for(const l of this.loads) {
      l.duty=l.pwmDuty??(l.sum+(time-l.last)*l.level)/(time-this.last||1)
      l.last=time
      l.sum=0
      l.total=(l.total||0)+l.duty*dt
    }
    const fan=this.loads.find(l=>l.key==='part')?.duty||0
    for(const l of this.loads) {
      const duty=l.total/((time-(this.prev||0))/hz||1)
      if(l.watts) {
        const {power,heat_capacity,loss,loss_fan,follow}=l.watts
        l.temp+=dt*(power*l.duty-(loss+fan*loss_fan)*(l.temp-physics.ambient))/heat_capacity
        l.sensor+=dt*follow*(l.temp-l.sensor)
        l.max=Math.max(l.max,l.sensor)
        this.adc[l.adc]=adc(l.sensorName,l.sensor)
        if(report) this.emit('heater',{heater:l.key.replace('nozzle','extruder'),temp:l.temp,sensor:l.sensor,duty})
      } else if(report) this.emit('fan',{name:l.key,duty})
      if(report) l.total=0
    }
    this.last=time
    if(!report) return
    this.prev=time
    this.sample=time+hz*.025
    for(const [axis,a] of Object.entries(this.axes)) if(a.prev!==a.pos) {
      this.emit('axis',{axis,pos:a.pos})
      a.prev=a.pos
    }
    if(this.display?.dirty) {
      this.emit('screen',{name:'lcd',w:128,h:64,frame:btoa(String.fromCharCode(...this.display.bits))})
      this.display.dirty=false
    }
  }
}
