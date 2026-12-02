import {img,read,write,key,list} from './data.js';

let posterOrigin, toastTimer;
export function effectsLevel(){return read('effects-level','full')}
export function animated(){return effectsLevel()!=='off'&&!matchMedia('(prefers-reduced-motion: reduce)').matches}
function lightMotion(){return effectsLevel()==='light'||matchMedia('(pointer:coarse), (max-width:650px)').matches}
export function applyEffects(){
 document.documentElement.dataset.effects=effectsLevel();
 const logo=document.querySelector('.logo');
 try{
  if(!sessionStorage.getItem('nightglass-logo-seen')){
   sessionStorage.setItem('nightglass-logo-seen','yes');
   if(animated())logo.classList.add('logo-launch');
  }
 }catch{}
}
export function capturePoster(anchor){
 const image=anchor.closest('.card')?.querySelector('.art img');
 if(!image||!animated())return;
 posterOrigin={src:image.currentSrc||image.src,bounds:image.getBoundingClientRect(),at:performance.now(),route:anchor.hash};
}
export function expandPoster(target){
 const origin=posterOrigin;
 posterOrigin=null;
 if(!origin||origin.route!==location.hash||performance.now()-origin.at>3500||!animated())return;
 const end=target.getBoundingClientRect();
 if(!end.width||!origin.bounds.width)return;
 const picture=document.createElement('img');
 picture.src=origin.src;picture.alt='';picture.className='poster-flight';
 Object.assign(picture.style,{left:origin.bounds.left+'px',top:origin.bounds.top+'px',width:origin.bounds.width+'px',height:origin.bounds.height+'px'});
 document.body.append(picture);
 const dx=end.left-origin.bounds.left,dy=end.top-origin.bounds.top;
 const motion=picture.animate([{transform:'none',opacity:1},{transform:'translate('+dx+'px,'+dy+'px) scale('+end.width/origin.bounds.width+','+end.height/origin.bounds.height+')',opacity:0}],{duration:lightMotion()?200:380,easing:'cubic-bezier(.2,.7,.2,1)'});
 motion.finished.finally(()=>picture.remove()).catch(()=>{});
}
export function saveEffect(item,saved,origin,undo){
 if(animated()&&saved){
  const destination=document.querySelector('nav a[href="#/list"]');
  if(destination){
   const from=origin.getBoundingClientRect(),to=destination.getBoundingClientRect();
   const spark=document.createElement('span');
   spark.className='bookmark-flight';spark.textContent='▣';spark.setAttribute('aria-hidden','true');
   Object.assign(spark.style,{left:from.left+from.width/2+'px',top:from.top+from.height/2+'px'});
   document.body.append(spark);
   spark.animate([{opacity:1,transform:'scale(1)'},{opacity:0,transform:'translate('+(to.left-from.left)+'px,'+(to.top-from.top)+'px) scale(.5)'}],{duration:lightMotion()?260:510,easing:'ease-in-out'}).finished.finally(()=>spark.remove()).catch(()=>{});
  }
 }
 document.querySelector('.save-toast')?.remove();
 clearTimeout(toastTimer);
 const toast=document.createElement('div'), message=document.createElement('span'), action=document.createElement('button');
 toast.className='save-toast';message.setAttribute('role','status');
 message.textContent=saved?'Saved to My List':'Removed from My List';
 action.type='button';action.className='glass';action.textContent='Undo';
 action.onclick=()=>{
  const current=list().filter(x=>key(x)!==key(item));
  if(!saved)current.unshift(item);
  write('list',current);undo();toast.remove();
 };
 toast.append(message,action);document.body.append(toast);
 toastTimer=setTimeout(()=>{if(!toast.contains(document.activeElement))toast.remove()},7500);
}
export function heroAtmosphere(item){
 const codes=new Set(item.genres||[]);
 return codes.has(27)?'horror':codes.has(10749)?'romance':codes.has(878)||codes.has(10765)?'science':'';
}
let focusTimer;
export function focusBackdrop(card,item){
 clearTimeout(focusTimer);
 if(!animated()||effectsLevel()!=='full')return;
 focusTimer=setTimeout(()=>{
  if(!card.isConnected||!card.contains(document.activeElement)||!document.activeElement.matches(':focus-visible'))return;
  const hero=document.querySelector('main .hero');
  const surface=hero?.getBoundingClientRect().bottom>100?hero:card.closest('.row');
  const source=img(item.backdrop,'w780');
  if(!surface||!source)return;
  let layer=surface.querySelector('.focus-backdrop');
  if(!layer){
   layer=document.createElement('div');layer.className='focus-backdrop';layer.setAttribute('aria-hidden','true');surface.append(layer);
  }
  layer.style.backgroundImage='linear-gradient(90deg,#0b0c10f5,#0b0c1033),url("'+source+'")';
  layer.classList.add('visible');
  card.addEventListener('focusout',()=>queueMicrotask(()=>{
   if(!card.contains(document.activeElement))layer.classList.remove('visible');
  }),{once:true});
 },380);
}
