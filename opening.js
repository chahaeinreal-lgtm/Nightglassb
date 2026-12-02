import {api,read,write,key} from './data.js';
import {button,detail,el,link} from './ui.js';
import {nextBroadcast,released} from './episodeinfo.js';

export function openingEvent(item,raw){
 if(item.kind==='movie'&&raw.release_date&&!released(raw.release_date))return {date:raw.release_date};
 if(item.kind==='tv'&&raw.next_episode_to_air?.air_date&&!released(raw.next_episode_to_air.air_date)){
  const episode=raw.next_episode_to_air;
  return {date:episode.air_date,episode:episode.name,number:episode.episode_number,season:episode.season_number};
 }
 if(item.kind==='anime'&&raw.airing){
  const date=nextBroadcast(raw.broadcast);
  if(date)return {date:date.toISOString(),estimated:true};
 }
 return null;
}
export function countdown(event,now=new Date()){
 if(!event?.date)return '';
 const dateOnly=/^\d{4}-\d{2}-\d{2}$/.test(event.date);
 const date=new Date(event.date+(dateOnly?'T00:00:00':''));
 if(!Number.isFinite(date.valueOf()))return '';
 const text=new Intl.DateTimeFormat(undefined,dateOnly?{dateStyle:'full'}:{dateStyle:'medium',timeStyle:'short'}).format(date);
 const remaining=date-now;
 const time=remaining<=0?'Release date reached':dateOnly?'In '+Math.ceil(remaining/86400000)+' days':'In '+Math.floor(remaining/3600000)+'h '+Math.floor(remaining%3600000/60000)+'m';
 return [text,time,dateOnly?'Exact time unavailable':event.estimated?'Scheduled local time':null].filter(Boolean).join(' · ');
}
function openingPanel(item,event,signal,showLink){
 const clock=el('p',{class:'release-info'});
 const sync=()=>{clock.textContent=countdown(event)};
 sync();
 const timer=setInterval(sync,30000);
 signal.addEventListener('abort',()=>clearInterval(timer),{once:true});
 const identity=key(item);
 function pinned(){return key(read('opening',{})?.item||{})===identity}
 const pin=button('',()=>{
  write('opening',pinned()?null:{item,event});
  if(showLink){panel.remove();clearInterval(timer)}
  else update();
 });
 function update(){pin.textContent=pinned()?'Unpin opening night':'Pin opening night';pin.setAttribute('aria-pressed',pinned())}
 update();
 const panel=el('section',{class:'utility-panel opening-panel'},el('h2',{},'Opening Night'),
  showLink?link(item.title,detail(item)):null,event.episode?el('p',{},'S'+event.season+' E'+event.number+' · '+event.episode):null,clock,pin);
 return panel;
}
export function openingDetails(item,raw,signal){
 const event=openingEvent(item,raw);
 return event?openingPanel(item,event,signal,false):null;
}
export function openingHome(signal){
 const saved=read('opening',null);
 return saved?openingPanel(saved.item,saved.event,signal,true):null;
}
export async function scenePreview(item,signal){
 const result=await api('preview',{kind:item.kind,id:item.id},signal);
 if(!result.url||signal.aborted)return null;
 const dialog=el('dialog',{class:'scene-dialog','aria-label':'Scene preview'});
 const video=el('video',{src:result.url,controls:'',playsinline:'',preload:'none'});
 const close=button('Close preview',()=>dialog.close());
 const open=link('Open title',detail(item),'glass primary');
 open.addEventListener('click',()=>dialog.close());
 dialog.append(el('h2',{},'One Scene to Decide'),video,el('div',{class:'actions'},open,close));
 dialog.addEventListener('close',()=>video.pause());
 signal.addEventListener('abort',()=>{video.pause();dialog.remove()},{once:true});
 return [button('One Scene to Decide',()=>{dialog.showModal();video.play().catch(()=>{})}),dialog];
}
