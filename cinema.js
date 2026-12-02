import {img} from './data.js';
import {button,el,link,poster} from './ui.js';
import {animated} from './effects.js';
import {timestamp} from './resume.js';

export function cinemaEffects(screen,player,item,title,signal){
 const src=img(item.backdrop||item.poster,'w780');
 const cover=el('div',{class:'player-cover','aria-hidden':'true'});
 if(src)cover.style.backgroundImage='linear-gradient(0deg,#090b11b9,transparent),url("'+src+'")';
 if(src&&animated())screen.append(cover);
 const pause=el('div',{class:'pause-art','aria-hidden':'true'},el('strong',{},title));
 const rewind=el('div',{class:'resume-rewind',role:'status'});
 pause.hidden=true;rewind.hidden=true;
 screen.append(pause,rewind);
 let delay,hide,hasStarted=false;
 const reveal=()=>{cover.classList.add('player-cover-ready')};
 const fallback=setTimeout(reveal,3500);
 player.addEventListener('load',reveal,{once:true,signal});
 player.addEventListener('loadeddata',reveal,{once:true,signal});
 signal.addEventListener('abort',()=>{
  clearTimeout(delay);clearTimeout(hide);clearTimeout(fallback);document.body.classList.remove('room-dimming');
 },{once:true});
 function playback(event){
  if(event==='play'||event==='timeupdate'&&!hasStarted){
   hasStarted=true;
   clearTimeout(delay);
   pause.hidden=true;
   reveal();
   if(animated())document.body.classList.add('room-dimming');
  }
  if(event==='pause'||event==='ended'){
   document.body.classList.remove('room-dimming');
   clearTimeout(delay);
   if(event==='pause'&&animated())delay=setTimeout(()=>{pause.hidden=false},5000);
   else pause.hidden=true;
  }
 }
 function resuming(time){
  if(!time||!animated())return;
  rewind.hidden=false;
  rewind.textContent='Resuming at '+timestamp(time);
 }
 function reached(time){
  if(rewind.hidden)return;
  rewind.textContent='Resumed at '+timestamp(time);
  clearTimeout(hide);
  hide=setTimeout(()=>{rewind.hidden=true},1100);
 }
 return {playback,resuming,reached,manual(){rewind.hidden=true}};
}

export function intermission(video,screen,signal){
 const notice=el('div',{class:'intermission-panel',hidden:''}), clock=el('p',{role:'status'});
 let interval,deadline=0;
 function time(){
  const remaining=deadline-Date.now();
  clock.textContent=!deadline?'':remaining>0?'Reminder in '+timestamp(Math.ceil(remaining/1000)):'Time to come back.';
  if(deadline&&remaining<=0){clearInterval(interval);deadline=0}
 }
 function timer(minutes){clearInterval(interval);deadline=Date.now()+minutes*60000;time();interval=setInterval(time,1000)}
 function close(){
  notice.hidden=true;clearInterval(interval);deadline=0;clock.textContent='';
 }
 const start=button('Intermission',()=>{
  video.pause();
  notice.hidden=false;
  notice.querySelector('h2').textContent='Return at '+timestamp(video.currentTime);
  notice.querySelector('button').focus();
 });
 notice.append(el('h2',{},'Intermission'),clock,el('div',{class:'actions'},
  button('Resume',()=>{close();video.play().catch(()=>{});video.focus()},'glass primary'),
  button('Remind me in 2 min',()=>timer(2)),button('Remind me in 5 min',()=>timer(5))));
 video.addEventListener('play',close,{signal});
 signal.addEventListener('abort',()=>clearInterval(interval),{once:true});
 screen.append(notice);return start;
}
export function nextHandoff(screen,next,item,signal){
 const clock=el('p',{role:'status'});
 const panel=el('div',{class:'next-handoff'},poster({title:next.title,poster:next.image||item.backdrop||item.poster},true),
  el('h2',{},'Up next · '+next.title),clock);
 let interval,remaining=10;
 function cancel(){clearInterval(interval);panel.remove();signal.removeEventListener('abort',cancel)}
 const play=link('Play Now',next.href,'glass primary');
 play.addEventListener('click',cancel);
 panel.append(el('div',{class:'actions'},play,button('Cancel',cancel)));
 screen.append(panel);
 clock.textContent='Next episode in 10 seconds';
 interval=setInterval(()=>{
  if(--remaining<=0){cancel();location.hash=next.href}
  else clock.textContent='Next episode in '+remaining+' seconds';
 },1000);
 signal.addEventListener('abort',cancel,{once:true});
 return cancel;
}
