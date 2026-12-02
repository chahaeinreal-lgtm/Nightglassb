import {el} from './ui.js';
import {animated,effectsLevel} from './effects.js';

export function searchFilters(rows,signal){
 const type=el('select',{'aria-label':'Media type'},[['all','All media'],['movie','Movies'],['tv','TV Shows'],['anime','Anime']].map(([id,label])=>el('option',{value:id},label)));
 const order=el('select',{'aria-label':'Sort results'},[['match','Best match'],['rating','Highest rated']].map(([id,label])=>el('option',{value:id},label)));
 const rails=rows.map(row=>row.querySelector('.rail')), ranks=new WeakMap();
 let serial=0;
 function arrange(animate=false){
  for(const rail of rails){
   const cards=[...rail.children].filter(x=>x.classList.contains('card'));
   const active=document.activeElement, focused=rail.contains(active)?active:null;
   const left=rail.scrollLeft;
   const old=animate?new Map(cards.filter(x=>!x.hidden).map(x=>[x,x.getBoundingClientRect()])):null;
   cards.forEach(x=>{if(!ranks.has(x))ranks.set(x,serial++)});
   const sorted=[...cards].sort((a,b)=>order.value==='rating'?(Number(b.dataset.rating)-Number(a.dataset.rating)||ranks.get(a)-ranks.get(b)):ranks.get(a)-ranks.get(b));
   const marker=rail.querySelector('.page-edge');
   if(sorted.some((card,index)=>card!==cards[index]))for(const card of sorted)rail.insertBefore(card,marker);
   for(const card of sorted)card.hidden=type.value!=='all'&&card.dataset.kind!==type.value;
   const visible=sorted.filter(x=>!x.hidden);
   rail.closest('.row').hidden=type.value==='anime'&&!rail.closest('.row').dataset.anime||['movie','tv'].includes(type.value)&&rail.closest('.row').dataset.anime==='true';
   if(rail.scrollLeft!==left)rail.scrollLeft=left;
   if(focused&&focused.closest('.card')&&!focused.closest('.card').hidden){
    focused.focus({preventScroll:true});
    if(animate)focused.scrollIntoView({block:'nearest',inline:'nearest'});
   }
   if(animate&&old){
    for(const card of visible){
     const was=old.get(card), now=card.getBoundingClientRect();
     if(was&&Math.abs(was.left-now.left)>1)card.animate([{translate:(was.left-now.left)+'px 0'},{translate:'0 0'}],{duration:220,easing:'ease-out'});
    }
   }
  }
 }
 const observer=new MutationObserver(records=>{
  if(records.some(record=>Array.from(record.addedNodes).some(x=>x.nodeType===1&&!ranks.has(x)&&x.classList.contains('card'))))arrange();
 });
 rails.forEach(rail=>observer.observe(rail,{childList:true}));
 signal.addEventListener('abort',()=>observer.disconnect(),{once:true});
 const change=()=>arrange(animated()&&effectsLevel()==='full');
 type.onchange=change;order.onchange=change;
 return el('div',{class:'actions list-tools'},el('label',{class:'select'},'Show',type),el('label',{class:'select'},'Sort by',order));
}
