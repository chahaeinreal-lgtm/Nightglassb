import {api,key,list,read,write,genreNames} from './data.js';
import {button,card,detail,el,link,state} from './ui.js';

const mediaTypes=[['all','All titles'],['movie','Movies'],['tv','TV Shows'],['anime','Anime']];
const sorts=[['recent','Recently saved'],['title','Title A–Z'],['rating','Highest rated']];

function select(label,options,value,change){
 const control=el('select',{onchange:event=>change(event.target.value)},
  options.map(([id,name])=>el('option',{value:id},name)));
 control.value=options.some(([id])=>id===value)?value:options[0][0];
 return el('label',{class:'select'},label,control);
}

export function watchlist(){
 let filter=read('list-kind','all'),sort=read('list-sort','recent'),visible=[];
 const grid=el('div',{class:'grid'}), count=el('p',{class:'meta',role:'status'});
 const type=select('Type',mediaTypes,filter,value=>{filter=value;write('list-kind',value);draw()});
 const order=select('Sort by',sorts,sort,value=>{sort=value;write('list-sort',value);draw()});
 const max=el('input',{type:'number',min:1,max:600,placeholder:'Any','aria-label':'Maximum minutes'});
 const genre=el('input',{placeholder:'Any','aria-label':'Genre'});
 const language=el('input',{placeholder:'Any','aria-label':'Original language code'});
 const outcome=el('span',{role:'status'});
 const metadata=new Map();
 async function lookup(item){
  const id=key(item);
  if(!metadata.has(id)){
   const result=await api(item.kind==='anime'?'anime/anime/'+item.id+'/full':'tmdb/'+item.kind+'/'+item.id);
   metadata.set(id,item.kind==='anime'?{
    runtime:Number.parseInt(result.data.duration,10)||0,language:'ja',genres:result.data.genres.map(g=>g.name)
   }:{
    runtime:result.runtime||result.last_episode_to_air?.runtime||result.episode_run_time?.[0],
    language:result.original_language,genres:result.genres?.map(g=>g.name)||[]
   });
  }
  return metadata.get(id);
 }
 let choosing=false;
 const surprise=button('Surprise me',async()=>{
  if(!visible.length||choosing)return;
  const limit=Number(max.value), wanted=genre.value.trim().toLowerCase(), lang=language.value.trim().toLowerCase();
  if(limit<0||limit>600){outcome.textContent='Enter a time between 1 and 600 minutes.';return}
  const candidates=[...visible];
  for(let i=candidates.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[candidates[i],candidates[j]]=[candidates[j],candidates[i]]}
  if(!limit&&!wanted&&!lang){location.hash=detail(candidates[0]);return}
  choosing=true;surprise.disabled=true;outcome.textContent='Checking your saved titles…';
  let missed=0;
  try{
   for(let i=0;i<candidates.length;i+=5){
    const batch=candidates.slice(i,i+5);
    const checks=await Promise.allSettled(batch.map(async item=>{
     const ownGenres=item.genreLabels||item.genres?.map(id=>item.kind==='anime'?null:genreNames[id]).filter(Boolean)||[];
     const existing={runtime:item.runtime,genres:ownGenres,language:item.language};
     const data=(limit&&!existing.runtime||wanted&&!existing.genres.length||lang&&!existing.language)?await lookup(item):existing;
     return (!limit||(data.runtime>0&&data.runtime<=limit))&&(!wanted||data.genres.some(value=>value.toLowerCase().includes(wanted)))&&(!lang||data.language===lang);
    }));
    if(!surprise.isConnected)return;
    missed+=checks.filter(x=>x.status==='rejected').length;
    const match=checks.findIndex(x=>x.status==='fulfilled'&&x.value);
    if(match>=0){location.hash=detail(batch[match]);return}
   }
   outcome.textContent=missed?'No match found. Some saved titles could not be checked.':'No saved titles match your shuffle filters.';
  }finally{choosing=false;surprise.disabled=!visible.length}
 });
 function draw(){
  const saved=list();
  visible=saved.filter(item=>filter==='all'||item.kind===filter);
  if(sort==='title')visible.sort((a,b)=>a.title.localeCompare(b.title));
  if(sort==='rating')visible.sort((a,b)=>(Number(b.rating)||0)-(Number(a.rating)||0));
  count.textContent=visible.length===1?'1 saved title':visible.length+' saved titles';
  surprise.disabled=choosing||!visible.length;
  grid.replaceChildren(...visible.map((item,index)=>card(item,false,()=>{
   write('list',list().filter(savedItem=>key(savedItem)!==key(item)));
   draw();
   const neighbor=grid.children[Math.min(index,visible.length-1)];
   (neighbor?.querySelector('button')||type.querySelector('select')).focus();
  })));
  if(!visible.length)grid.append(state(saved.length?'No saved titles match this filter.':'Save titles using + My List.'));
 }
 filter=type.querySelector('select').value;
 sort=order.querySelector('select').value;
 draw();
 return el('div',{class:'content page'},el('h1',{},'My List'),el('div',{class:'actions list-tools'},type,order,link('Poster Wall','#/wall'),link('Pick from My Watchlist','#/savedpicks')),count,
  el('fieldset',{class:'settings-group shuffle-filters'},el('legend',{},'Watchlist shuffle'),
   el('div',{class:'actions'},el('label',{class:'select'},'Max minutes',max),el('label',{class:'select'},'Genre',genre),el('label',{class:'select'},'Language code',language),surprise),outcome),grid);
}
