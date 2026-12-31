// Only the local adapter can supply this per-launch capability. It is
// removed from the address before any place can be saved or shared.
export function bridgeKey(url){
  if(url.protocol!=='http:'||url.hostname!=='127.0.0.1')return;
  const key=new URLSearchParams(url.hash.slice(1)).get('bridge');
  if(!/^[a-f0-9]{64}$/.test(key))return;
  url.hash='';
  return key;
}

export function connect(key,call,fetcher=fetch){
  const controller=new AbortController();
  const post=(body,signal)=>fetcher('/bridge',{method:'POST',headers:{'Content-Type':'application/json',
    'X-Guide-Key':key},body:JSON.stringify(body),signal,redirect:'error',credentials:'omit'});
  async function listen(){
    let reply={};
    while(!controller.signal.aborted){
      const response=await post(reply,controller.signal);
      if(!response.ok)break;
      const {id,name,args}=await response.json();
      reply={};
      if(id==null)continue;
      try{reply={id,value:await call(name,args)}}catch{reply={id,error:true}}
    }
  }
  listen().catch(()=>{}); // The page is usable without the adapter.
  return ()=>{
    controller.abort();
    post({stop:true}).catch(()=>{});
  };
}
