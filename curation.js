import {api,list,tm,key} from './data.js';
import {button,card,detail,el,link,poster,state} from './ui.js';

const moods={
 eerie:{label:'Eerie',movie:27,tv:9648},
 'slow burn':{label:'Slow burn',movie:53,tv:18},
 cozy:{label:'Cozy',movie:35,tv:35},
 romantic:{label:'Romantic',movie:10749,tv:18},
 space:{label:'Space adventure',movie:878,tv:10765}
};
const lineups={
 space:{label:'Space Goes Wrong',kind:'movie',params:{with_genres:'878,53'}},
 cozy:{label:'Cozy K-Drama Night',kind:'tv',params:{with_origin_country:'KR',with_genres:'18,35'}},
 mystery:{label:'A Night of Mysteries',kind:'movie',params:{with_genres:9648}}
};
function control(label,choices,value,change){
 const select=el('select',{onchange:change},choices.map(([id,name])=>el('option',{value:id},name)));
 select.value=value;return el('label',{class:'select'},label,select);
}
async function discover(kind,params,signal){
 const result=await api('tmdb/discover/'+kind,{include_adult:false,sort_by:'popularity.desc',...params},signal);
 return result.results.map(x=>tm(x,kind));
}
const infoCache=new Map();
async function details(item,signal){
 const id=key(item);
 if(infoCache.has(id))return infoCache.get(id);
 const kind=item.kind;
 const raw=kind==='anime'?(await api('anime/anime/'+item.id+'/full',{},signal)).data:await api('tmdb/'+kind+'/'+item.id,{},signal);
 const minutes=kind==='anime'?Number.parseInt(raw.duration,10):kind==='tv'?(raw.last_episode_to_air?.runtime||raw.episode_run_time?.[0]):raw.runtime;
 const info={...item,minutes,status:raw.status,overview:item.overview||raw.overview||raw.synopsis};
 infoCache.set(id,info);
 return info;
}
export function timeFit(items,limit,count=3){
 return items.filter(item=>Number.isFinite(item.minutes)&&item.minutes>0&&item.minutes<=limit).slice(0,count);
}
async function enrich(items,signal){
 const results=await Promise.allSettled(items.map(item=>details(item,signal)));
 const available=results.flatMap(x=>x.status==='fulfilled'?[x.value]:[]);
 if(!available.length&&results.length)throw results[0].reason;
 return available;
}
function resultsPanel(title,query,signal,form,layout){
 const page=el('div',{class:'content page'},el('h1',{},title)), results=el('div',{role:'region','aria-label':title+' results'}), status=el('p',{role:'status'});
 let request;
 async function update(){
  request?.abort();request=new AbortController();
  const active=AbortSignal.any([signal,request.signal]);
  status.textContent='Finding titles…';
  try{
   const items=await query(active);
   if(active.aborted)return;
   status.textContent='';
   results.replaceChildren(...layout(items));
  }catch(error){
   if(active.aborted)return;
   status.textContent='';
   results.replaceChildren(state(error.name==='TimeoutError'?'The catalog timed out.':error.message,update));
  }
 }
 page.append(form(update),status,results);
 return {page,update};
}
function tiles(items){
 if(!items.length)return [state('No matching titles with a known runtime.')];
 return [el('div',{class:'grid'},items.map(item=>el('div',{},card(item),
  item.minutes?el('small',{},item.minutes+' min'+(item.kind==='movie'?'':' per episode')):null)))];
}
export function tripleFeature(signal){
 let theme='space';
 const view=resultsPanel('Tonight’s Triple Feature',async active=>{
  const chosen=lineups[theme];return timeFit(await enrich((await discover(chosen.kind,chosen.params,active)).slice(0,7),active),Infinity);
 },signal,update=>control('Theme',Object.entries(lineups).map(([id,x])=>[id,x.label]),theme,e=>{theme=e.target.value;update()}),
 items=>items.length?[el('p',{class:'meta'},items.reduce((sum,item)=>sum+item.minutes,0)+' min total'+(items.some(i=>i.kind==='tv')?' · one episode per show':'')),...tiles(items)]:tiles(items));
 view.update();return view.page;
}
export function moodPicker(signal,blind=false){
 const selected=new Set(['eerie']);let limit=120, revealIndex=0;
 const view=resultsPanel(blind?'Blind Pick':'Build Your Mood',async active=>{
  const tags=[...selected].map(x=>moods[x].movie);
  const titles=await discover('movie',{'with_runtime.lte':limit,'with_runtime.gte':1,with_genres:tags.join('|')},active);
  const rank=item=>tags.filter(tag=>item.genres.includes(tag)).length;
  const ranked=titles.sort((a,b)=>rank(b)-rank(a));
  return timeFit(await enrich(ranked.slice(0,9),active),limit,blind?8:6);
 },signal,update=>{
  const filters=el('fieldset',{class:'settings-group'},el('legend',{},'Mood and time'));
  return el('div',{},filters,el('div',{class:'list-tools'},control('Maximum time',[['60','1 hour'],['90','90 minutes'],['120','2 hours'],['180','3 hours']],String(limit),e=>{limit=Number(e.target.value);revealIndex=0;update()})));
 },items=>{
  if(!blind||!items.length)return tiles(items);
  const choice=el('div',{class:'utility-panel blind-choice'});
  function draw(){
   const item=items[revealIndex%items.length];
   const premise=item.overview?.split(/(?<=[.!?])\s/)[0].split(item.title).join('this film').slice(0,240)||'Premise unavailable.';
   choice.replaceChildren(el('p',{class:'kicker'},[...selected].map(id=>moods[id].label).join(' · ')||'Any mood'),
    el('p',{},premise),el('p',{class:'meta'},item.minutes+' minutes'),
    el('div',{class:'actions'},button('Reveal title',()=>{choice.replaceChildren(...tiles([item]));choice.querySelector('.cardlink')?.focus()},'glass primary'),button('Another premise',()=>{revealIndex++;draw();choice.querySelector('button')?.focus()})));
  }
  draw();return [choice];
 });
 const fieldset=view.page.querySelector('fieldset');
 for(const [id,x] of Object.entries(moods)){
  const choice=button(x.label,()=>{
   if(selected.has(id))selected.delete(id);else selected.add(id);
   choice.setAttribute('aria-pressed',selected.has(id));
   revealIndex=0;view.update();
  });
  choice.setAttribute('aria-pressed',selected.has(id));
  fieldset.append(choice);
 }
 view.update();return view.page;
}
export function watchlistPicks(signal){
 let minutes=90;
 const view=resultsPanel('Pick From My Watchlist',async active=>{
  const saved=list(), matches=[];
  for(let i=0;i<saved.length&&matches.length<3;i+=5){
   const results=await Promise.allSettled(saved.slice(i,i+5).map(x=>details(x,active)));
   if(active.aborted)return [];
   matches.push(...timeFit(results.flatMap(x=>x.status==='fulfilled'?[x.value]:[]),minutes,3-matches.length));
  }
  return matches;
 },signal,update=>control('Available time',[['30','30 minutes'],['45','45 minutes'],['60','1 hour'],['90','90 minutes'],['120','2 hours'],['180','3 hours']],String(minutes),e=>{minutes=Number(e.target.value);update()}),
 items=>items.length?tiles(items):[state('No saved titles fit this time limit.')]);
 view.update();return view.page;
}
export function posterWall(){
 const page=el('div',{class:'content page poster-wall'},el('h1',{},'Watchlist Poster Wall'),link('Back to My List','#/list'));
 const full=button('Full screen',async()=>{
  if(document.fullscreenElement===page){await document.exitFullscreen();return}
  if(page.classList.contains('wall-expanded')){page.classList.remove('wall-expanded');full.textContent='Full screen';return}
  try{await page.requestFullscreen()}catch{page.classList.add('wall-expanded');full.textContent='Exit full screen'}
 });
 page.append(full);
 page.addEventListener('fullscreenchange',()=>{full.textContent=document.fullscreenElement===page?'Exit full screen':'Full screen'});
 const saved=list();
 if(!saved.length){page.append(state('Your watchlist is empty.'));return page}
 const gallery=el('div',{class:'poster-gallery','aria-label':'Saved posters'},saved.map(item=>el('a',{href:detail(item),'aria-label':item.title},poster(item),el('strong',{},item.title))));
 gallery.addEventListener('keydown',event=>{
  if(!['ArrowRight','ArrowLeft'].includes(event.key))return;
  const cards=[...gallery.children], index=cards.indexOf(event.target.closest('a'));
  const target=cards[index+(event.key==='ArrowRight'?1:-1)];
  if(target){event.preventDefault();target.focus();target.scrollIntoView({block:'nearest',inline:'center'})}
 });
 const scrub=el('input',{type:'range',min:0,max:saved.length-1,value:0,'aria-label':'Poster position',oninput:event=>{
  gallery.children[Number(event.target.value)]?.scrollIntoView({block:'nearest',inline:'center'});
 }});
 gallery.addEventListener('focusin',event=>{scrub.value=[...gallery.children].indexOf(event.target.closest('a'))});
 gallery.addEventListener('scroll',()=>{
  const width=gallery.scrollWidth-gallery.clientWidth;
  if(width>0)scrub.value=Math.round(gallery.scrollLeft/width*(saved.length-1));
 },{passive:true});
 page.append(gallery,scrub);return page;
}
async function keyword(phrase,signal){
 const data=await api('tmdb/search/keyword',{query:phrase},signal);
 return data.results.find(x=>x.name.toLowerCase()===phrase)?.id;
}
export function romanceMatch(signal){
 let country='KR', trope='', setting='', finished=false;
 const view=resultsPanel('Romance Match',async active=>{
  const phrases=[trope,setting].filter(Boolean);
  const tags=await Promise.all(phrases.map(phrase=>keyword(phrase,active)));
  if(tags.some(x=>!x))throw Error('This filter has no matching catalog keyword. Try a different trope or setting.');
  const items=await discover('tv',{with_origin_country:country,with_genres:18,with_keywords:tags.join(','),with_status:finished?'3':''},active);
  return items.slice(0,18);
 },signal,update=>el('div',{class:'actions list-tools'},
  control('Catalog',[['KR','Korean dramas'],['CN','Chinese dramas']],country,e=>{country=e.target.value;update()}),
  control('Trope',[['','Any trope'],['fake dating','Fake dating'],['second chance','Second chance'],['enemies to lovers','Enemies to lovers']],trope,e=>{trope=e.target.value;update()}),
  control('Setting',[['','Any setting'],['high school','High school'],['workplace','Workplace'],['small town','Small town']],setting,e=>{setting=e.target.value;update()}),
  el('label',{},el('input',{type:'checkbox',onchange:e=>{finished=e.target.checked;update()}}),' Finished airing')),
 items=>items.length?tiles(items):[state('No dramas match this combination.')]);
 view.update();return view.page;
}
