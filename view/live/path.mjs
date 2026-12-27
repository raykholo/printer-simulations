// Preflight the complete linear toolpath before sending any serial commands.
// Track physical positions separately from the coordinate origin set by G92.
export function checkPath(commands,printer) {
  const limits=printer.spec.bed_mm
  if(!limits) return
  const axes='XYZ', offset=[0,0,0]
  const pos=Array.from('xyz',a=>printer.axes[a].pos)
  let relative=false,unit=1
  for(const command of commands) {
    const line=command.toUpperCase().replace(/^N\d+\s*/,'')
    const match=/^G\s*(\d+)/.exec(line)
    if(!match) continue
    const g=Number(match[1])
    if(g===90 || g===91) {relative=g===91;continue}
    if(g===20 || g===21) {unit=g===20?25.4:1;continue}
    if(g===28) {
      for(const [i,a] of [...axes].entries()) if(!/[XYZ]/.test(line) || line.includes(a)) {
        pos[i]=printer.spec.axes[a].home
        offset[i]=0
      }
      continue
    }
    if(g!==0 && g!==1 && g!==92) {
      if(g===4 || g===29) continue
      return 'Use G-code with straight G0 or G1 moves so the printer can check the bed limits.'
    }
    for(const [,axis,value] of line.matchAll(/([XYZ])\s*([+-]?(?:\d+\.?\d*|\.\d+))/g)) {
      const i=axes.indexOf(axis), mm=Number(value)*unit
      if(g===92) offset[i]=pos[i]-mm
      else {
        pos[i]=(relative?pos[i]:offset[i])+mm
        if(pos[i]<-1e-6 || pos[i]>limits[i]+1e-6)
          return 'This G-code moves outside the bed on '+axis+' (0–'+limits[i]+' mm). Choose a smaller print.'
      }
    }
  }
}
