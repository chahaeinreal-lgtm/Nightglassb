const prefix='nightglass-v2:';
const isPrivate=()=>{try{return sessionStorage.getItem("nightglass-private")==="yes"}catch{return false}};
export function read(key,fallback){try{return JSON.parse(localStorage.getItem(prefix+key))??fallback}catch{return fallback}}
export function write(key,value){try{localStorage.setItem(prefix+key,JSON.stringify(value))}catch{}}
export const img=(path,size='w342')=>path?.startsWith('/')&&!path.startsWith('//')?'https://image.tmdb.org/t/p/'+size+path:path?.startsWith('https://')?path:'';
export const key=x=>x.kind+':'+x.id;
export const history=()=>read('history',[]);
export const list=()=>read('list',[]);
export const views=()=>read('views',[]);
export function saveProgress(item,season,episode,time,duration,ended=false,track='sub'){
 if(isPrivate())return;
 const rest=history().filter(x=>key(x)!==key(item));
 write('history',[{...item,season,episode,time,duration,ended,track,at:Date.now()},...rest].slice(0,150));
}
export function recordView(item,season,episode){
 if(isPrivate())return;
 const now=Date.now(), all=views();
 const session=read('viewer',null)||globalThis.crypto.randomUUID();
 write('viewer',session);
 if(all.some(x=>key(x)===key(item)&&x.season===season&&x.episode===episode&&x.session===session&&now-x.at<1800000))return;
 write('views',[{...item,season,episode,session,at:now},...all]);
}
export function rank(days){
 const cutoff=days===Infinity?0:Date.now()-days*86400000, counts=new Map();
 for(const item of views())if(item.at>=cutoff){const k=key(item),old=counts.get(k);counts.set(k,{...item,count:(old?.count||0)+1})}
 return [...counts.values()].sort((a,b)=>b.count-a.count);
}
export async function api(path,query={},signal){
 const timeout=AbortSignal.timeout(8000);
 const lifetime=signal?AbortSignal.any([signal,timeout]):timeout;
 if(path==='stream'){
  const {kind,id,season,episode,track,start}=query;
  const parts=kind==='movie'?[id]:kind==='tv'?[id,season,episode]:[id,episode,track];
  const url=new URL('https://vidora.ac/'+[kind,...parts].map(encodeURIComponent).join('/'));
  url.search=new URLSearchParams({autoplay:true,startAt:start||0,fallback:true,primaryColor:'d8fd84'});
  if(query.health){let status='No response';try{await fetch(url.origin,{method:'HEAD',mode:'no-cors',signal:lifetime});status='Host reachable'}catch{}return {health:[{id:'embed',status}]}}
  return {sources:[{id:'embed',label:'Vidora',url:url.href}]};
 }
 if(path==='drama-source'){
  const mapped={'154825:1:1':86192,'154825:1:3':86439,'210733:1:25':129692};
  const ep=mapped[[query.id,query.season,query.episode].join(':')];return {source:ep?{id:'kisskh',label:'KissKH',url:'https://kisskh.megaplay.su/kisskh/'+ep+'?autoplay=true'}:null};
 }
 if(path==='credits')return {label:null};
 if(path==='preview')return {url:null};
 let response;
 if(path.startsWith('tmdb/')){
  const url=new URL('https://api.themoviedb.org/3/'+path.slice(5));
  url.search=new URLSearchParams(query);
  url.searchParams.set('api_key','4f1e59e2d2ba3361bfbe34dc96f69bb7');
  response=await fetch(url,{signal:lifetime,redirect:'error'});
 }else response=await fetch('https://api.jikan.moe/v4/'+path.slice(5)+'?'+new URLSearchParams(query),{signal:lifetime});
 if(!response.headers.get('content-type')?.includes('application/json'))throw Error('The catalog service returned an unexpected response.');
 const data=await response.json();
 if(!response.ok)throw Error(data.error||'Unable to load content.');
 return data;
}
export function tm(x,kind=x.media_type){
 return {kind,id:x.id,countries:x.origin_country||[],title:x.title||x.name,poster:x.poster_path,backdrop:x.backdrop_path,overview:x.overview,year:(x.release_date||x.first_air_date||'').slice(0,4),rating:x.vote_average,genreLabels:x.genres?.map(g=>g.name),runtime:x.runtime,language:x.original_language,genres:x.genre_ids||x.genres?.map(g=>g.id)||[],popularity:x.popularity||0};
}
export function mal(x){
 return {kind:'anime',id:x.mal_id,title:x.title_english||x.title,poster:x.images?.webp?.large_image_url||x.images?.jpg?.large_image_url,overview:x.synopsis,year:x.year||x.aired?.prop?.from?.year,rating:x.score,genreLabels:x.genres?.map(g=>g.name),runtime:Number.parseInt(x.duration,10)||undefined,language:"ja",genres:x.genres?.map(g=>g.mal_id)||[],popularity:x.members||0};
}
export async function titles(path,query={},kind){
 return (await titlePage(path,query,kind)).items;
}
export async function titlePage(path,query={},kind,signal){
 const result=await api(path,query,signal);
 if(path.startsWith('anime/')){
  const related=path.endsWith('/recommendations');
  return {items:result.data.map(x=>mal(related?x.entry:x)),more:!!result.pagination?.has_next_page};
 }
 return {items:result.results.filter(x=>kind||['tv','movie'].includes(x.media_type)).map(x=>tm(x,kind)),more:Number(query.page||1)<Math.min(Number(result.total_pages)||1,500)};
}
export function unique(rows){return [...new Map(rows.filter(x=>x.id&&x.title).map(x=>[key(x),x])).values()]}
export const genreNames={28:'Action',10759:'Action & Adventure',27:'Horror',53:'Thriller',18:'Drama',35:'Comedy',10749:'Romance',878:'Sci-Fi',14:'Fantasy',10765:'Sci-Fi & Fantasy',9648:'Mystery',80:'Crime',12:'Adventure',16:'Animation',10751:'Family',99:'Documentary'};
