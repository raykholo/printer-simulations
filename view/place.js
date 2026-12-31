// The public code deliberately has no access key or device-only note by default.
export function encodePlace(p,includeNote=false){
  const data=[p.build,p.version,p.at,p.t,p.done,p.view,p.show,p.copy,includeNote?p.note:null];
  while(data.at(-1)==null)data.pop();
  const bytes=new TextEncoder().encode(JSON.stringify(data));
  return 'p1.'+btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}

function decode(code){
  if(typeof code!=='string'||code.length>4096||!/^p1\.[\w-]+$/.test(code))throw Error('Invalid place code');
  const bytes=Uint8Array.from(atob(code.slice(3).replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
  const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  if(!Array.isArray(data)||data.length>9)throw Error('Invalid place code');
  const [build,version,at,t,done,view,show,copy,note]=data;
  return {build,version,at,t,done,view,show,copy,note};
}

function sharedPlace(local,incoming){
  const done=local.done??incoming.done;
  const place={...incoming,done,note:local.note??incoming.note};
  if(incoming.done && incoming.done!==done)place.linkDone=incoming.done;
  return place;
}

const vec=v=>Array.isArray(v)&&v.length===3&&v.every(x=>Number.isFinite(x)&&Math.abs(x)<1e7);
export function places(timeline){
  const {frames,steps,machine:build,version,moved={}}=timeline;
  const byId=new Map(frames.map(f=>[f.id,f]));
  const first=new Map(),copies=new Map();
  for(const f of frames){
    const id=steps[f.page].id;
    if(!first.has(id))first.set(id,f);
    if(!copies.has(id))copies.set(id,new Set());
    copies.get(id).add(f.bench);
  }
  const get=id=>byId.get(id)||first.get(id);
  function position(frame,t,base={}){
    const list=[...copies.get(steps[frame.page].id)];
    const p={...base,build,version,at:frame.id,t,done:base.done??null};
    if(list.length>1)p.copy=list.indexOf(frame.bench)+1;
    else delete p.copy;
    return p;
  }
  function read(code){
    const raw=typeof code==='string'?decode(code):code;
    if(!raw||raw.build!==build||typeof raw.version!=='string'||!Number.isFinite(raw.t)||raw.t<0||raw.t>1)
      throw Error('Invalid place for this build');
    const notices=[];
    if(raw.version!==version)notices.push('Saved in an earlier guide.');
    function resolve(value){
      if(typeof value!=='string'||!/^[\w-]+(?:\.[\w-]+)?$/.test(value))throw Error('Invalid step');
      const [original,suffix]=value.split('.');
      let id=original;
      const seen=new Set();
      while(Object.hasOwn(moved,id)){
        if(seen.has(id))throw Error('Invalid moved step');
        seen.add(id);
        id=moved[id];
      }
      if(id!==original)notices.push('Step '+original+' moved to '+id+'.');
      const exact=get(suffix?id+'.'+suffix:id);
      if(exact)return exact;
      const prefix=id.replace(/\d+[a-z]*$/i,'');
      const before=steps.findLast(s=>s.id.startsWith(prefix)&&s.id.localeCompare(id,'en',{numeric:true})<0);
      const fallback=get(id)||get(before?.id)||frames[0];
      notices.push('Unknown step '+value+'. Opened '+fallback.id+'.');
      return fallback;
    }
    const f=resolve(raw.at),place=position(f,raw.t);
    if(raw.done!=null)place.done=steps[resolve(raw.done).page].id;
    if(raw.view!=null){
      const {dir,center,span}=raw.view;
      if(!vec(dir)||!Math.hypot(...dir)||!vec(center)||!Number.isFinite(span)||span<.001||span>1e7)
        throw Error('Invalid view');
      place.view={dir,center,span};
    }
    if(raw.show!=null){
      if(!Array.isArray(raw.show)||raw.show.length>6||raw.show.some(x=>typeof x!=='string'||x.length>400))
        throw Error('Invalid selection');
      place.show=raw.show;
    }
    if(raw.note!=null){
      if(typeof raw.note!=='string'||raw.note.length>120)throw Error('Invalid note');
      place.note=raw.note;
    }
    return {place,notice:notices.join(' ')};
  }
  function seconds(p){
    const f=byId.get(p.at);
    return Math.min(f.end-.000001,f.start+p.t*(f.end-f.start));
  }
  function atTime(seconds,base){
    const f=frames.findLast(f=>f.start<=seconds)||frames[0];
    return position(f,seconds>=f.end-.000001?1:Math.max(0,(seconds-f.start)/(f.end-f.start)),base);
  }
  function initial(storage,key,code,target){
    const start=position(frames[0],0);
    let local=start,notice='';
    try{
      const saved=storage().getItem(key);
      if(saved){
        const result=read(saved.startsWith('{')?JSON.parse(saved):{...start,at:saved,t:1});
        local=result.place;
        notice=result.notice;
      }
    }catch{notice='Saved place unavailable. Starting at step 1.'}
    if(code!=null){
      try{
        const incoming=read(code);
        return {...incoming,place:sharedPlace(local,incoming.place),preview:!!local.done,local};
      }
      catch{return {place:start,local,preview:true,notice:'Invalid shared place. Starting at step 1.'}}
    }
    if(target){
      const {view,show,...progress}=local;
      try{return read({...progress,at:target,t:0})}
      catch{return {place:start,notice:'Invalid step. Starting at step 1.'}}
    }
    return {place:local,notice};
  }
  function range(place,to){
    const f=get(place.at);
    if(to==='next-move'){
      const move=place.t===1?frames[frames.indexOf(f)+1]:f;
      if(!move)return;
      return [move.start,move.end];
    }
    if(byId.has(to)){
      const move=get(to);
      return [move.start,move.end];
    }
    const relative=new Map([['next',1],['back',-1],['again',0]]);
    const page=relative.has(to)?steps[f.page+relative.get(to)]:steps[first.get(to)?.page];
    if(page)return [page.start,page.end];
    if(!relative.has(to))throw Error('Unknown step');
  }
  function boundary(place){
    const f=get(place.at),s=steps[f.page];
    if(place.t===1 && f.end===s.end)return {step_finished:true,next:steps[f.page+1]?.id??null};
  }
  return {boundary,get,initial,position,atTime,seconds,read,range};
}

// Buttons, a guide tab and a stored place all use this navigation path.
export function navigation(book,current,play,restore,notice){
  let acknowledged;
  return async function go(to){
    const here=current(),end=to==='next-move'&&book.boundary(here);
    if(end && (acknowledged!==here || !end.next)){
      acknowledged=here;
      notice(end.next?'Step finished. Next movement starts '+end.next+'.':'Build finished.');
      return end;
    }
    if(acknowledged)notice('');
    acknowledged=undefined;
    if(typeof to==='string' && to.startsWith('p1.')){
      let saved;
      try{saved=book.read(to)}catch{throw Error('Invalid place code')}
      restore(sharedPlace(here,saved.place));
      notice(saved.notice);
      return;
    }
    const range=book.range(current(),to);
    if(range)await play(...range);
  };
}
