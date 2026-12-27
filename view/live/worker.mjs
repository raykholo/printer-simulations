import {Board} from './board.mjs?v=0feb8ef2'
import {hz} from './printer.mjs?v=de8eaa35'
import {Snapshot} from './stream.mjs?v=9f44f432'
import {Pace,PrintJob} from './job.mjs?v=9f18d3b0'

let board, start, pause, handle, benchmark, generation=0, fast, pace, job
let inFlight=false
const pending=new Snapshot()
function report(done=false) {
  if(inFlight && !benchmark) return
  const seconds=board.cpu.cycles/hz
  inFlight=true
  postMessage({...pending.take(),seconds,done,rate:seconds*1000/(performance.now()-start||1),
    heating:job.heating,skipping:job.skipping,status:job.status,printing:!!job.lines})
}
function pump() {
  const t=performance.now(), cpu=board.cpu
  pace.set(fast || job.skipping,t,cpu.cycles/hz)
  const target=benchmark?10*hz:pace.target(t)*hz
  while(cpu.cycles<target && performance.now()-t<12)
    cpu.run(Math.min(target,cpu.cycles+16000))
  const seconds=cpu.cycles/hz, events=board.printer.events
  if(board.usb && seconds>=board.printer.spec.boot_s && board.usb.stage!==3) {
    postMessage({error:'The simulated USB port did not start. Choose Play Rev F firmware.'})
    return
  }
  job.update(seconds,events)
  pending.collect(events)
  events.length=0
  const done=benchmark && seconds>=10
  report(done)
  if(done) {close();return}
  const delay=benchmark || pace.fast?0:Math.max(0,8-(performance.now()-t))
  if(!delay && globalThis.scheduler?.postTask) {
    const ticket=generation
    scheduler.postTask(()=>{if(ticket===generation && pause==null) pump()},{priority:'background'})
  } else handle=setTimeout(pump,delay)
}
onmessage=({data})=>{
  if(data.flash!=null) {
    try {board=new Board(data.name,data.flash,data.eeprom,data.print)}
    catch(e) {postMessage({error:e.message});return}
    benchmark=data.benchmark
    fast=!!data.fast
    job=new PrintJob(board)
    start=performance.now()
    pace=new Pace(start)
    pump()
  } else if(data.ack) {
    inFlight=false
    if(pause==null && board.cpu.cycles/hz>data.seconds+.008) report()
  } else if(data.fast!=null) fast=data.fast
  else if(data.skip) job.skipping=job.heating
  else if(data.file!=null) job.load(data.file)
  else if(data.command && !job.lines) job.send(data.command)
  else if(data.turn!=null) board.printer.knob(data.turn)
  else if(data.pause && pause==null) {
    generation++
    pause=performance.now()
    clearTimeout(handle)
  } else if(data.resume && pause!=null) {
    const elapsed=performance.now()-pause
    start+=elapsed
    pace.anchor+=elapsed
    pause=null
    pump()
  }
}
