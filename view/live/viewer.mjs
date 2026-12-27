import {controls} from './controls.mjs?v=3ccca130'
import {capacity,LiveFrame} from './stream.mjs?v=9f44f432'
import {connect} from './events.mjs?v=87023ba9'

const $=s=>document.querySelector(s)

// Leave the recorded mesh and its timeline intact. Reuse one live mesh across
// restarts, then release its instance buffers and geometry on return.
export function start(entry,name,save,restore) {
  const saved=save(), original=saved.beads, bed=original.parent
  const {THREE,run}=window.sim
  const geometry=original.geometry.clone()
  geometry.setAttribute('wall',new THREE.InstancedBufferAttribute(new Float32Array(capacity).fill(1),1))
  const beads=new THREE.InstancedMesh(geometry,original.material,capacity)
  beads.onBeforeRender=original.onBeforeRender
  beads.frustumCulled=false
  bed.remove(original)
  bed.add(beads)
  const style=document.createElement('link')
  style.rel='stylesheet'
  style.href=new URL('./viewer.css?v=5f5e3405',import.meta.url)
  document.head.append(style)
  const panel=document.createElement('section')
  panel.id='board'
  panel.innerHTML=`
    <label>Play Rev F HEX <input type="file" accept=".hex"></label>
    <output>Choose firmware to start.</output>
    <div class="actions"><button class="btn" disabled>Pause</button><button class="btn" disabled>Restart</button>
      <button class="btn" title="${run?'Back to recorded run':'Back to model'}">Back</button></div>
    <div class="serial-print"></div>
    <form id="live" novalidate><input aria-label="G-code" placeholder="M105" maxlength="95">
      <button class="btn">Send</button></form>`
  entry.after(panel)
  entry.lastChild.hidden=true
  document.body.classList.add('live')
  $('#t1').hidden=true
  const statusFold=$('#fS'), originalLabel=statusFold.textContent
  statusFold.textContent='Temperatures, fans and motors'
  for(const id of ['heaters','switches','phase']) $('#'+id).hidden=false
  $('#fans').inert=$('#axes').inert=true
  const input=panel.querySelector('input'), status=panel.querySelector('output')
  const [pause,restart,back]=panel.querySelectorAll('button')
  const form=$('#live')
  let worker,flash,revision=0,paused=false,latest,receive
  const send=data=>worker?.postMessage(data)
  const ui=controls(panel.querySelector('.serial-print'),send)
  function stop() {
    revision++
    if(worker) {
      worker.onmessage=worker.onerror=null
      worker.terminate()
      worker=null
    }
    ui.show(null)
    pause.disabled=true
    pause.textContent='Pause'
    panel.querySelector('.serial-print').inert=false
    paused=false
    for(const field of form.elements) field.disabled=true
    form.inert=false
    form.reset()
  }
  function clear() {
    stop()
    latest=new LiveFrame()
    const LIVE={latest,subscribe(fn){receive=fn}}
    const sigs=Object.fromEntries(Object.keys(saved.sigs).map(k=>[k,{t:[-1e4],v:[0],s:[0]}]))
    beads.count=0
    connect(LIVE,restore({LIVE,MODEL:false,T:0,tEnd:0,play:false,rest:0,ev:[],sigs,beads}))
  }
  clear()
  back.onclick=()=>{
    stop()
    bed.remove(beads)
    beads.dispose()
    geometry.dispose()
    bed.add(original)
    restore(saved)
    panel.remove()
    style.remove()
    document.body.classList.remove('live')
    $('#t1').hidden=!run
    $('#fans').inert=$('#axes').inert=false
    statusFold.textContent=originalLabel
    if(!run) {
      $('#badge small').textContent=''
      for(const id of ['heaters','switches','phase']) $('#'+id).hidden=true
      for(const [i,slider] of document.querySelectorAll('#axes input').entries())
        slider.value=positions[i]
    }
    entry.hidden=false
    entry.lastChild.hidden=false
    entry.lastChild.focus()
  }
  const positions=Array.from(document.querySelectorAll('#axes input'),el=>el.value)
  function fail(message) {
    stop()
    entry.hidden=false
    status.setAttribute('role','alert')
    status.textContent=message
    input.value=''
    restart.disabled=true
    flash=null
  }
  function boot() {
    let nextReport=0
    entry.hidden=true
    status.textContent='Starting…'
    try {worker=new Worker(new URL('./worker.mjs?v=75550e6a',import.meta.url),{type:'module'})}
    catch {fail('This browser could not start the simulator.');return}
    worker.onerror=e=>{
      e.preventDefault()
      fail('The simulator stopped. Choose a Play Rev F HEX file to try again.')
    }
    worker.onmessage=({data})=>{
      if(data.error) return fail(data.error)
      latest.receive(data)
      receive(data.events,data.segments)
      send({ack:true,seconds:data.seconds})
      ui.show(data)
      pause.disabled=restart.disabled=false
      for(const field of form.elements) field.disabled=data.printing
      if(data.seconds>=nextReport) {
        status.textContent=data.seconds.toFixed(1)+' s simulated · '+data.rate.toFixed(2)+'× real time'
        nextReport=data.seconds+.25
      }
      window.dispatchEvent(new CustomEvent('printer-events',{detail:data}))
    }
    send({name,fast:ui.fast(),flash})
  }
  input.onchange=async()=>{
    const file=input.files[0]
    if(!file) return
    clear()
    restart.disabled=true
    const ticket=revision
    status.removeAttribute('role')
    status.textContent='Reading firmware…'
    if(file.size>2**20) return fail('This file is too large for a Play Rev F HEX file.')
    try {
      const text=await file.text()
      if(ticket!==revision) return
      flash=text
      boot()
    } catch {if(ticket===revision) fail('Could not read this file. Choose a HEX file.')}
  }
  pause.onclick=()=>{
    paused=!paused
    send(paused?{pause:true}:{resume:true})
    pause.textContent=paused?'Resume':'Pause'
    panel.querySelector('.serial-print').inert=form.inert=paused
  }
  restart.onclick=()=>{clear();restart.disabled=true;boot()}
  form.onsubmit=e=>{
    e.preventDefault()
    const command=form.elements[0].value.trim()
    if(command) send({command})
    form.reset()
  }
}
