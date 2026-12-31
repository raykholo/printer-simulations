// QR Model 2, byte mode, level L. Each row gives the version, number
// of blocks, parity bytes per block and alignment pattern centres.
const sizes=[
  [10,4,18,[6,28,50]], [15,6,22,[6,26,48,70]], [20,8,28,[6,34,62,90]],
  [30,15,30,[6,26,52,78,104,130]], [40,25,30,[6,30,58,86,114,142,170]]
];

function mul(x,y){
  let value=0;
  while(y){
    if(y&1)value^=x;
    x=(x<<1)^((x&128)?0x11d:0);
    y>>=1;
  }
  return value;
}
function blocks(bytes,capacity,count,ecc){
  const bits=[];
  function push(value,n){
    for(let i=n-1;i>=0;i--)bits.push(value>>i&1);
  }
  push(4,4);
  push(bytes.length,16);
  for(const b of bytes)push(b,8);
  push(0,4);
  const data=[];
  for(let i=0;i<bits.length;i+=8)data.push(bits.slice(i,i+8).reduce((v,b)=>v*2+b,0));
  for(let pad=0;data.length<capacity;pad++)data.push(pad%2?17:236);
  let generator=[1],root=1;
  for(let i=0;i<ecc;i++){
    const next=[...generator,0];
    generator.forEach((x,j)=>next[j+1]^=mul(x,root));
    generator=next;
    root=mul(root,2);
  }
  const chunks=[],parity=[];
  for(let i=0;i<count;i++){
    const chunk=data.splice(0,Math.floor(capacity/count)+(i>=count-capacity%count?1:0));
    const check=Array(ecc).fill(0);
    for(const b of chunk){
      const factor=check.shift()^b;
      check.push(0);
      for(let j=0;j<ecc;j++)check[j]^=mul(factor,generator[j+1]);
    }
    chunks.push(chunk);
    parity.push(check);
  }
  bits.length=0;
  for(const list of [chunks,parity])for(let j=0;j<list.at(-1).length;j++)
    for(const block of list)if(j<block.length)push(block[j],8);
  return bits;
}

export function qr(text){
  const bytes=new TextEncoder().encode(text);
  for(const [version,count,ecc,centres] of sizes){
    const n=17+4*version;
    const a=Array.from({length:n},()=>Array(n).fill(null));
    function square(x,y,r,isDark){
      for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
        if(a[y+j] && x+i>=0 && x+i<n)a[y+j][x+i]=+isDark(Math.max(Math.abs(i),Math.abs(j)));
      }
    }
    for(let i=0;i<n;i++)a[i][6]=a[6][i]=1-i%2;
    for(const [x,y] of [[3,3],[3,n-4],[n-4,3]])square(x,y,4,r=>r!==2&&r!==4);
    for(const x of centres)for(const y of centres){
      if((x===6&&(y===6||y===n-7))||(x===n-7&&y===6))continue;
      square(x,y,2,r=>r!==1);
    }
    let remainder=version<<12;
    for(let i=17;i>=12;i--)if(remainder>>i&1)remainder^=0x1f25<<(i-12);
    const v=version<<12|remainder;
    for(let i=0;i<18;i++)a[Math.floor(i/3)][n-11+i%3]=a[n-11+i%3][Math.floor(i/3)]=v>>i&1;
    // Format word for level L and mask 0.
    for(let i=0;i<15;i++){
      const bit=0x77c4>>i&1;
      if(i<8)a[i<6?i:i+1][8]=a[8][n-1-i]=bit;
      else a[8][i===8?7:14-i]=a[n-15+i][8]=bit;
    }
    a[n-8][8]=1;
    const capacity=Math.floor(a.flat().filter(x=>x===null).length/8)-count*ecc;
    if(bytes.length+3>capacity)continue;
    const bits=blocks(bytes,capacity,count,ecc);
    let next=0,up=true;
    for(let x=n-1;x>0;x-=2){
      if(x===6)x--;
      for(let j=0;j<n;j++){
        const row=up?n-1-j:j;
        for(const col of [x,x-1])if(a[row][col]===null)
          a[row][col]=(bits[next++]||0)^((row+col)%2===0);
      }
      up=!up;
    }
    return a;
  }
  throw Error('Link too long for QR. Copy the link instead.');
}
