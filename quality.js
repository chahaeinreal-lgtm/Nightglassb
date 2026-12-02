import {key,read,write} from './data.js';
import {button,detail,el,link,state} from './ui.js';

const issueTypes=['Broken playback','Missing poster','Incorrect episode match','Duplicate title'];
const queue=()=>read('quality-queue',[]);
export function reportIssue(item){
 const feedback=el('span',{role:'status'});
 const kind=el('select',{'aria-label':'Issue type'},issueTypes.map(value=>el('option',{value},value)));
 const report=button('Report issue',()=>{
  const label=kind.value, id=key(item)+':'+label;
  const list=queue();
  if(!list.some(x=>x.id===id&&!x.resolved))write('quality-queue',[{id,item,label,at:Date.now()},...list].slice(0,200));
  feedback.textContent='Added to Catalog Quality.';
 });
 return el('section',{class:'utility-panel'},el('h2',{},'Catalog quality'),el('div',{class:'actions'},kind,report,feedback));
}

export function quality(){
 const area=el('div',{class:'content page'},el('h1',{},'Catalog Quality')),
 content=el('div');
 area.append(content);
 function draw(){
  const issues=queue(), open=issues.filter(x=>!x.resolved);
  content.replaceChildren(el('p',{},open.length+' open reports on this device'),
   ...(open.length?open.map(entry=>el('section',{class:'utility-panel'},el('h2',{},entry.label),link(entry.item.title,detail(entry.item)),
    button('Resolve',()=>{write('quality-queue',issues.map(x=>x===entry?{...x,resolved:true}:x));draw()}))):[state('The queue is empty.')]));
 }
 draw();return area;
}

export function credits(item,notes){
 if(item.kind!=='movie')return null;
 const keyName='credits-'+key(item), defaults=notes;
 const select=el('select',{'aria-label':'Credits scene'},
  [['unknown','Unknown'],['none','No scene'],['mid','Mid-credits scene'],['post','Post-credits scene'],['both','Mid- and post-credits scenes']].map(([value,label])=>el('option',{value},label)));
 select.value=read(keyName,defaults||'unknown');
 select.onchange=()=>write(keyName,select.value);
 return el('section',{class:'utility-panel'},el('h2',{},'End-credits scenes'),
  el('label',{class:'select'},'Scene indicator',select),el('p',{},'You can save a spoiler-free label for this title.'));
}
