// One stream for the three grids. Twice integrate the second differences
// independently along each polyline before asking routes.js to interpolate.
export async function unpackLines(motion,response){
  if(!response.ok)throw Error('Cable samples unavailable');
  const stream=response.body.pipeThrough(new DecompressionStream('gzip'));
  const data=new DataView(await new Response(stream).arrayBuffer());
  let offset=0;
  for(const c of motion.cables){
    const line=()=>{
      const x=[0,0,0],d=[0,0,0];
      return Array.from({length:c.samples},()=>x.map((_,i)=>{
        d[i]+=data.getInt32(offset,true);
        offset+=4;
        x[i]+=d[i];
        return x[i]/100000;
      }));
    };
    c.lines=c.grid?c.grid[0].at.map(()=>c.grid[1].at.map(line)):c.at.map(line);
  }
  if(offset!==data.byteLength)throw Error('Unexpected cable sample count');
}
