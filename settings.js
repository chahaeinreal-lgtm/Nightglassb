import {read,write} from './data.js';
import {el,button,link} from './ui.js';
import {manageHomeRows} from './homerows.js';
import {privacyButton} from './activity.js';
import {applyEffects} from './effects.js';

export function seasonLayer(count) {
  const layer=el('div',{class:'season-effects','aria-hidden':'true'});
  for(let i=0;i<count;i++){
    const dot=el('i');
    dot.style.setProperty('--x',(i*37%101)+'%');
    dot.style.setProperty('--size',(2+i%4)+'px');
    dot.style.setProperty('--duration',(9+i%7)+'s');
    dot.style.setProperty('--delay',(-i*1.7)+'s');
    dot.style.setProperty('--drift',(i%2?-1:1)*(21+i%8*7)+'px');
    layer.append(dot);
  }
  return layer;
}

export function settings() {
  const themes=[['standard','Standard'],['winter','Winter'],['summer','Summer']];
  const options=el('div',{class:'actions'});
  for(const [value,label] of themes){
    const option=button(label,()=>{
      write('season',value);
      for(const control of options.children)control.setAttribute('aria-pressed',control===option);
    });
    option.setAttribute('aria-pressed',read('season','standard')===value);
    options.append(option);
  }
  const effects=el('select',{'aria-label':'Visual effects',onchange:e=>{write('effects-level',e.target.value);applyEffects()}},
   [['full','Full effects'],['light','Lighter motion'],['off','Off']].map(([id,name])=>el('option',{value:id},name)));
  effects.value=read('effects-level','full');
  const toggle=button('',()=>{
    const enabled=!read('romance',false);
    write('romance',enabled);
    toggle.textContent=enabled?'Romance mode on':'Romance mode off';
    toggle.setAttribute('aria-pressed',enabled);
    if(enabled)location.hash='#/';
  });
  const enabled=read('romance',false);
  toggle.textContent=enabled?'Romance mode on':'Romance mode off';
  toggle.setAttribute('aria-pressed',enabled);
  return el('div',{class:'content page'},el('h1',{},'Settings'),
    el('fieldset',{class:'settings-group'},el('legend',{},'Seasonal effects'),
      el('p',{},'Choose the atmosphere for your homepage and featured banners.'),options),
    el('fieldset',{class:'settings-group'},el('legend',{},'Motion'),el('label',{class:'select'},'Visual effects',effects)),
    el('fieldset',{class:'settings-group'},el('legend',{},'Homepage'),
      el('p',{},'Romance mode switches Home to Korean and Chinese dramas.'),
      el('div',{class:'actions'},toggle,link('Browse dramas','#/romance'))),
    manageHomeRows(),el('fieldset',{class:'settings-group'},el('legend',{},'Playback and discovery'),
     el('div',{class:'actions'},privacyButton(),link('Pick by Free Time','#/time'),link('Find Something Together','#/together'),link('Catalog Quality','#/quality'))));
}
