import {history,read,write,titles,unique,key} from './data.js';
import {el,button,link,row,card,hero,state,skeleton,detail} from './ui.js';
import {seasonLayer,settings} from './settings.js';
import {mix,paginate,pagedRow,recommended,source} from './paging.js';
import {watchlist} from './watchlist.js';
import {arrangeHome} from './homerows.js';
import {privacyButton,stats} from './activity.js';
import {freeTime,together} from './discovery.js';
import {quality} from './quality.js';
import {tripleFeature,moodPicker,watchlistPicks,posterWall,romanceMatch} from './curation.js';
import {openingHome} from './opening.js';
import {applyEffects,capturePoster} from './effects.js';
import {searchFilters} from './searchfilters.js';
applyEffects();
const main=document.querySelector('main'), form=document.querySelector('#search'), input=form.querySelector('input');
const trend=()=>titles('tmdb/trending/all/week');
const cinema=(kind,path,query)=>titles('tmdb/'+path,query,kind);
const animated=()=>titles('anime/top/anime',{filter:'bypopularity'});
const drama=(country,query={})=>cinema('tv','discover/tv',{with_origin_country:country,with_genres:18,include_adult:false,...query});
function featured(items,atmosphere){
 const banner=hero(items,atmosphere);
 if(main.dataset.season)banner.prepend(seasonLayer(16));
 return banner;
}
const genres=[['Action',28,10759],['Horror',27],['Thriller',53],['Drama',18,18],['Comedy',35,35],['Romance',10749],['Sci-Fi',878,10765],['Fantasy',14,10765],['Mystery',9648,9648],['Crime',80,80],['Adventure',12,10759],['Animation',16,16],['Family',10751,10751],['Documentary',99,99]];
async function combine(tasks){
 const results=await Promise.allSettled(tasks), good=results.filter(x=>x.status==='fulfilled');
 if(!good.length)throw results[0].reason;
 return unique(good.flatMap(x=>x.value));
}
const trending=source('tmdb/trending/all/week');
const movie=(path,params)=>source('tmdb/'+path,params,'movie');
const television=(path,params)=>source('tmdb/'+path,params,'tv');
const dramaSource=(country,params)=>television('discover/tv',{with_origin_country:country,with_genres:18,include_adult:false,...params});
const newReleases=()=>mix(movie('movie/now_playing'),television('tv/on_the_air'),source('anime/seasons/now'));
function lazy(title,load){
 const slot=el('section',{class:'row'},el('h2',{},title),skeleton());
 const signal=pageRequest.signal;
 observer.observe(slot);
 slots.set(slot,()=>slot.replaceChildren(pagedRow(title,load,signal)));
 return slot;
}
let observer, slots, version=0, pageRequest;
let activeHash='', pendingReturn, browse;
const parked=el('div',{hidden:''});
document.body.append(parked);

