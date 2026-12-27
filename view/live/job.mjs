import {checkPath} from './path.mjs?v=b4345033'
// The firmware owns motion and temperature waits. Feed one command per
// acknowledgement, including a final planner drain before reporting success.
export class PrintJob {
  constructor(board) {
    this.board=board
    this.status=''
    this.waitUntil=0
    this.skipping=false
    this.outstanding=0
  }
  load(text) {
    if(this.lines) return
    const bed=this.board.printer.spec.heaters.bed
    const commands=text.replaceAll('{BED}','60').replaceAll('{NOZZLE}','200')
      .split(/\r\n?|\n/).map(l=>l.split(';')[0].trim())
      .filter(l=>l && (bed || !/^M1[49]0\b/i.test(l)))
    if(!commands.length || commands.some(l=>l.length>95 || /[^\t -~]/.test(l))) {
      this.status='Choose plain G-code with commands up to 95 characters.'
      return
    }
    const error=checkPath(commands,this.board.printer)
    if(error) {this.status=error;return}
    this.lines=[...commands,'M400']
    this.index=0
    this.status='Waiting for printer'
  }
  send(text) {
    this.outstanding++
    this.board.send(text)
  }
  update(seconds,events) {
    for(const e of events) {
      if(e.kind!=='serial' || e.dir!=='from') continue
      if(/\bW:(?:\?|\d+)/.test(e.text)) this.waitUntil=e.t+1.5
      if(/^ok\b/.test(e.text)) {
        this.waitUntil=0
        if(this.outstanding) this.outstanding--
      }
      if(/^(Error:|Resend:|start$)/i.test(e.text) && this.index && this.lines) {
        this.status='Print stopped · '+e.text
        this.lines=null
        this.outstanding=0
      }
    }
    this.heating=seconds<this.waitUntil
    if(!this.heating) this.skipping=false
    if(!this.lines || this.outstanding || seconds<this.board.printer.spec.boot_s) return
    if(this.index===this.lines.length) {
      this.lines=null
      this.status='Print complete'
    } else {
      this.send(this.lines[this.index++])
      this.status='Printing · '+this.index+' / '+this.lines.length
    }
  }
}

// Re-anchor on each change so returning from fast mode never incurs a wait.
export class Pace {
  constructor(now) {this.anchor=now; this.fast=false}
  set(fast,now,seconds) {
    if(this.fast===fast) return
    this.fast=fast
    this.anchor=now-seconds*1000
  }
  target(now) {return this.fast?Infinity:(now-this.anchor)/1000}
}
