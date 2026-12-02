import {read,write,history,key} from './data.js';
import {el,button} from './ui.js';

export function privateSession(){try{return sessionStorage.getItem('nightglass-private')==='yes'}catch{return false}}
export function privacyButton(){
 const control=button('',()=>{
  try{sessionStorage.setItem('nightglass-private',privateSession()?'no':'yes')}catch{}
  sync();
 });
 function sync(){
  const active=privateSession();
  control.textContent=active?'Private viewing on':'Private viewing off';
  control.setAttribute('aria-pressed',active);
 }
 sync();return control;
}
export function logViewing(item,season,episode,seconds,ended){
 const now=new Date(), month=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
 const months=read('watch-months',{}), bucket=months[month]||{seconds:0,genres:{}};
 if(seconds>0){
  bucket.seconds+=seconds;
  for(const genre of item.genreLabels||[]){
   bucket.genres[genre]=(bucket.genres[genre]||0)+seconds;
  }
  months[month]=bucket;
  write('watch-months',months);
 }
 if(ended){
  const entries=read('completed-episodes',{}), id=key(item);
  const records=entries[id]||{};
  records[season+'-'+episode]={season,episode,at:Date.now()};
  entries[id]=records;
  write('completed-episodes',entries);
 }
}
export function completed(item){
 const tracked=Object.values(read('completed-episodes',{})[key(item)]||{});
 const legacy=history().find(x=>key(x)===key(item)&&x.ended);
 return tracked.length?tracked:legacy?[legacy]:[];
}
export function stats(){
 const months=Object.entries(read('watch-months',{})).sort(([a],[b])=>b.localeCompare(a));
 const genres={};let total=0;
 for(const [,month] of months){
  total+=month.seconds;
  for(const [genre,seconds] of Object.entries(month.genres))genres[genre]=(genres[genre]||0)+seconds;
 }
 const rows=read('completed-series',[]);
 return el('section',{class:'utility-panel'},el('h2',{},'Watching stats'),
  el('p',{},(total/3600).toFixed(1)+' hours watched · '+rows.length+' completed series'),
  months.length?el('div',{},el('h3',{},'By month'),el('ul',{},months.map(([month,data])=>el('li',{},month+' · '+(data.seconds/3600).toFixed(1)+' h')))):null,
  Object.keys(genres).length?el('p',{},'Top genres · '+Object.entries(genres).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([name])=>name).join(', ')):null);
}
export function markSeries(item,raw,season,episode){
 const entries=completed(item);
 if(item.kind==='movie'||!['Ended','Canceled','Finished Airing'].includes(raw.status))return;
 const expected=item.kind==='tv'?raw.number_of_episodes:raw.episodes;
 const count=entries.filter(x=>x.season>0).length;
 if(expected&&count>=expected){
  const rows=read('completed-series',[]);
  if(!rows.includes(key(item)))write('completed-series',[...rows,key(item)]);
 }
}