main.addEventListener('click',event=>{
 const anchor=event.target.closest?.('a');
 if(event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||!anchor)return;
 const current=location.hash||'#/';
 if(!anchor.hash.match(/^#\/(title|watch)\//))return;
 capturePoster(anchor);
 if(/^#\/(title|watch)\//.test(current))return;
 pendingReturn={hash:current,scroll:window.scrollY,focus:anchor,
  rails:[...main.querySelectorAll('.rail')].map(rail=>[rail,rail.scrollLeft]),
  search:input.value,season:main.dataset.season};
});
function navState(hash){
 document.querySelectorAll('nav a').forEach(a=>{
  if(a.hash===hash)a.setAttribute('aria-current','page');
  else a.removeAttribute('aria-current');
 });
}
function restoreBrowsing(hash){
 if(browse?.hash!==hash)return false;
 const previous=browse;browse=null;pendingReturn=null;
 pageRequest?.abort();observer?.disconnect();
 pageRequest=previous.request;observer=previous.observer;slots=previous.slots;
 main.replaceChildren(...parked.childNodes);
 if(previous.season)main.dataset.season=previous.season;
 else delete main.dataset.season;
 input.value=previous.search;
 for(const [rail,left] of previous.rails)rail.scrollLeft=left;
 window.scrollTo(0,previous.scroll);
 previous.focus.focus({preventScroll:true});
 navState(hash);return true;
}

function removeHistory(item){write('history',history().filter(x=>key(x)!==key(item)));render()}
function home(){
 const content=el('div',{class:'content'});
 const past=history(), resume=past.filter(x=>!x.ended);
 const top=el('div',{},skeleton()); main.append(top,content);
 const feature=async()=>{try{let items;try{items=(await trend()).filter(x=>x.backdrop)}catch{items=await animated()}top.replaceChildren(items.length?featured(items.slice(0,6)):state('Featured titles are unavailable.',feature))}catch(e){top.replaceChildren(state(e.message,feature))}};
 feature();
 if(resume.length)content.append(row('Continue Watching',resume,{resume:true,remove:removeHistory}));
 if(past.length){
  const x=past[0];
  const endpoint=x.kind==='anime'?'anime/anime/'+x.id+'/recommendations':'tmdb/'+x.kind+'/'+x.id+'/recommendations';
  content.append(lazy('Because You Watched '+x.title,source(endpoint,{},x.kind)),lazy('Recommended For You',recommended(past)));
 }
 content.append(lazy('Trending Now',trending),lazy('Popular Movies',movie('movie/popular')),
  lazy('Popular TV Shows',television('tv/popular')),lazy('Popular Anime',source('anime/top/anime',{filter:'bypopularity'})),
  lazy('New Releases',newReleases()),lazy('Top Rated',mix(movie('movie/top_rated'),television('tv/top_rated'),source('anime/top/anime'))));
 for(const [name,m,t] of genres)content.append(lazy(name,mix(movie('discover/movie',{with_genres:m}),...(t?[television('discover/tv',{with_genres:t})]:[]))));
 content.append(lazy('Anime',source('anime/seasons/now')));
 arrangeHome(content);
 const opening=openingHome(pageRequest.signal);
 if(opening)content.prepend(opening);
}
function collection(name,load){
 const area=el('div',{class:'grid'});
 main.append(el('div',{class:'content page'},el('h1',{},name),area));
 paginate(area,load,{signal:pageRequest.signal});
}
function romanceHome(){
 const intro=el('div',{class:'content'},el('h1',{},'Romance'),el('div',{class:'actions'},link('Explore K-dramas','#/kdramas'),link('Explore C-dramas','#/cdramas'),link('Romance Match','#/match'),link('Home settings','#/settings')));
 const banner=el('div',{},skeleton());
 main.append(banner,intro);
 async function load(){
  try{
   const shows=await combine([drama('KR'),drama('CN')]);
   const available=shows.filter(show=>show.backdrop);
   const offset=available.length>6?Math.ceil(available.length/2):3;
   const picks=unique([...available.slice(0,3),...available.slice(offset,offset+3),...available]).slice(0,6);
   banner.replaceChildren(picks.length?featured(picks,'romance'):state('Featured dramas are unavailable.',load));
  }catch(error){banner.replaceChildren(state(error.message,load))}
 }
 load();
 intro.append(lazy('Popular K-dramas',dramaSource('KR')),lazy('Popular C-dramas',dramaSource('CN')),
   lazy('Top-rated K-dramas',dramaSource('KR',{sort_by:'vote_average.desc','vote_count.gte':30})),
   lazy('Top-rated C-dramas',dramaSource('CN',{sort_by:'vote_average.desc','vote_count.gte':30})));
}
function search(query){
 const signal=pageRequest.signal;
 const rows=[pagedRow('Movies & TV',source('tmdb/search/multi',{query,include_adult:false}),signal),pagedRow('Anime',source('anime/anime',{q:query,sfw:true}),signal)];
 rows[1].dataset.anime='true';
 const section=el('div',{class:'content page'},el('h1',{},'Search results for “'+query+'”'),searchFilters(rows,signal),rows);
 main.append(section);
}
async function render(){
 const hash=location.hash||'#/';
 ++version;
 if(restoreBrowsing(hash)){activeHash=hash;return}
 const openTitle=/^#\/(title|watch)\//.test(hash);
 if(openTitle&&pendingReturn?.hash===activeHash){
  browse?.request.abort();browse?.observer.disconnect();
  parked.replaceChildren(...main.childNodes);
  browse={...pendingReturn,request:pageRequest,observer,slots};
  pendingReturn=null;
 }else{
  pageRequest?.abort();observer?.disconnect();
  if(!openTitle&&browse){browse.request.abort();browse.observer.disconnect();browse=null;parked.replaceChildren()}
 }
 activeHash=hash;
 pageRequest=new AbortController();
 const signal=pageRequest.signal,revision=version;
 const observed=new WeakMap();
 const tracker=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){tracker.unobserve(entry.target);observed.get(entry.target)?.()}},{rootMargin:'240px'});
 slots=observed;observer=tracker;
 const [route,...params]=location.hash.slice(2).split('/');
 main.replaceChildren();main.className='enter';window.scrollTo(0,0);
 delete main.dataset.season;
 const theme=read('season','standard');
 if((!route||route==='romance')&&['winter','summer'].includes(theme)){
  main.dataset.season=theme;
  main.append(seasonLayer(22));
 }
 navState(hash);
 if(route==='romance'||(!route&&read('romance',false)))return romanceHome();
 if(!route)return home();
 if(route==='settings')return main.append(settings());
 if(route==='discover')return main.append(el('div',{class:'content page'},el('h1',{},'Discover'),el('div',{class:'discovery-grid'},
   ...[['Tonight’s Triple Feature','#/triple'],['Build Your Mood','#/mood'],['Blind Pick','#/blind'],['Pick From My Watchlist','#/savedpicks'],['Watchlist Poster Wall','#/wall'],['Romance Match','#/match'],['Find Something Together','#/together'],['Pick by Free Time','#/time'],['Upcoming Movies','#/upcoming']].map(([name,url])=>link(name,url,'discovery-tile'))),openingHome(signal)));
 if(route==='upcoming')return collection('Upcoming Movies',movie('movie/upcoming',{region:'IN'}));
 if(route==='triple')return main.append(tripleFeature(signal));
 if(route==='mood'||route==='blind')return main.append(moodPicker(signal,route==='blind'));
 if(route==='savedpicks')return main.append(watchlistPicks(signal));
 if(route==='wall')return main.append(posterWall());
 if(route==='match')return main.append(romanceMatch(signal));
 if(route==='time')return main.append(freeTime(signal));
 if(route==='together')return main.append(together(signal));
 if(route==='quality')return main.append(quality());
 if(route==='kdramas'||route==='cdramas')return collection(route==='kdramas'?'Korean Dramas':'Chinese Dramas',dramaSource(route==='kdramas'?'KR':'CN'));
 if(route==='search'){
  try{const query=decodeURIComponent(params.join('/'));input.value=query;return search(query)}
  catch{return main.append(state('Invalid search.'))}
 }
 if(route==='list')return main.append(watchlist());
 if(route==='profile'){
  const items=history();
  const sound=button(read('sound',false)?'Interface sounds on':'Interface sounds off',()=>{write('sound',!read('sound',false));render()});
  const section=el('div',{class:'content page'},el('h1',{},'Profile'),el('div',{class:'actions'},sound,privacyButton()),stats(),el('h2',{},'Recently Watched'),
   el('p',{},'Recent searches'),el('div',{class:'actions'},read('searches',[]).map(q=>link(q,'#/search/'+encodeURIComponent(q)))));
  section.append(items.length?el('div',{class:'grid'},items.map(x=>card(x,true,removeHistory))):state('Your history will appear after playback starts.'));
  return main.append(section);
 }
 if(route==='new'){
  const area=el('div',{class:'content page'},el('h1',{},'New & Popular'),lazy('Trending Now',trending),lazy('New Releases',newReleases()));return main.append(area);
 }
 if(route==='movies'||route==='tv'||route==='anime')return collection({movies:'Movies',tv:'TV Shows',anime:'Anime'}[route],route==='anime'?source('anime/top/anime'):route==='movies'?movie('movie/popular'):television('tv/popular'));
 if(route==='title'||route==='watch'){
  if(browse)main.append(el('div',{class:'content browse-return'},link('‹ Return to browsing',browse.hash)));
  const pane=el('div',{},skeleton());main.append(pane);
  try{const module=await import('./details.js');if(revision===version)await module[route==='title'?'showDetails':'showWatch'](pane,params,signal)}
  catch(e){pane.replaceChildren(state(e.message,render))}
  return;
 }
 main.append(state('Page unavailable.'));
}
document.querySelector('.skip').addEventListener('click',event=>{
 event.preventDefault();
 main.focus();
 main.scrollIntoView({block:'start'});
});
let debounce;
function openSearch(){const q=input.value.trim();if(q.length<2)return;write('searches',[q,...read('searches',[]).filter(v=>v!==q)].slice(0,10));location.hash='#/search/'+encodeURIComponent(q)}
input.addEventListener('input',()=>{clearTimeout(debounce);debounce=setTimeout(openSearch,330)});
form.onsubmit=e=>{e.preventDefault();clearTimeout(debounce);const previous=location.hash;openSearch();if(previous===location.hash&&previous.startsWith('#/search/'))render()};
input.setAttribute('aria-keyshortcuts','/');
document.addEventListener('keydown',event=>{
 if(event.key!=='/'||event.defaultPrevented||event.altKey||event.ctrlKey||event.metaKey||
  document.fullscreenElement||document.querySelector('.player-expanded')||
  event.target?.closest?.('input, textarea, select, [contenteditable]'))return;
 event.preventDefault();
 input.focus();
 input.select();
});
let audio;
document.addEventListener('click',e=>{if(!read('sound',false)||!e.target.closest('a,button'))return;try{audio??=new AudioContext();const oscillator=audio.createOscillator(),gain=audio.createGain(),now=audio.currentTime;oscillator.frequency.value=420;gain.gain.setValueAtTime(.025,now);gain.gain.exponentialRampToValueAtTime(.001,now+.09);oscillator.connect(gain).connect(audio.destination);oscillator.start();oscillator.stop(now+.1)}catch{}});
window.addEventListener('nightglass-list',()=>{if(location.hash==='#/list')render()});
window.addEventListener('hashchange',render);render();
