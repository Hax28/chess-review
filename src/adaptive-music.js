import {dropAnchor} from './dj-music.js';
// Deterministic, original four-stem score. No external recordings or runtime downloads.
export const STEM_NAMES=['melody','bass','drums','tension'];
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const hz=n=>440*2**((n-69)/12);
export function composeStems(rate=22050,bpm=112){
 const beat=60/bpm,length=Math.round(64*beat*rate),stems=Object.fromEntries(STEM_NAMES.map(k=>[k,new Float32Array(length)]));
 let seed=417;const noise=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2147483648-1;};
 function add(layer,at,duration,fn){const a=stems[layer],start=Math.round(at*rate);for(let i=0;i<duration*rate;i++){const t=i/rate,edge=clamp(t/.012)*clamp((duration-t)/.045);a[(start+i)%length]+=fn(t)*edge;}}
 const note=(layer,at,d,n,amp)=>add(layer,at,d,t=>amp*Math.exp(-t/(d*.45))*(Math.sin(2*Math.PI*hz(n)*t)+.18*Math.sin(4*Math.PI*hz(n)*t)));
 const progression=[45,41,48,43],motif=[12,19,15,22,19,15,17,14];
 for(let bar=0;bar<16;bar++){
  const root=progression[Math.floor(bar/2)%4],at=bar*4*beat;
  for(const n of [root,root+7,root+12])add('melody',at,beat*4,t=>.033*Math.sin(Math.PI*t/(beat*4))*(Math.sin(2*Math.PI*hz(n)*t)+.35*Math.sin(2*Math.PI*hz(n)*1.003*t)));
  for(let b=0;b<4;b++){
   const t=at+b*beat;
   note('melody',t+(b%2?.025:0),beat*1.8,root+motif[(bar+b)%8],b%2?.035:.065);
   note('bass',t,beat*.9,root-12+(b===3&&bar%2?7:0),.22);
   if(b===0||b===2||bar%4===3&&b===3)add('drums',t,.3,s=>.38*Math.sin(2*Math.PI*(48*s+2.3*(1-Math.exp(-s*32))))*Math.exp(-s*15));
   if(b===1||b===3)add('drums',t,.18,s=>.12*(noise()*.7+Math.sin(2*Math.PI*180*s)*.3)*Math.exp(-s*25));
   for(let sub=0;sub<2;sub++)add('drums',t+sub*beat/2,.055,s=>.035*noise()*Math.exp(-s*70));
   for(let sub=0;sub<2;sub++)note('tension',t+sub*beat/2,beat*.38,root+24+[0,7,12,7][(b*2+sub)%4],.07);
  }
 }
 return {stems,rate,bpm,duration:length/rate};
}
const score=x=>x?.type==='mate'?Math.sign(x.value)*12:x?.type==='cp'?clamp(x.value/100,-12,12):null;
// The exact rendered schedule is authoritative (including cuts, freezes and narration).
export function adaptivePlan(schedule=[],game={moves:[]},reviews=[],evals=[],o={},total=30,narration=[]){
 const bpm=clamp(Number(o.musicBpm)||112,50,220),beat=60/bpm,offset=o.musicPreset==='upload'?Math.max(0,Number(o.beatOffset)||0)/1000:0;
 const points=[{time:0,level:.16}],accents=[],voices=[];let level=.16,lastAccent=-Infinity;
 for(const s of schedule){
  const m=game.moves[s.index]||{},r=reviews[s.index]||{},landing=(s.start+(s.timing?.landing??80))/1000;
  if(landing>=total)break;
  const before=score(evals[s.index]?.score),after=score(evals[s.index+1]?.score),swing=before===null||after===null?0:Math.abs(after-before);
  const mate=(m.san||'').includes('#')||r.kind==='Mate',brilliant=r.kind==='Brilliant',blunder=['Blunder','Miss'].includes(r.kind);
  const tactical=['sacrifice','fork','promotion','great'].includes(s.event)||r.kind==='Great';
  let target=mate?1:brilliant?.95:blunder?.82:tactical?.78:(m.san||'').includes('+')?.68:m.captured?.55:r.coach?.attack?.55:s.index<16?.22:.36;
  target=clamp(target+Math.min(.18,swing*.045));
  // Release slowly across quiet moves; no full-volume pumping on every check.
  level=s.cut?target:Math.max(target,level-.1);
  const nextBeat=offset+Math.ceil((landing-offset)/beat)*beat;
  const time=Math.min(total,Math.max(0,nextBeat));
  points.push({time,level});
  if(!s.edit?.mute&&(mate||landing-lastAccent>=Math.max(4,beat*8))&&(mate||brilliant||blunder||tactical)){
   const buildStart=Math.max(s.start/1000,landing-beat*2,0);
   accents.push({time:landing,buildStart,type:mate?'mate':blunder?'dark':'impact'});lastAccent=landing;
  }
  if(o.voice&&narration[s.index])voices.push({start:Math.max(0,landing+.28-.1),end:Math.min(total,landing+.28+narration[s.index].duration+.2)});
 }
 // Quantized points can coincide; retain the last target at that beat.
 const unique=new Map(points.map(p=>[p.time,p]));
 const hero=dropAnchor(schedule,game,reviews,total);
 return {heroTime:hero?.time??null,heroIndex:hero?.index??null,points:[...unique.values()].sort((a,b)=>a.time-b.time),accents,voices,total,bpm};
}
export function adaptiveCurves(plan,adaptive=true){
 const count=Math.max(2,Math.ceil(plan.total*40)+1),curves=Object.fromEntries([...STEM_NAMES,'duck'].map(k=>[k,new Float32Array(count)]));
 let p=0,level=plan.points[0]?.level??.2;
 for(let i=0;i<count;i++){
  const t=i/(count-1)*plan.total;
  while(p+1<plan.points.length&&plan.points[p+1].time<=t)p++;
  const target=adaptive?plan.points[p].level:.65;
  level+=(target-level)*(1-Math.exp(-plan.total/(count-1)/.4));
  let tension=0,duck=1;
  if(adaptive)for(const a of plan.accents){
   if(t>=a.buildStart&&t<a.time){tension=Math.max(tension,(t-a.buildStart)/Math.max(.01,a.time-a.buildStart));if(t>a.time-.12)duck=Math.min(duck,.32);}
   if(t>=a.time&&t<a.time+.55){if(a.type==='dark')duck=Math.min(duck,.4+.6*(t-a.time)/.55);level=Math.max(level,a.type==='dark'?.45:.85);}
  }
  for(const v of plan.voices)if(t>=v.start&&t<=v.end)duck=Math.min(duck,.28+.72*(1-Math.min(1,(t-v.start)/.1,(v.end-t)/.2)));
  curves.melody[i]=.7+.25*level;
  curves.bass[i]=clamp((level-.12)*1.25);
  curves.drums[i]=clamp((level-.25)*1.5);
  curves.tension[i]=Math.max(clamp((level-.5)*1.6),tension*.9);
  const fade=clamp(t/.15)*clamp((plan.total-t)/.65);
  curves.duck[i]=duck*fade;
 }
 return curves;
}
export function startAdaptiveMusic(audio,dest,prepared,o,when,total){
 const duration=Number.isFinite(total)?total:30,plan=o.musicPlan||adaptivePlan([],undefined,[],[],{musicBpm:prepared.bpm},duration);
 const curves=adaptiveCurves({...plan,total:duration},o.adaptiveMusic!==false),master=audio.createGain(),sources=[];
 master.gain.setValueCurveAtTime(curves.duck,when,duration);master.connect(dest);
 const loopEnd=Math.min(...Object.values(prepared.stems).map(b=>b.duration));
 for(const name of STEM_NAMES){const buffer=prepared.stems[name];if(!buffer)continue;const source=audio.createBufferSource(),gain=audio.createGain();source.buffer=buffer;source.loop=true;source.loopEnd=loopEnd;gain.gain.setValueCurveAtTime(curves[name],when,duration);source.connect(gain).connect(master);source.start(when);source.stop(when+duration);sources.push(source);}
 const controller={onended:null,stop(){for(const s of sources)try{s.stop();}catch{}}};
 if(sources.length)sources[0].onended=()=>{for(const s of sources)s.disconnect();master.disconnect();controller.onended?.();};
 return controller;
}
