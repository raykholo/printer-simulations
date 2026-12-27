// Shared by the standalone bench and the CAD viewer.
export function controls(container,send) {
  container.innerHTML=`
    <div class="pace">Speed
      <div class="seg" role="group" aria-label="Speed">
        <button type="button" aria-pressed="true">1×</button>
        <button type="button" aria-pressed="false">Fast</button>
      </div>
      <button class="btn skip" type="button" disabled>Skip heating</button>
    </div>
    <label>Print by serial<input type="file" accept=".gcode,.gco,.gc"></label>
    <div class="jobs">
      <button class="btn print-file" type="button" disabled>Print file</button>
      <button class="btn example" type="button" disabled>Print example</button>
    </div>
    <output aria-live="polite"></output>`
  const [clock,fast]=container.querySelectorAll('.seg button')
  const skip=container.querySelector('.skip'), file=container.querySelector('input')
  const print=container.querySelector('.print-file'), example=container.querySelector('.example')
  const status=container.querySelector('output')
  let ready=false,busy=false,reading=false,revision=0,readError=''
  const update=()=>{
    example.disabled=!ready || busy || reading
    print.disabled=example.disabled || !file.files.length
  }
  file.onchange=update
  async function load(read) {
    readError=''
    reading=true
    update()
    const ticket=revision
    try {
      const text=await read()
      if(ticket===revision) send({file:text})
    } catch {
      if(ticket===revision) readError=status.textContent='Could not read the print file.'
    } finally {
      if(ticket===revision) {reading=false;update()}
    }
  }
  print.onclick=()=>load(()=>file.files[0].text())
  example.onclick=()=>load(async()=>{
    const response=await fetch(new URL('./small.gco?v=364059cb',import.meta.url))
    if(!response.ok) throw Error('Example unavailable')
    return response.text()
  })
  for(const button of [clock,fast]) button.onclick=()=>{
    clock.setAttribute('aria-pressed',button===clock)
    fast.setAttribute('aria-pressed',button===fast)
    if(ready) send({fast:button===fast})
  }
  skip.onclick=()=>send({skip:true})
  return {
    fast:()=>fast.getAttribute('aria-pressed')==='true',
    show(data) {
      if(!data) {revision++;reading=false;readError=''}
      ready=!!data
      busy=!!data?.printing
      update()
      skip.disabled=!data?.heating || data.skipping
      const label=data?.skipping?'Skipping…':'Skip heating'
      if(skip.textContent!==label) skip.textContent=label
      const text=(readError||data?.status||'')+(data?.full?' · View reached 120,000 lines':'')
      if(status.textContent!==text) status.textContent=text
    }
  }
}
