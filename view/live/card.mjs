// Read-only SDHC in SPI mode, FAT16 superfloppy with one contiguous T.GCO.
// Only sectors requested by the firmware are materialized.
export class Card {
  constructor(text='') {
    this.file=new TextEncoder().encode(text)
    if(this.file.length>8000*512) throw Error('Print exceeds card capacity')
    this.idle=1
    this.release()
  }
  release(){this.cmd=[];this.reply=[];this.multi=null}
  sector(n) {
    const b=new Uint8Array(512), d=new DataView(b.buffer)
    const put=(i,v)=>d.setUint16(i,v,true)
    const str=(i,s)=>b.set(new TextEncoder().encode(s),i)
    if(n===0) {
      b.set([235,60,144])
      str(3,'MSDOS5.0')
      put(11,512)
      b[13]=1
      put(14,1)
      b[16]=2
      put(17,32)
      put(19,8192)
      b[21]=248
      put(22,32)
      put(24,32)
      put(26,64)
      b[36]=128
      b[38]=41
      str(43,'PRINT      FAT16   ')
      put(510,0xaa55)
    } else if(n<=64) {
      for(let i=0;i<256;i++) {
        const k=((n-1)%32)*256+i, end=Math.ceil(this.file.length/512)+1
        put(2*i,k===0?65528:k===1||k===end?65535:k<end?k+1:0)
      }
    } else if(n===65 && this.file.length) {
      str(0,'T       GCO')
      b[11]=32
      put(26,2)
      d.setUint32(28,this.file.length,true)
    } else if(n>=67) b.set(this.file.subarray((n-67)*512,(n-66)*512))
    return b
  }
  packet(bytes) { this.reply.push(255,254,...bytes,255,255) }
  transfer(v) {
    if(this.reply.length) return this.reply.shift()
    if(!this.cmd.length && (v&192)!==64) {
      if(this.multi!=null) this.packet(this.sector(this.multi++))
      return 255
    }
    this.cmd.push(v)
    if(this.cmd.length===6) {
      const [op,a,b,c,d]=this.cmd, n=a*16777216+b*65536+c*256+d
      this.cmd=[]
      const q=this.reply
      switch(op&63) {
        case 0: this.idle=1;q.push(1);break
        case 8: q.push(1,0,0,1,170);break
        case 41: this.idle=0;q.push(0);break
        case 58: q.push(this.idle,192,255,128,0);break
        case 9: q.push(0);this.packet([64,0,0,50,91,89,0,0,0,7,127,128,10,64,0,1]);break
        case 12: this.multi=null;q.push(255,0);break
        case 17: q.push(0);this.packet(this.sector(n));break
        case 18: q.push(0);this.multi=n;break
        case 16: case 55: case 59: q.push(this.idle);break
        default:q.push(4)
      }
    }
    return 255
  }
}
