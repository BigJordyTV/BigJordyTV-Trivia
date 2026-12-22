// Original sound effects. No recordings, music, downloads, or external audio services.
export const CUES = Object.freeze({
 applause: 'Correct answer: applause',
 fart: 'Incorrect answer: fart',
 question: 'New question: click',
 start: 'Match begins: bell',
 join: 'Player joins: knock',
 warning: 'Time almost up: ticking',
 timeout: 'Time expired: buzzer',
 round: 'Round won: bell',
 match: 'Match won: crowd and gong',
 champion: 'Championship won: cheering',
 end: 'Match complete: gong'
});
const RATE=24000;
const TAU=2*Math.PI;
const sample=(seconds)=>new Float32Array(Math.ceil(seconds*RATE));
const mix=(a,b,offset=0,volume=1)=>{
 const start=Math.round(offset*RATE);
 for(let i=0;i<b.length&&i+start<a.length;i++)if(i+start>=0)a[i+start]+=b[i]*volume;
};
function rng(seed){
 let x=seed>>>0;
 return ()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296};
}
// A handclap has a bright transient, a second slap, and a short room tail.
function clap(random){
 const a=sample(.13),brightness=.2+random()*.5;
 let low=0;
 for(let i=0;i<a.length;i++){
  const t=i/RATE,white=2*random()-1;
  low+=brightness*(white-low);
  const pop=Math.exp(-t*85)+.55*Math.exp(-Math.abs(t-.009)*150)+.23*Math.exp(-Math.abs(t-.022)*90);
  a[i]=(white-low*.65)*pop*Math.min(1,t*1000);
 }
 return a;
}
function applause(seconds=1.55,people=15,seed=45){
 const random=rng(seed),a=sample(seconds);
 for(let person=0;person<people;person++){
  const pace=.18+random()*.22;
  let time=random()*.22;
  const volume=.27+random()*.32;
  while(time<seconds-.07){
   const envelope=Math.min(1,(time+.12)/.32,Math.max(.05,(seconds-time)/.38));
   const hit=clap(random);
   mix(a,hit,time,volume*envelope);
   mix(a,hit,time+.035,.16*volume*envelope);
   mix(a,hit,time+.083,.08*volume*envelope);
   time+=pace+(random()-.5)*.09;
  }
 }
 return a;
}
// Irregular low-frequency lip buzz, air turbulence, and resonant rasp make a comic fart,
// rather than a conventional wrong-answer beep.
function fart(){
 const random=rng(173),a=sample(.86);
 let phase=0,low=0,air=0;
 for(let i=0;i<a.length;i++){
  const t=i/RATE,progress=t/.86,white=2*random()-1;
  low+=.065*(white-low);air+=.34*(white-air);
  const frequency=94-38*progress+10*Math.sin(TAU*7*t)+5*Math.sin(TAU*19*t)+6*low;
  phase+=TAU*frequency/RATE;
  const buzz=Math.sin(phase)+.55*Math.sin(phase*2)+.28*Math.sin(phase*3)+.17*Math.sin(phase*5);
  const flutter=.58+.42*Math.sin(TAU*(11*t+1.4*t*t))**2;
  const pressure=Math.min(1,t/.025)*Math.pow(Math.max(0,1-progress),.62)*flutter;
  const rough=.18*Math.sin(phase*1.04)+.4*air*(.7+.3*Math.sin(phase));
  a[i]=Math.tanh((buzz*.8+rough)*1.4)*pressure;
 }
 return a;
}
function knock(pitch=155,seconds=.17,seed=8){
 const random=rng(seed),a=sample(seconds);
 for(let i=0;i<a.length;i++){
  const t=i/RATE;
  a[i]=Math.min(1,t*1800)*(.64*Math.sin(TAU*pitch*t)*Math.exp(-t*31)+.2*Math.sin(TAU*pitch*2.4*t)*Math.exp(-t*65)+.18*(random()*2-1)*Math.exp(-t*170));
 }
 return a;
}
function bell(seconds=.9,base=520,seed=91){
 const a=sample(seconds),random=rng(seed),partials=[1,2.41,3.01,4.17,5.39];
 for(let i=0;i<a.length;i++){
  const t=i/RATE;let value=0;
  partials.forEach((p,k)=>{value+=Math.sin(TAU*base*p*t)*Math.exp(-t*(4+k*3))/(1+k*1.2)});
  a[i]=Math.min(1,t*1800)*(value*.53+.15*(random()*2-1)*Math.exp(-t*170));
 }
 return a;
}
function buzzer(){
 const a=sample(.6),random=rng(22);
 for(let i=0;i<a.length;i++){
  const t=i/RATE,env=Math.min(1,t*130,(.6-t)*30);
  a[i]=env*(.58*Math.sin(TAU*115*t)+.2*Math.sin(TAU*230*t)+.16*Math.sin(TAU*345*t)+.07*(2*random()-1));
 }
 return a;
}
function cheering(seconds=2.3,seed=88){
 const random=rng(seed),a=applause(seconds,24,seed);
 // Distant crowd roar plus irregular rising whistles, not a melody.
 let low=0,middle=0;
 for(let i=0;i<a.length;i++){
  const t=i/RATE,white=2*random()-1;
  low+=.045*(white-low);middle+=.19*(white-middle);
  const env=Math.min(1,t/.22,(seconds-t)/.44);
  a[i]+=(middle-low)*env*.65*(.8+.2*Math.sin(TAU*2.5*t));
 }
 for(let n=0;n<4;n++){
  const length=.26+random()*.28,start=.25+random()*(seconds-.85),tone=1350+random()*1250,whistle=sample(length);
  let phase=0;
  for(let i=0;i<whistle.length;i++){
   const t=i/RATE;phase+=TAU*(tone+220*Math.sin(Math.PI*t/length)+22*Math.sin(TAU*8*t))/RATE;
   whistle[i]=.10*Math.sin(phase)*Math.min(1,t/.04,(length-t)/.09);
  }
  mix(a,whistle,start);
 }
 return a;
}
function sequence(seconds,...parts){
 const a=sample(seconds);
 for(const [sound,offset,volume] of parts)mix(a,sound,offset,volume);
 return a;
}
export function synthesizeCue(name){
 let a;
 switch(name){
  case 'applause':a=applause();break;
  case 'fart':a=fart();break;
  case 'question':a=knock(540,.11);break;
  case 'start':a=bell(.75,620);break;
  case 'join':a=sequence(.33,[knock(150,.15),0,.85],[knock(205,.15,9),.15,1]);break;
  case 'warning':a=sequence(.42,[knock(870,.07),0,1],[knock(870,.07),.16,1],[knock(870,.07),.32,1]);break;
  case 'timeout':a=buzzer();break;
  case 'round':a=bell(.72,710);break;
  case 'match':a=sequence(1.85,[applause(1.75,23,72),0,.85],[bell(1.3,320),.12,.85]);break;
  case 'champion':a=sequence(2.5,[cheering(2.5),0,1],[bell(1.2,340),.16,.9]);break;
  case 'end':a=bell(1.15,260);break;
  default:throw new Error('Unknown sound effect: '+name);
 }
 let peak=0;
 for(let i=0;i<a.length;i++){
  // Fade both edges to prevent digital clicks, except the intended percussive transients.
  a[i]*=Math.min(1,i/32,(a.length-1-i)/160);
  peak=Math.max(peak,Math.abs(a[i]));
 }
 if(peak>0)for(let i=0;i<a.length;i++)a[i]*=.82/peak;
 return {samples:a,sampleRate:RATE};
}
// Sound selection is derived from the same authoritative game transition as the
// visual/screen-reader feedback. Repeated polls cannot replay a result.
function resultCues(o){
 if(!o)return [];
 const effects=[o.timeout?'timeout':o.correct?'applause':'fart'];
 if(o.champion)effects.push('champion');
 else if(o.matchComplete||o.matchWin)effects.push(o.winnerName||o.matchWin?'match':'end');
 else if(o.roundWin)effects.push('round');
 return effects;
}
export function roomCues(old,room){
 if(!room)return [];
 if(!old||old.code!==room.code)return room.phase==='asking'?['start']:['join'];
 const changed=old.phase!==room.phase||old.question?.id!==room.question?.id||old.match!==room.match;
 if(!changed)return room.players.length>old.players.length?['join']:[];
 if(room.phase==='asking'){
  const freshMatch=old.phase==='lobby'||old.match!==room.match;
  // If a review and Next happened between two polls, play the missed result first.
  const missed=!freshMatch&&room.lastResult?.questionId&&room.lastResult.questionId!==old.lastResult?.questionId&&
    !(old.outcome&&old.question?.id===room.lastResult.questionId);
  return [...(missed?resultCues(room.lastResult.outcome):[]),freshMatch?'start':'question'];
 }
 return resultCues(room.outcome);
}
export class SoundPlayer{
 constructor(Context){this.Context=Context;this.context=null;this.master=null;this.sources=new Set();this.cache=new Map();this.enabled=true;this.volume=.45;this.serial=0}
 configure(enabled,volume){
  this.enabled=!!enabled;this.volume=Math.max(0,Math.min(1,Number(volume)/100||0));
  if(this.master)this.master.gain.value=this.enabled?this.volume*.65:0;
  if(!this.enabled||!this.volume)this.stop();
 }
 async unlock(){
  if(!this.enabled||!this.volume||!this.Context)return false;
  try{
   if(!this.context||this.context.state==='closed'){
    this.context=new this.Context();this.master=this.context.createGain();this.master.gain.value=this.volume*.65;this.master.connect(this.context.destination);this.cache.clear();
   }
   if(this.context.state!=='running')await this.context.resume();
   return this.context.state==='running';
  }catch{return false}
 }
 stop(){
  this.serial++;
  for(const source of this.sources){try{source.stop()}catch{}try{source.disconnect()}catch{}}
  this.sources.clear();
 }
 async play(names){
  if(!Array.isArray(names))names=[names];
  if(!names.length||!this.enabled||!this.volume)return false;
  this.stop();const serial=this.serial;
  if(!await this.unlock()||serial!==this.serial||!this.enabled||!this.volume)return false;
  let start=this.context.currentTime+.018;
  try{
   for(const name of names){
    let buffer=this.cache.get(name);
    if(!buffer){
     const {samples,sampleRate}=synthesizeCue(name);
     buffer=this.context.createBuffer(1,samples.length,sampleRate);
     buffer.getChannelData(0).set(samples);this.cache.set(name,buffer);
    }
    const source=this.context.createBufferSource();source.buffer=buffer;source.connect(this.master);
    this.sources.add(source);
    source.onended=()=>{this.sources.delete(source);source.disconnect()};
    source.start(start);start+=buffer.duration+.08;
   }
   return true;
  }catch{this.stop();return false}
 }
}
