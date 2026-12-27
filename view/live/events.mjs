// Both the original event stream and the in-browser board drive the same scene.
export function connect(source,scene) {
  const {tr,ev,sigs,put1,all,apply,dial,screens,mm,attach,sound,clock}=scene
  const {beads,beadAt,place,pA,pC,M1}=scene
  function deposit(x,y,X,Y,z) {
    if(beads.count>=beads.instanceMatrix.count) return
    beadAt(place(x,y,z,pA),place(X,Y,z,pC),.45,.2,M1)
    beads.setMatrixAt(beads.count++,M1)
    beads.instanceMatrix.needsUpdate=true
  }
  let last,high=0,first=true
  function receive(events,segments=[]) {
    for(const e of events) {
      const {t,kind,name}=e
      if(kind==='knob') dial?.append(t,e.turn)
      else if(kind==='screen' && e.frame) {
        const spec=mm.screens?.find(s=>s.name===name)
        if(spec && !screens.has(name)) attach(spec,{...e,frames:[]})
        screens.get(name)?.append(e)
      } else if(kind==='beep') sound?.append(e)
      else if(kind==='axis' && !source.latest && tr[e.axis]) {
        // Event streams supply individual steps. Local boards supply segments.
        const k=tr[e.axis]
        if(t-k.t.at(-1)>.15) {k.t.push(t-.1);k.p.push(k.p.at(-1))}
        k.t.push(t)
        k.p.push(e.pos)
        const p=all(t)
        if(last && p.e>high+1e-4 && Math.abs(p.z-last.z)<.05 &&
           Math.hypot(p.x-last.x,p.y-last.y)>.02)
          deposit(last.x,last.y,p.x,p.y,p.z)
        high=Math.max(high,p.e)
        last=p
      } else if(kind==='heater') ev.push([t,'heater',e.heater,e.temp,e.duty||0])
      else if(kind==='fan') ev.push([t,'fan',name,e.duty])
      else if(kind==='endstop') {
        ev.push([t,'switch',name,e.pressed])
        const k=sigs['switch '+name]
        if(k) put1(k,t,+!!e.pressed)
      } else if(kind==='led') {
        if(sigs[name]) put1(sigs[name],t,Math.min(1,Math.max(0,e.level)))
      } else if(kind==='motor') ev.push([t,'motor',e.motor,e.on])
      else if(kind==='serial' && e.dir!=='check') {
        const m=/^T0:[\d.]+ \/([\d.]+)/.exec(e.text)
        ev.push(m?[t,'target','extruder',+m[1]]:[t,'say',e.dir,e.text])
      }
    }
    if(source.latest) {
      for(const e of ev) apply(e)
      clock(source.latest.seconds,ev.some(e=>e[1]==='say'))
      ev.length=0
      for(const segment of segments) deposit(...segment)
    } else if(events.length) {
      clock(events.at(-1).t,false,first)
      first=false
    }
  }
  if(source.subscribe) source.subscribe(receive)
  else {
    const es=new EventSource(source.events)
    es.onmessage=m=>receive(JSON.parse(m.data))
  }
}
