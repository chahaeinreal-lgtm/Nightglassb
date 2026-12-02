import {api,tm,mal,img,history,key,read,write,saveProgress,recordView} from './data.js';
import {el,link,button,detail,watch,poster,meta,state,skeleton,saveButton,isDrama,playLink} from './ui.js';
import {paginate,pagedRow,source} from './paging.js';
import {attachPlayer,directPlayer} from './player.js';
import {playbackTime,resumeMismatch,timestamp} from './resume.js';
import {shareTitle} from './share.js';
import {privateSession,logViewing,markSeries,completed} from './activity.js';
import {released,releaseNotice,spoilerSafeRecap} from './episodeinfo.js';
import {credits,reportIssue} from './quality.js';
import {openingDetails,scenePreview} from './opening.js';
import {expandPoster} from './effects.js';
import {cinemaEffects,intermission,nextHandoff} from './cinema.js';
async function load(kind,id){
 if(!['movie','tv','anime'].includes(kind)||!/^[1-9]\d*$/.test(id))throw Error('Title unavailable.');
 if(kind==='anime'){
  const x=(await api('anime/anime/'+id+'/full')).data;
  return {raw:x,item:mal(x),genres:x.genres?.map(g=>g.name),runtime:x.duration,date:x.aired?.string,creator:x.studios?.map(s=>s.name).join(', '),trailer:x.trailer?.youtube_id};
 }
 const x=await api('tmdb/'+kind+'/'+id,{append_to_response:'credits,videos'});
 const directors=kind==='movie'?x.credits?.crew?.filter(p=>p.job==='Director'):x.created_by;
 const cast=x.credits?.cast?.slice(0,10)||[];
 const trailer=x.videos?.results?.filter(v=>v.site==='YouTube'&&v.type==='Trailer').sort((a,b)=>Number(b.official)-Number(a.official))[0]?.key;
 return {raw:x,item:{...tm(x,kind),credits:[...(directors||[]),...cast.slice(0,4)].map(p=>'tmdb:'+p.id)},genres:x.genres?.map(g=>g.name),runtime:(x.runtime||x.episode_run_time?.[0])?(x.runtime||x.episode_run_time[0])+' min':null,date:x.release_date||x.first_air_date,cast:cast.map(p=>p.name),creator:directors?.map(p=>p.name).join(', '),trailer};
}
function select(label,options,selected,onchange){
 const input=el('select',{onchange:e=>onchange(e.target.value)},options.map(([value,text])=>el('option',{value},text)));input.value=selected;
 return el('label',{class:'select'},label,input);
}
const seasons=x=>(x.seasons||[]).filter(s=>s.episode_count>0).map(s=>[s.season_number,s.name]);
async function episodes(item,season,page=1,signal){
 if(item.kind==='tv'){
  const x=await api('tmdb/tv/'+item.id+'/season/'+season,{},signal);
  return {items:(x.episodes||[]).map(e=>({id:e.episode_number,title:e.name,summary:e.overview,poster:e.still_path,date:e.air_date}))};
 }
 const x=await api('anime/anime/'+item.id+'/episodes',{page},signal);
 return {more:x.pagination?.has_next_page,items:x.data.map(e=>({id:e.mal_id,title:e.title,date:e.aired?.slice(0,10),filler:e.filler===true}))};
}
function episodeList(item,raw,signal){
 const host=el('section',{class:'episodes'},el('h2',{},'Episodes')), results=el('div',{});
 let request,selectedSeason;
 let hide=read('hide-future',true), skip=read('skip-filler',false);
 function preference(label,current,update){
  const control=button('',()=>{
   update(!current);
   current=!current;sync();fill(selectedSeason);
  });
  function sync(){control.textContent=label+': '+(current?'On':'Off');control.setAttribute('aria-pressed',current)}
  sync();return control;
 }
 host.append(el('div',{class:'actions'},
  preference('Hide unreleased',hide,value=>{hide=value;write('hide-future',value)}),
  item.kind==='anime'?preference('Skip filler',skip,value=>{skip=value;write('skip-filler',value)}):null));
 function fill(season){
  selectedSeason=season;
  request?.abort();
  request=new AbortController();
  results.replaceChildren();
  paginate(results,async(page,fetchSignal)=>{
   const data=await episodes(item,season,page,fetchSignal);
   return {...data,items:data.items.filter(x=>(!hide||released(x.date))&&(!skip||!x.filler))};
  },{
   signal:AbortSignal.any([signal,request.signal]),identify:x=>x.id,empty:'No episodes match these filters.',
   draw:x=>el('article',{class:'episode'},poster({title:'Episode '+x.id,poster:x.poster},true),el('div',{},el('h3',{},x.id+'. '+x.title),el('small',{},[x.date,x.filler?'Filler':null].filter(Boolean).join(' · ')),x.summary?el('p',{},x.summary):null),released(x.date)?playLink('Play',item,watch(item,season,x.id)):el('small',{},'Unreleased'))
  });
 }
 const choices=seasons(raw), first=choices.find(([n])=>n>0)?.[0]??choices[0]?.[0]??1;
 if(item.kind==='tv')host.append(select('Season',choices,first,fill));
 host.append(results);fill(first);return host;
}
export async function showDetails(pane,[kind,id],signal){
 const {item,raw,genres,runtime,date,cast,creator,trailer}=await load(kind,id);
 const old=history().find(x=>key(x)===key(item)&&!x.ended);
 const backdrop=img(item.backdrop||item.poster,'w1280');
 const banner=el('div',{class:'detail-banner'},poster(item),el('div',{},el('span',{class:'kicker'},meta(item)),el('h1',{},item.title),el('p',{class:'meta'},[date,runtime,genres?.join(', ')].filter(Boolean).join(' · ')),el('p',{class:'synopsis'},item.overview||'A description is unavailable.'),creator?el('p',{},(kind==='movie'?'Directed by ':kind==='anime'?'Studio · ':'Created by ')+creator):null,el('p',{id:'cast'},cast?.length?'Cast · '+cast.join(', '):''),el('div',{class:'actions'},playLink(old?'Resume':'▶ Watch',item,watch(old||item),'glass primary'),saveButton(item),...shareTitle(item),trailer&&/^[\w-]{11}$/.test(trailer)?link('Trailer','https://www.youtube.com/watch?v='+trailer):null)));
 if(backdrop)banner.style.backgroundImage='linear-gradient(90deg,#0b0c10fc,#0b0c1066),linear-gradient(0deg,#0b0c10,transparent),url("'+backdrop+'")';
 const below=el('div',{class:'content'});pane.replaceChildren(banner,below);
 expandPoster(banner.querySelector('.art')||banner);
 const opening=openingDetails(item,raw,signal);
 if(opening)below.append(opening);
 scenePreview(item,signal).then(preview=>{if(preview&&!signal.aborted)banner.querySelector('.actions').append(...preview)}).catch(()=>{});
 const release=releaseNotice(item,raw),recap=spoilerSafeRecap(item);
 if(release)below.append(release);
 if(recap)below.append(recap);
 if(kind==='movie'){
  const indicator=el('div',{});below.append(indicator);
  api('credits',{id},signal).then(data=>indicator.append(credits(item,data.label))).catch(()=>{if(!signal.aborted)indicator.append(credits(item,null))});
  if(raw.belongs_to_collection?.id)showFranchise(below,raw.belongs_to_collection.id,signal);
 }
 below.append(reportIssue(item));
 if(kind!=='movie')below.append(episodeList(item,raw,signal));
 if(kind==='anime')api('anime/anime/'+id+'/characters').then(x=>{const castLine=banner.querySelector('#cast');const names=x.data.slice(0,8).map(v=>v.voice_actors?.find(a=>a.language==='Japanese')?.person?.name).filter(Boolean);if(names.length)castLine.textContent='Cast · '+[...new Set(names)].join(', ')}).catch(()=>{});
 for(const [label,endpoint] of [['More Like '+item.title,'similar'],['You Might Like','recommendations']]){
  if(kind==='anime'&&endpoint==='similar')continue;
  const path=kind==='anime'?'anime/anime/'+id+'/recommendations':'tmdb/'+kind+'/'+id+'/'+endpoint;
  below.append(pagedRow(label,source(path,{},kind),signal));
 }
}
async function showFranchise(target,id,signal){
 const section=el('section',{class:'utility-panel'},el('h2',{},'Franchise progress'));target.append(section);
 try{
  const data=await api('tmdb/collection/'+id,{},signal);
  const titles=[...data.parts].sort((a,b)=>(a.release_date||'9999').localeCompare(b.release_date||'9999')).map(x=>tm(x,'movie'));
  const watched=titles.filter(x=>completed(x).length), next=titles.find(x=>!completed(x).length);
  section.replaceChildren(el('h2',{},data.name),el('p',{},watched.length+' / '+titles.length+' watched · Release order'),
   next?link('Next: '+next.title,detail(next)):el('p',{},'You’ve completed this franchise.'),
   el('ol',{},titles.map(x=>el('li',{},link(x.title,detail(x)),completed(x).length?' ✓ Watched':''))));
 }catch(error){if(!signal.aborted)section.append(state(error.message))}
}
export async function showWatch(pane,[kind,id,s='1',e='1',track='sub'],signal){
 if(!/^\d{1,3}$/.test(s)||!/^\d{1,5}$/.test(e)||Number(e)<1||!['sub','dub'].includes(track))throw Error('Episode unavailable.');
 const season=Number(s),episode=Number(e),{item,raw}=await load(kind,id);
 const previous=privateSession()?null:history().find(x=>key(x)===key(item)&&x.season===season&&x.episode===episode&&!x.ended);
 const title=item.title+(kind==='tv'?' · S'+season+' E'+episode:kind==='anime'?' · Episode '+episode:'');
 const controls=el('div',{class:'watch-controls actions'}), status=el('p',{role:'status'});
 const screen=el('div',{class:'screen'},skeleton());pane.replaceChildren(el('div',{class:'watch-page'},link('‹ Title details',detail(item)),el('h1',{},title),screen,controls,status));
 let nextLink,nextMedia,cinema,cancelHandoff;
 const go=(season,episode,track)=>{location.hash=watch(item,season,episode,track)};
 if(kind==='tv'){
  const options=seasons(raw);
  controls.append(select('Season',options,season,value=>go(value,1,track)));
  episodes(item,season).then(({items})=>{
   if(read('hide-future',true))items=items.filter(x=>released(x.date));
   if(!items.length)return;
   controls.append(select('Episode',items.map(x=>[x.id,x.id+' · '+x.title]),episode,value=>go(season,value,track)));
   const i=items.findIndex(x=>x.id===episode),si=options.findIndex(([n])=>n===season);
   if(i>0)controls.append(link('Previous episode',watch(item,season,items[i-1].id,track)));
   else if(i===0&&si>0)controls.append(button('Previous episode',async()=>{try{const x=await episodes(item,options[si-1][0]);const available=x.items.filter(ep=>released(ep.date));if(available.length)go(options[si-1][0],available.at(-1).id,track)}catch(error){status.textContent=error.message}}));
   if(i>=0&&i<items.length-1){
    const upcoming=items[i+1];
    nextMedia={title:upcoming.title,image:upcoming.poster,href:watch(item,season,upcoming.id,track)};
    nextLink=link('Next episode',nextMedia.href);
   }
   else if(i>=0&&si>=0&&options[si+1]){
    const nextSeason=options[si+1][0];
    episodes(item,nextSeason,1,signal).then(({items:following})=>{
     const first=following.find(item=>released(item.date));
     if(!first||signal.aborted)return;
     nextMedia={title:first.title,image:first.poster,href:watch(item,nextSeason,first.id,track)};
     nextLink=link('Next episode',nextMedia.href);controls.append(nextLink);
    }).catch(()=>{});
   }
   if(nextLink)controls.append(nextLink);
  }).catch(error=>{status.textContent=error.message});
 }else if(kind==='anime'){
  const count=raw.episodes||0, number=el('input',{type:'number',min:1,max:count||99999,value:episode,required:'','aria-label':'Episode'});
  controls.append(el('form',{class:'actions',onsubmit:event=>{event.preventDefault();go(season,Number(number.value),track)}},number,el('button',{class:'glass'},'Go to episode')),select('Audio',[['sub','Sub'],['dub','Dub']],track,value=>go(season,episode,value)));
  if(episode>1)controls.append(link('Previous episode',watch(item,season,episode-1,track)));
  if(!count||episode<count){
   {
    const canon=read('skip-filler',false);
    const startPage=Math.floor((episode-1)/100)+1;
    (async()=>{
     for(let page=startPage;!signal.aborted;page++){
      const entries=await episodes(item,season,page,signal);
      const next=entries.items.find(x=>x.id>episode&&(!canon||!x.filler)&&released(x.date));
      if(next){nextMedia={title:next.title,href:watch(item,season,next.id,track)};nextLink=link(canon?'Next canon episode':'Next episode',nextMedia.href);controls.append(nextLink);return}
      if(!entries.more)return;
     }
    })().catch(error=>{if(!signal.aborted)status.textContent=error.message});
   }
  }
 }
 const queries={kind,id,season,episode,track,start:playbackTime(previous?.time)??0};
 const drama=isDrama(item);
 const streamResult=await api('stream',queries,signal);
 const sources=[...(streamResult.sources||[])];
 if(drama)sources.splice(1,0,{id:'kisskh',label:'KissKH'});
 if(!sources.length){
  const availability=kind==='anime'?'https://myanimelist.net/anime/'+id:'https://www.themoviedb.org/'+kind+'/'+id+'/watch';
  screen.replaceChildren(el('div',{class:'state'},el('p',{},'This title isn’t available to play in Nightglass.'),link(kind==='anime'?'Open anime listing':'Find where to watch',availability)));
  return;
 }
 if(!pane.isConnected)return;
 const preference=(drama?'drama-source-':'source-')+key(item);
 const sourceSelect=el('select',{'aria-label':'Playback source'},sources.map(source=>el('option',{value:source.id},source.label)));
 sourceSelect.value=sources.find(source=>source.id===read(preference,'embed'))?.id||sources[0].id;
 const health=el('span',{role:'status'});
 async function checkHealth(){
  health.textContent='Checking sources…';
  try{
   const data=await api('stream',{...queries,health:1},signal);
   health.textContent=data.health.map(x=>(sources.find(source=>source.id===x.id)?.label||x.id)+' · '+x.status).join(' / ');
  }catch(error){if(!signal.aborted)health.textContent=error.message}
 }
 controls.append(el('label',{class:'select'},'Source',sourceSelect),button('Check sources',checkHealth),health);
 const resumeNotice=el('div',{class:'watch-resume',role:'status'});
 controls.after(resumeNotice);
 let playback, expected=queries.start, observed, waiting=false, isolated=false;
 sourceSelect.onchange=()=>{write(preference,sourceSelect.value);mount()};
 async function mount(fresh=false){
  flush();
  cancelHandoff?.();
  playback?.abort();
  expected=playhead??queries.start;
  observed=null;
  waiting=expected>0;
  isolated=fresh;
  resumeNotice.replaceChildren();
  delete resumeNotice.dataset.mismatch;
  if(waiting)resumeNotice.append(el('span',{},'Saved position · '+timestamp(expected)));
  started=false;
  lastEventAt=0;
  ended=false;
  playback=new AbortController();
  const lifetime=AbortSignal.any([signal,playback.signal]);
  const source=sources.find(x=>x.id===sourceSelect.value)||sources[0];
  if(source.id==='kisskh'&&!source.url){
   const mappingKey='kisskh-episode:'+id+':'+season+':'+episode;
   const episodeUrl=value=>{
    if(!/^[1-9]\d{0,8}$/.test(value))return null;
    return 'https://kisskh.megaplay.su/kisskh/'+value+'?color=%23d8fd84&autoplay=true';
   };
   screen.replaceChildren(el('p',{class:'state',role:'status'},'Finding this episode on KissKH…'));
   source.url=episodeUrl(read(mappingKey,''));
   if(!source.url){
    try{source.url=(await api('drama-source',{id,season,episode},lifetime)).source?.url}catch{}
   }
   if(lifetime.aborted)return;
   if(!source.url){
    const input=el('input',{type:'url',required:'',placeholder:'Paste KissKH episode link','aria-label':'KissKH episode link'});
    const message=el('p',{role:'status'},'KissKH could not match '+title+'. Choose another source or link this episode.');
    const form=el('form',{class:'actions',onsubmit:event=>{
     event.preventDefault();
     const url=new URL(input.value);
     const ep=url.searchParams.get('ep');
     const valid=url.protocol==='https:'&&['kisskh.is','www.kisskh.is'].includes(url.hostname)&&url.pathname.startsWith('/Drama/')&&episodeUrl(ep);
     if(!valid){message.textContent='Open the episode on kisskh.is and copy its full episode link.';return}
     write(mappingKey,ep);source.url=valid;mount();
    }},input,el('button',{class:'glass'},'Use this episode'));
    screen.replaceChildren(el('div',{class:'state'},message,form,
     el('a',{class:'glass',href:'https://kisskh.is/Explore?order=1&country=0',target:'_blank',rel:'noopener noreferrer'},'Browse KissKH'),
     button('Retry match',()=>mount())));
    return;
   }
  }
  let player;
  if(source.id==='direct'){
   const native=directPlayer(source,expected,lifetime,trackPlayback);
   player=native.video;attachPlayer(screen,player,native.controls);
   native.controls.append(intermission(player,screen,lifetime));
  }else{
   const url=new URL(source.url);
   if(source.id!=='kisskh')url.searchParams.set('startAt',Math.floor(expected));
   player=el('iframe',{title,src:url.href,allow:'autoplay; fullscreen; encrypted-media; picture-in-picture',allowfullscreen:'',sandbox:'allow-scripts allow-same-origin allow-presentation'});
   if(fresh)player.setAttribute('credentialless','');
   attachPlayer(screen,player);
   window.addEventListener('message',event=>{
    if(event.origin!==url.origin||event.source!==player.contentWindow)return;
    if(source.id==='kisskh'){
     let message=event.data;
     if(typeof message==='string')try{message=JSON.parse(message)}catch{return}
     if(message?.type==='watching-log'||message?.channel==='kisskh'&&message.event==='time'){
      const payload=message.data||message;
      trackPlayback('timeupdate',Number(payload.currentTime),Number(payload.duration));
     }
     if(message?.channel==='kisskh'&&message.event==='complete'&&observed)trackPlayback('ended',observed.duration||observed.time,observed.duration);
     if(message?.channel==='kisskh'&&message.event==='error')status.textContent='KissKH could not play this episode. Try a different source.';
    }else receive(event.data);
   },{signal:lifetime});
  }
  if(source.id==='kisskh'&&waiting)resumeNotice.textContent='Saved position · '+timestamp(expected)+' · Use the player timeline to resume.';
  cinema=cinemaEffects(screen,player,item,title,lifetime);
  if(waiting&&source.id!=='kisskh')cinema.resuming(expected);
  expandPoster(screen);
  player.addEventListener('error',()=>{
   playback.abort();screen.classList.remove('player-expanded');
   if(document.fullscreenElement===screen)document.exitFullscreen().catch(()=>{});
   screen.replaceChildren(state('The player failed to load.',()=>mount()));
  },{signal:lifetime});
 }
 let started=false,lastSaved=0,ended=false,playhead=null,lastEventAt=0,pendingSeconds=0;
 let checkpoint;
 function flush(){
  if(!checkpoint)return;
  const {time,duration,finished}=checkpoint;
  checkpoint=null;
  lastSaved=Date.now();
  saveProgress(item,season,episode,time,duration,finished,track);
  if(!privateSession()){
   logViewing(item,season,episode,pendingSeconds,finished);
   if(finished)markSeries(item,raw,season,episode);
  }
  pendingSeconds=0;
 }
 function showMismatch(time){
  if(resumeNotice.dataset.mismatch)return;
  resumeNotice.dataset.mismatch='true';
  cinema?.manual();
  const fresh='credentialless' in HTMLIFrameElement.prototype;
  resumeNotice.replaceChildren(el('span',{},'Saved position · '+timestamp(expected)+'. The player opened at '+timestamp(time)+'.'),
   fresh&&!isolated?button('Retry saved position',()=>mount(true)):null,
   button('Save from here',()=>{
    if(!observed)return;
    waiting=false;
    delete resumeNotice.dataset.mismatch;
    resumeNotice.replaceChildren();
    started=true;
    trackPlayback('seeked',observed.time,observed.duration);
   }));
 }
 function receive(message){
  const data=message?.data;
  if(message?.type!=='PLAYER_EVENT'||Number(data?.tmdbId??data?.malId)!==Number(id))return;
  if(kind==='tv'&&(Number(data.season)!==season||Number(data.episode)!==episode))return;
  trackPlayback(data.event,data.currentTime,data.duration);
 }
 function trackPlayback(event,currentTime,duration){
  const time=playbackTime(currentTime);
  if(time==null||!['play','pause','seeked','ended','timeupdate'].includes(event))return;
  const length=playbackTime(duration)||0;
  observed={time,duration:length};
  cinema?.playback(event);
  if(waiting){
   if(resumeMismatch(expected,time)){
    if(event==='timeupdate'||event==='pause')showMismatch(time);
    return;
   }
   waiting=false;
   cinema?.reached(time);
   delete resumeNotice.dataset.mismatch;
   resumeNotice.replaceChildren();
  }
  if(event==='play'&&ended||!started&&(event==='play'||event==='timeupdate'&&time>0)){
   started=true;ended=false;recordView(item,season,episode);
  }
  if(!started||ended)return;
  const now=Date.now();
  const elapsed=playhead==null||!lastEventAt||event==='seeked'||event==='play'?0:time-playhead;
  const seconds=elapsed>0&&elapsed<=(now-lastEventAt)/1000*2+2?elapsed:0;
  playhead=time;lastEventAt=now;
  pendingSeconds+=privateSession()?0:seconds;
  ended=event==='ended';
  checkpoint={time,duration:length,finished:ended};
  if(event!=='timeupdate'||now-lastSaved>=1000)flush();
  if(ended){
   status.textContent=nextLink?'Episode finished. Choose Next episode to continue.':'Playback finished.';
   if(nextMedia)cancelHandoff=nextHandoff(screen,nextMedia,item,signal);
  }
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()},{signal});
 window.addEventListener('pagehide',flush,{signal});
 signal.addEventListener('abort',flush,{once:true});
 mount();
}
