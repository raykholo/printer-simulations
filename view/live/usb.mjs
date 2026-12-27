// Device-mode endpoint registers and a single CDC host. The host selects
// configuration 1 and asserts DTR. No browser USB APIs are involved.
export class USB {
  constructor(board) {
    this.board=board
    this.r=board.r
    this.ep=Array.from({length:8},()=>({regs:new Uint8Array(10),fifo:[],flags:1}))
    this.r[224]=1
    this.r[217]=1
    this.stage=this.frame=0
    this.next=0
  }
  get selected(){return this.ep[this.r[233]&7]}
  read(i) {
    const e=this.selected
    if(i===232) return e.flags
    if(i===241) { const v=e.fifo.shift()??0; if(!e.fifo.length) e.flags&=~32; return v }
    if(i===242) return e.fifo.length
    if(i===244) return this.ep.reduce((m,p,k)=>m|((p.flags&p.regs[5]&127)?1<<k:0),0)
    if(i>=235) return i===238?128:e.regs[i-235]
    return this.r[i]
  }
  write(i,v) {
    const e=this.selected
    if(i===232) {
      e.flags&=v
      if(!this.r[233]) {
        e.flags|=1
        if(!(v&1)) e.flags|=4
      } else if(e.regs[1]&1) e.flags=161
      else if(!(v&128)) {e.flags=0;e.fifo=[]}
    } else if(i===241) {
      if(this.r[233] && (e.regs[1]&192)===128) this.board.out(v)
    } else if(i>=235) {
      e.regs[i-235]=v
      if(i===236 && this.r[233]) e.flags=v&1?161:0
    } else if(i===225 || i===218) this.r[i]&=v
    else this.r[i]=v
  }
  vector() {
    if(this.r[225]&this.r[226]) return 10
    if(this.ep[0].flags&this.ep[0].regs[5]&127) return 11
    return 0
  }
  tick(t) {
    if(t>=this.next && !(this.r[224]&1) && (this.r[216]&128)) {
      this.next=t+16000
      this.r[225]|=4
      this.r[228]=++this.frame
      this.r[229]=(this.frame>>8)&7
      const ep=this.ep[0]
      if(!this.stage && this.frame>=10) {
        this.r[225]|=8
        this.stage++
      } else if(this.stage===1 && this.frame>=150 || this.stage===2 && this.frame>=170) {
        ep.fifo=this.stage===1?[0,9,1,0,0,0,0,0]:[33,34,3,0,0,0,0,0]
        ep.flags=9
        this.stage++
      }
      if(this.stage===3 && this.board.queue.length) {
        const out=this.ep.find(e=>(e.regs[1]&193)===128)
        if(out && !out.fifo.length) {
          out.fifo=this.board.queue.splice(0,64)
          out.flags=164
        }
      }
    }
    return this.vector()
  }
}
