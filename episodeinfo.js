import {api} from './data.js';
import {completed} from './activity.js';
import {el,button,state} from './ui.js';

export function released(date,now=new Date()){
 return !date||date.slice(0,10)<=new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
}
const weekdays=['Sundays','Mondays','Tuesdays','Wednesdays','Thursdays','Fridays','Saturdays'];
export function nextBroadcast(broadcast,now=new Date()){
 const day=weekdays.indexOf(broadcast?.day);
 if(day<0||!/^\d{2}:\d{2}$/.test(broadcast?.time)||!broadcast?.timezone)return null;
 try{
  const format=new Intl.DateTimeFormat('en-CA',{timeZone:broadcast.timezone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  function local(value){
   const parts=Object.fromEntries(format.formatToParts(value).map(x=>[x.type,x.value]));
   return Date.UTC(parts.year,parts.month-1,parts.day,parts.hour,parts.minute);
  }
  const [hour,minute]=broadcast.time.split(':').map(Number);
  if(hour>23||minute>59)return null;
  const today=new Date(local(now)), midnight=Date.UTC(today.getUTCFullYear(),today.getUTCMonth(),today.getUTCDate());
  const gap=(day-today.getUTCDay()+7)%7;
  const wall=midnight+gap*86400000+hour*3600000+minute*60000;
  function convert(value){
   let date=value;
   for(let i=0;i<3;i++)date+=value-local(new Date(date));
   return new Date(date);
  }
  const date=convert(wall);
  return date>now?date:convert(wall+7*86400000);
 }catch{return null}
}

export function releaseNotice(item,raw){
 if(item.kind==='anime'&&raw.airing){
  const date=nextBroadcast(raw.broadcast);
  if(!date)return null;
  const hours=Math.ceil((date-Date.now())/3600000);
  return el('p',{class:'release-info'},'Next scheduled broadcast · '+new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'}).format(date)+' · In about '+hours+' h · Based on the weekly schedule');
 }
 const next=item.kind==='tv'?raw.next_episode_to_air?.air_date:undefined;
 if(!next||released(next))return null;
 const [y,m,d]=next.split('-').map(Number), date=new Date(y,m-1,d);
 const days=Math.round((Date.UTC(y,m-1,d)-Date.UTC(new Date().getFullYear(),new Date().getMonth(),new Date().getDate()))/86400000);
 return el('p',{class:'release-info'},'Next episode · '+new Intl.DateTimeFormat(undefined,{dateStyle:'full'}).format(date)+' · '+days+(days===1?' day away':' days away')+' · Exact time unavailable');
}
export function spoilerSafeRecap(item){
 if(item.kind==='movie')return null;
 const last=completed(item).sort((a,b)=>b.season-a.season||b.episode-a.episode)[0];
 if(!last)return null;
 const label=(item.kind==='tv'?'Season '+last.season+' · ':'')+'Episode '+last.episode;
 const panel=el('section',{class:'utility-panel'},el('h2',{},'Where Did I Stop?'),el('p',{},'Last completed · '+label));
 if(item.kind==='tv'||item.kind==='anime'){
  const result=el('div',{role:'status'});
  panel.append(button('Recap last episode',async()=>{
   result.textContent='Loading recap…';
   try{
    if(item.kind==='anime'){
     const page=Math.floor((last.episode-1)/100)+1;
     const data=await api('anime/anime/'+item.id+'/episodes',{page});
     const ep=data.data.find(x=>x.mal_id===last.episode);
     result.textContent=ep?.title?'You finished “'+ep.title+'”. A plot recap is unavailable.':'A recap is unavailable for this episode.';
    }else{
     const data=await api('tmdb/tv/'+item.id+'/season/'+last.season);
     const ep=data.episodes.find(x=>x.episode_number===last.episode);
     result.textContent=ep?.overview||'A recap is unavailable for this episode.';
    }
   }catch(error){result.replaceChildren(state(error.message))}
  }),result);
 }
 return panel;
}
