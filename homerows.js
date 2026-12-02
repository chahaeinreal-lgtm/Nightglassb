import {read,write} from './data.js';
import {el,button} from './ui.js';

const preference=()=>read('home-rows',{pin:[],hide:[]});
const available=name=>!name.startsWith('Most Watched ');

export function arrangeHome(container){
 const config=preference(), children=[...container.children];
 const rows=children.map(node=>[node.querySelector('h2,h3')?.textContent,node]);
 write('home-row-names',[...new Set([...read('home-row-names',[]),...rows.map(([name])=>name).filter(Boolean)])].filter(available));
 for(const [name,node] of rows)if(config.hide.includes(name))node.remove();
 const pinned=new Map(rows);
 for(const name of [...config.pin].reverse()){
  if(!config.hide.includes(name)&&pinned.has(name))container.prepend(pinned.get(name));
 }
}
export function manageHomeRows(){
 const section=el('fieldset',{class:'settings-group'},el('legend',{},'Home rows')), items=el('div');
 section.append(items);draw();
 function draw(){
  const config=preference();
  const names=[...new Set([...config.pin,...read('home-row-names',['Trending Now','Popular Movies','Popular TV Shows','Popular Anime','New Releases','Top Rated'])])].filter(available);
  items.replaceChildren(...names.map(name=>{
   const i=config.pin.indexOf(name), hidden=config.hide.includes(name);
   function update(fn){const next=preference();fn(next);write('home-rows',next);draw()}
   const pin=button(i<0?'Pin':'Unpin',()=>update(next=>{next.pin=i<0?[...next.pin,name]:next.pin.filter(x=>x!==name)}));
   const visibility=button(hidden?'Show':'Hide',()=>update(next=>{next.hide=hidden?next.hide.filter(x=>x!==name):[...next.hide,name]}));
   const shift=direction=>update(next=>{[next.pin[i],next.pin[i+direction]]=[next.pin[i+direction],next.pin[i]]});
   return el('div',{class:'row-setting'},el('strong',{},name),el('div',{class:'actions'},pin,visibility,
    i>0?button('Move up',()=>shift(-1)):null,i>=0&&i<config.pin.length-1?button('Move down',()=>shift(1)):null));
  }));
 }
 return section;
}
