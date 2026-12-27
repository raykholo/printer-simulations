// One unacknowledged message and one pending snapshot. Only deposited
// plastic needs to survive skipped positions. Match the CAD mesh capacity.
export const capacity=120000
export class Snapshot {
  constructor() {
    this.state=new Map()
    this.serial=[]
    this.segments=[]
    this.position={e:0}
    this.high=0
    this.count=0
  }
  collect(events) {
    for(let i=0;i<events.length;i++) {
      const e=events[i]
      if(e.kind==='serial') {
        if(this.serial.length===400) this.serial.shift()
        this.serial.push(e)
        continue
      }
      if(e.kind==='axis') {
        // Printer.advance emits all changed axes together every 25 ms.
        const p=this.position, q={...p}
        while(events[i]?.kind==='axis' && events[i].t===e.t) {
          const a=events[i++]
          q[a.axis]=a.pos
          this.state.set('axis:'+a.axis,a)
        }
        i--
        if(q.e>this.high && Math.abs(q.z-p.z)<.05 && Math.hypot(q.x-p.x,q.y-p.y)>.02) {
          if(this.count<capacity) this.segments.push([p.x,p.y,q.x,q.y,q.z])
          this.count++
        }
        this.high=Math.max(this.high,q.e)
        this.position=q
      } else {
        const key=e.kind+':'+(e.heater??e.name??e.motor??'')
        if(e.kind==='knob') e.turn+=this.state.get(key)?.turn??0
        this.state.set(key,e)
      }
    }
  }
  take() {
    const events=[...this.state.values(),...this.serial].sort((a,b)=>a.t-b.t)
    this.state.clear()
    this.serial.length=0
    const segments=this.segments
    this.segments=[]
    return {events,segments,full:this.count>capacity}
  }
}

// The worker clock advances even in batches without motion or panel changes.
export class LiveFrame {
  seconds=0
  position={}
  pending={}
  receive({seconds,events}) {
    this.seconds=seconds
    for(const e of events) if(e.kind==='axis') this.pending[e.axis]=e.pos
  }
  draw() {
    Object.assign(this.position,this.pending)
    return this.seconds
  }
}
