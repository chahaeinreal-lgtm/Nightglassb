import {button,detail,el} from './ui.js';

export function shareTitle(item){
 const notice=el('span',{class:'meta',role:'status'});
 const share=button('Share title',async()=>{
  const url=new URL(detail(item),location.href).href;
  if(navigator.share){
   try{await navigator.share({title:item.title,url});return}
   catch(error){if(error.name==='AbortError')return}
  }
  try{
   await navigator.clipboard.writeText(url);
   notice.textContent='Link copied.';
  }catch{
   const field=el('input',{type:'text',value:url,readonly:'','aria-label':'Title link'});
   notice.replaceChildren(field);
   field.focus();
   field.select();
  }
 });
 return [share,notice];
}
