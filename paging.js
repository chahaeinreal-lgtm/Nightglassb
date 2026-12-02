import {key,titlePage,unique} from './data.js';
import {button,card,el,row} from './ui.js';

export const source=(path,params={},kind)=>(page,signal)=>titlePage(path,{...params,page},kind,signal);

export function mix(...sources){
 const entries=sources.map(load=>({load,page:1,done:false}));
 return async (_,signal)=>{
  const active=entries.filter(entry=>!entry.done);
  const results=await Promise.allSettled(active.map(async entry=>{
   const result=await entry.load(entry.page,signal);
   entry.page++;
   entry.done=!result.more;
   return result.items;
  }));
  const ready=results.filter(result=>result.status==='fulfilled');
  if(!ready.length&&results.length)throw results[0].reason;
  return {items:unique(ready.flatMap(result=>result.value)),more:entries.some(entry=>!entry.done)};
 };
}

export function paginate(target,load,{root=null,signal,draw=item=>card(item),identify=key,empty='No results found.'}={}){
 const edge=el('div',{class:'page-edge','aria-busy':'false'});
 const notice=el('span',{role:'status'});
 const action=button('Load more',()=>fetchNext());
 edge.append(notice,action);
 target.append(edge);
 const seen=new Set();
 const scrollTarget=root||window;
 const position=()=>root?root.scrollLeft:window.scrollY;
 const listeners=new AbortController();
 let page=1,busy=false,more=true,failed=false,previous=position(),intentUntil=0;
 const observer=new IntersectionObserver(entries=>{
  if(entries.some(entry=>entry.isIntersecting))fetchNext();
 },{root,rootMargin:root?'0px 240px':'180px 0px'});

 function arm(){if(!busy)intentUntil=Date.now()+3000}
 function scroll(){
  const current=position(),forward=current>previous;
  previous=current;
  if(!forward||page===1||failed||Date.now()>intentUntil||!edge.isConnected)return;
  if(root){
   if(root.scrollWidth-root.clientWidth-current>260)return;
  }else{
   const bounds=edge.getBoundingClientRect();
   if(bounds.top>window.innerHeight+180||bounds.bottom<0)return;
  }
  fetchNext();
 }
 function stop(){
  observer.disconnect();
  listeners.abort();
  signal?.removeEventListener('abort',stop);
 }
 async function fetchNext(){
  if(busy||!more||signal?.aborted||!edge.isConnected)return;
  observer.disconnect();
  intentUntil=0;
  failed=false;
  busy=true;
  edge.setAttribute('aria-busy','true');
  action.disabled=true;
  notice.textContent='Loading…';
  try{
   const result=await load(page,signal);
   if(signal?.aborted||!edge.isConnected)return;
   page++;
   more=result.more;
   const firstPosters=root&&!seen.size;
   for(const item of result.items){
    const id=identify(item);
    if(seen.has(id))continue;
    seen.add(id);
    edge.before(draw(item));
   }
   if(firstPosters&&seen.size)root.scrollTo({left:0,behavior:'instant'});
   notice.textContent=more?'':seen.size?'':empty;
   action.hidden=!more;
   action.textContent='Load more';
   if(!more){
    stop();
    if(seen.size)edge.remove();
   }
  }catch(error){
   if(signal?.aborted||!edge.isConnected)return;
   failed=true;
   notice.textContent=error.name==='TimeoutError'?'Loading timed out.':error.message;
   action.textContent='Retry';
  }finally{
   previous=position();
   busy=false;
   edge.setAttribute('aria-busy','false');
   action.disabled=false;
  }
 }
 if(signal?.aborted)stop();
 else{
  signal?.addEventListener('abort',stop,{once:true});
  const options={passive:true,signal:listeners.signal};
  for(const event of ['wheel','touchmove','pointerdown','nightglass-rail-scroll'])scrollTarget.addEventListener(event,arm,options);
  scrollTarget.addEventListener('keydown',event=>{
   if(['ArrowDown','ArrowRight','PageDown','End',' '].includes(event.key))arm();
  },options);
  scrollTarget.addEventListener('scroll',scroll,options);
  observer.observe(edge);
 }
}

export function pagedRow(name,load,signal){
 const section=row(name,[]);
 const rail=section.querySelector('.rail');
 paginate(rail,load,{root:rail,signal,empty:'No titles available.'});
 return section;
}

export function recommended(historyItems){
 const watched=historyItems.slice(0,12), weights=new Map(), kinds=new Map(), credits=new Map(), today=new Date().getFullYear();
 for(const [i,item] of watched.entries()){
  const weight=1/(1+i*.30);kinds.set(item.kind,(kinds.get(item.kind)||0)+weight);
  for(const id of item.genres)weights.set(item.kind+':'+id,(weights.get(item.kind+':'+id)||0)+weight);
  for(const id of item.credits||[])credits.set(id,(credits.get(id)||0)+weight);
 }
 const strongest=[...weights].sort((a,b)=>b[1]-a[1]).slice(0,3);
 const load=mix(
   source('tmdb/trending/all/week'),source('anime/top/anime',{filter:'airing'}),
   ...strongest.map(([entry])=>{const [kind,id]=entry.split(':');return kind==='anime'?source('anime/anime',{genres:id,order_by:'score',sort:'desc',sfw:true}):source('tmdb/discover/'+kind,{with_genres:id,sort_by:'popularity.desc'},kind)}),
   ...watched.filter(x=>x.kind!=='anime').slice(0,2).map(x=>source('tmdb/'+x.kind+'/'+x.id+'/recommendations',{},x.kind)),
   ...[...credits].filter(([id])=>id.startsWith('tmdb:')).slice(0,1).map(([id])=>source('tmdb/discover/movie',{with_people:id.split(':')[1]},'movie'))
 );
 const score=x=>(kinds.get(x.kind)||0)+x.genres.reduce((sum,id)=>sum+(weights.get(x.kind+':'+id)||0),0)*2+(x.rating||0)*.3+Math.log1p(x.popularity)*.1+Math.max(0,5-Math.abs(today-Number(x.year)))*.12;
 return async (page,signal)=>{
  const {items,more}=await load(page,signal);
  return {items:items.filter(x=>!watched.some(w=>key(w)===key(x))).sort((a,b)=>score(b)-score(a)),more};
 };
}
