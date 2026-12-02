import {button,el} from './ui.js';

export function attachPlayer(screen,frame,extras){
 screen.replaceChildren(frame);
 if(extras)screen.append(el('div',{class:'player-toolbar'},extras));
}

export function directPlayer(source,start,signal,onEvent){
 const video=el('video',{controls:'',playsinline:'',autoplay:'',preload:'metadata'});
 if(source.captions){
  video.crossOrigin='anonymous';
  video.append(el('track',{kind:'subtitles',srclang:'en',label:'English',src:source.captions}));
 }
 video.src=source.url;
 const controls=el('div',{class:'actions native-controls'}), feedback=el('span',{role:'status'});
 let release=null;
 const jump=seconds=>{video.currentTime=Math.min(video.duration||Infinity,Math.max(0,video.currentTime+seconds))};
 video.addEventListener('loadedmetadata',()=>{if(start>0)video.currentTime=Math.min(start,video.duration||start)},{once:true,signal});
 for(const event of ['play','pause','seeked','ended','timeupdate']){
  video.addEventListener(event,()=>onEvent(event,video.currentTime,video.duration),{signal});
 }
 let touch;
 function side(x){
  const box=video.getBoundingClientRect();
  return x<box.left+box.width*.4?-1:x>box.right-box.width*.4?1:0;
 }
 video.addEventListener('dblclick',event=>{
  if(!touch||performance.now()-touch.at>400)jump(side(event.clientX)*10);
 },{signal});
 video.addEventListener('pointerup',event=>{
  if(event.pointerType!=='touch')return;
  const now=performance.now(), direction=side(event.clientX);
  if(touch&&now-touch.at<350&&direction!==0&&touch.direction===direction)jump(direction*10);
  touch={at:now,direction};
 },{signal});
 const hold=button('Hold to pause',()=>{});
 hold.addEventListener('pointerdown',event=>{
  release=!video.paused;video.pause();hold.setPointerCapture(event.pointerId);
 },{signal});
 const resume=()=>{if(release){video.play().catch(()=>{});release=null}};
 for(const event of ['pointerup','pointercancel','lostpointercapture','blur','keyup'])hold.addEventListener(event,resume,{signal});
 hold.addEventListener('keydown',event=>{
  if(event.key===' '&&!event.repeat){event.preventDefault();release=!video.paused;video.pause()}
 },{signal});
 let restoreTrack;
 const replay=button('Replay 10s with subtitles',()=>{
  restoreTrack?.();
  const track=video.textTracks[0];
  if(!track){feedback.textContent='Subtitles are unavailable for this source.';return}
  const end=video.currentTime, previous=track.mode;
  track.mode='showing';jump(-10);video.play().catch(()=>{});
  restoreTrack=()=>{track.mode=previous;video.removeEventListener('timeupdate',finish);restoreTrack=null};
  function finish(){if(video.currentTime>=end)restoreTrack?.()}
  video.addEventListener('timeupdate',finish,{signal});
 });
 replay.disabled=!source.captions;
 controls.append(button('−10 s',()=>jump(-10)),button('+10 s',()=>jump(10)),hold,replay,feedback);
 video.addEventListener('keydown',event=>{
  if(event.key==='Enter'&&!video.controls){event.preventDefault();video.controls=true;return}
  if(event.key==='Escape'&&video.controls){event.preventDefault();video.controls=false;return}
  if(!video.controls&&['ArrowLeft','ArrowRight'].includes(event.key)){
   event.preventDefault();jump(event.key==='ArrowLeft'?-10:10);
  }
 },{signal});
 const dpad=button('D-pad mode',()=>{
  video.controls=!video.controls;
  dpad.setAttribute('aria-pressed',String(!video.controls));
  video.focus();
 });
 video.tabIndex=0;
 controls.append(dpad);
 return {video,controls};
}
