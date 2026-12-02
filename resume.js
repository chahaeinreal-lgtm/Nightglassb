export function playbackTime(value){
 return Number.isFinite(value)&&value>=0?value:null;
}

export function resumeMismatch(expected,reported){
 return expected>0&&Math.abs(expected-reported)>3;
}

export function timestamp(seconds){
 const time=Math.max(0,Math.floor(seconds));
 const hours=Math.floor(time/3600);
 const minutes=Math.floor(time/60)%60;
 const rest=String(time%60).padStart(2,'0');
 return hours?hours+':'+String(minutes).padStart(2,'0')+':'+rest:minutes+':'+rest;
}
