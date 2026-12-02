import {api,key,list,read,write,tm} from './data.js';
import {button,card,detail,el,link,state} from './ui.js';

export function freeTime(signal){
 const input=el('input',{type:'text',required:'',maxlength:'32',placeholder:'I have 45 minutes','aria-label':'Available minutes'});
 const results=el('div',{class:'grid'}), notice=el('p',{role:'status'});
 let revision=0;
 const form=el('form',{class:'actions',onsubmit:async event=>{
  event.preventDefault();
  const match=input.value.trim().match(/^(?:i have\s+)?(\d{1,3})(?:\s*(?:min|minutes?))?$/i);
  const minutes=Number(match?.[1]);
  if(!(minutes>=1&&minutes<=600)){notice.textContent='Enter between 1 and 600 minutes.';return}
  const token=++revision;
  results.replaceChildren();notice.textContent='Finding titles…';
  try{
   const [movies,shows]=await Promise.allSettled([
    api('tmdb/discover/movie',{'with_runtime.lte':minutes,'with_runtime.gte':1,include_adult:false},signal),
    api('tmdb/tv/popular',{},signal)
   ]);
   const matches=movies.status==='fulfilled'?movies.value.results.map(x=>card(tm(x,'movie'))):[];
   const episodes=shows.status==='fulfilled'?await Promise.allSettled(shows.value.results.slice(0,8).map(async show=>{
    const data=await api('tmdb/tv/'+show.id,{},signal), episode=data.last_episode_to_air;
    if(!(episode?.runtime>0&&episode.runtime<=minutes))return null;
    return el('div',{class:'utility-panel'},el('h3',{},data.name),el('p',{},episode.name+' · '+episode.runtime+' min'),link('Play episode','#/watch/tv/'+show.id+'/'+episode.season_number+'/'+episode.episode_number+'/sub'));
   })):[];
   if(signal.aborted||token!==revision)return;
   results.replaceChildren(...matches,...episodes.flatMap(x=>x.status==='fulfilled'&&x.value?[x.value]:[]));
   notice.textContent=results.children.length?'Titles for '+minutes+' minutes':movies.status==='rejected'&&shows.status==='rejected'?'Catalog unavailable. Try again.':'No matching titles found.';
  }catch(error){if(!signal.aborted&&token===revision)notice.textContent=error.message}
 }},input,el('button',{class:'glass primary'},'Find titles'));
 return el('div',{class:'content page'},el('h1',{},'Pick by Free Time'),form,notice,results);
}

export function sharePicks(items){return items.map(key).join(',')}
export function matchingPicks(items,code){
 const accepted=new Set(code.trim().split(',').filter(x=>/^(movie|tv|anime):[1-9]\d*$/.test(x)));
 return items.filter(item=>accepted.has(key(item)));
}

export function together(signal){
 const page=el('div',{class:'content page'},el('h1',{},'Find Something Together'));
 const area=el('div',{class:'utility-panel'});
 page.append(area);
 async function start(){
  area.textContent='Loading titles…';
  let picks;
  try{picks=(await api('tmdb/trending/all/week',{},signal)).results.filter(x=>['movie','tv'].includes(x.media_type)).slice(0,15).map(x=>tm(x))}
  catch(error){if(!signal.aborted)area.replaceChildren(state(error.message,start));return}
  if(signal.aborted)return;
  let index=0,startX=null;
  const likes=[], local=read('together-picks',[]);
  function finish(){
   write('together-picks',likes);
   const code=el('textarea',{readonly:'',rows:3,'aria-label':'Your picks code'});code.value=sharePicks(likes);
   const other=el('textarea',{rows:3,'aria-label':'Partner picks code',placeholder:'Paste partner’s picks code',maxlength:1000});
   const match=el('div',{class:'grid',role:'status'});
   area.replaceChildren(el('h2',{},'Compare picks'),el('p',{},'Send your code to your partner. Paste their code to find mutual picks.'),code,
    button('Copy my picks',async()=>{try{await navigator.clipboard.writeText(code.value)}catch{code.focus();code.select()}}),
    other,button('Find matches',()=>{
     const titles=matchingPicks(likes,other.value);
     match.replaceChildren(...(titles.length?titles.map(x=>card(x)):[state('No mutual picks.')]));
    }),button('Start over',start),match);
  }
  function vote(yes){if(index>=picks.length)return;if(yes)likes.push(picks[index]);index++;draw()}
  function draw(){
   if(index>=picks.length){finish();return}
   const view=el('div',{class:'together-card'},card(picks[index]));
   view.addEventListener('pointerdown',event=>{startX=event.clientX});
   view.addEventListener('pointerup',event=>{if(startX==null)return;const delta=event.clientX-startX;startX=null;if(Math.abs(delta)>55)vote(delta>0)});
   view.addEventListener('pointercancel',()=>{startX=null});
   area.replaceChildren(el('p',{},(index+1)+' / '+picks.length),view,el('div',{class:'actions'},button('Pass',()=>vote(false)),button('Pick',()=>vote(true)),local.length?button('Compare previous picks',()=>{likes.push(...local);finish()}):null));
  }
  draw();
 }
 start();return page;
}
