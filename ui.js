import {saveEffect,heroAtmosphere,focusBackdrop} from './effects.js';
import {img,key,list,write,genreNames} from './data.js';
export function el(tag,attrs={},...children){
 const node=document.createElement(tag);
 for(const [name,value] of Object.entries(attrs)){
  if(name==='class')node.className=value;
  else if(name.startsWith('on'))node.addEventListener(name.slice(2),value);
  else if(value!=null)node.setAttribute(name,value);
 }
 node.append(...children.flat().filter(x=>x!=null));return node;
}
export const link=(text,href,style='glass')=>el('a',{href,class:style},text);
export const button=(text,action,style='glass')=>el('button',{type:'button',onclick:action,class:style},text);
export const detail=x=>'#/title/'+x.kind+'/'+x.id;
export const watch=(x,season=x.season??1,ep=x.episode??1,track=x.track??'sub')=>'#/watch/'+x.kind+'/'+x.id+'/'+season+'/'+ep+'/'+track;
export const isDrama=item=>item.kind==='tv'&&item.countries?.some(code=>code==='KR'||code==='CN');
export function playLink(text,item,href=watch(item),style='glass'){
 return link(text,href,style);
}
export function poster(item,wide=false){
 const src=img(wide?(item.backdrop||item.poster):item.poster,wide?'w780':'w342');
 const box=el('div',{class:'art'},el('span',{},item.title));
 if(src){const photo=el('img',{src,alt:'',loading:'lazy',decoding:'async'});photo.onerror=()=>photo.remove();box.append(photo)}
 return box;
}
export function saveButton(item){
 const saved=()=>list().some(x=>key(x)===key(item));
 const changed=()=>{update();window.dispatchEvent(new Event('nightglass-list'))};
 const node=button('',()=>{
  const next=list().filter(x=>key(x)!==key(item)), added=!saved();
  if(added)next.unshift(item);
  write('list',next);
  changed();
  saveEffect(item,added,node,changed);
 });
 const update=()=>{node.textContent=saved()?'✓ My List':'+ My List';node.setAttribute('aria-pressed',saved())};
 update();return node;
}
export const meta=x=>[x.kind==='tv'?'TV':x.kind==='anime'?'Anime':'Movie',x.year,x.rating?'★ '+Number(x.rating).toFixed(1):null].filter(Boolean).join(' · ');
export function card(item,resume=false,remove=null){
 const art=poster(item,resume);
 if(resume&&item.duration>0)art.append(el('progress',{value:Math.min(item.time,item.duration),max:item.duration,'aria-label':'Playback progress'}));
 const tile=el('article',{class:'card','data-kind':item.kind,'data-rating':item.rating||0},el('a',{class:'cardlink',href:resume?watch(item):detail(item)},art,el('strong',{},item.title),el('small',{},meta(item)+(item.count?' · '+item.count+' local views':''))),
  el('div',{class:'card-actions'},playLink(resume?'Resume':'Play',item),remove?button('Remove',()=>remove(item)):saveButton(item)));
 tile.addEventListener('focusin',()=>focusBackdrop(tile,item));
 return tile;
}
export const skeleton=()=>el('div',{class:'skeleton','aria-label':'Loading'});
export function state(message,retry){return el('div',{class:'state'},el('p',{},message),retry?button('Retry',retry):null)}
export function row(title,items,options={}){
 const rail=el('div',{class:'rail',tabindex:'0','aria-label':title},items.map(x=>card(x,options.resume,options.remove)));
 function scroll(direction){
  const behavior=matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth';
  if(direction>0)rail.dispatchEvent(new Event('nightglass-rail-scroll'));
  rail.scrollBy({left:direction*rail.clientWidth*.8,behavior});
 }
 rail.addEventListener('keydown',event=>{
  if(!['ArrowLeft','ArrowRight'].includes(event.key))return;
  const current=event.target.closest('.card');
  const visible=[...rail.querySelectorAll('.card:not([hidden])')];
  const index=visible.indexOf(current);
  const next=visible[index+(event.key==='ArrowRight'?1:-1)];
  const anchor=next?.querySelector('.cardlink');
  if(!anchor)return;
  event.preventDefault();
  if(event.key==='ArrowRight')rail.dispatchEvent(new Event('nightglass-rail-scroll'));
  anchor.focus();
 });
 const previous=button('‹',()=>scroll(-1)),next=button('›',()=>scroll(1));
 previous.setAttribute('aria-label','Scroll '+title+' left');
 next.setAttribute('aria-label','Scroll '+title+' right');
 return el('section',{class:'row'},el('div',{class:'row-head'},el('h2',{},title),options.label?el('small',{},options.label):null,
 el('div',{class:'arrows'},previous,next)),rail);
}
export function hero(items,atmosphere){
 const box=el('section',{class:'hero'});
 let index=0, backdrop='';
 function step(direction){index=(index+direction+items.length)%items.length;draw()}
 const previous=button('‹',()=>step(-1)), next=button('›',()=>step(1));
 previous.setAttribute('aria-label','Previous featured title');
 next.setAttribute('aria-label','Next featured title');
 const count=el('span',{'aria-live':'polite'});
 const controls=el('div',{class:'hero-controls'},previous,count,next);
 box.append(controls);
 function draw(){
  const x=items[index],src=img(x.backdrop||x.poster,'w1280');
  box.style.backgroundImage=backdrop;
  backdrop=src?'linear-gradient(90deg,#0b0c10f4 2%,#0b0c108a 46%,#0b0c100e 85%),linear-gradient(0deg,#0b0c10fa 0%,transparent 72%),url("'+src+'")':'linear-gradient(#1a2317,#0c0d0a)';
  box.dataset.atmosphere=atmosphere||heroAtmosphere(x);
  box.querySelector('.focus-backdrop')?.remove();
  const art=el('div',{class:'hero-art','aria-hidden':'true'});
  art.style.backgroundImage=backdrop;
  box.querySelector('.hero-art')?.remove();
  box.querySelector('.hero-copy')?.remove();
  controls.before(art,el('div',{class:'hero-copy'},el('p',{class:'kicker'},'Featured'),el('h1',{},x.title),el('p',{class:'meta'},[meta(x),...x.genres.map(id=>genreNames[id]).filter(Boolean).slice(0,3)].join(' · ')),el('p',{class:'synopsis'},x.overview||'Explore the title for more information.'),el('div',{class:'actions'},playLink('▶ Play',x,watch(x),'glass primary'),link('More info',detail(x)))));
  count.textContent=(index+1)+' / '+items.length;
 }draw();return box;
}
