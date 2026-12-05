// Independent, original Canvas 2D cinematic template. No external footage or music.
import {Chess} from 'chess.js';
import {evalText} from './review.js';
import {VIDEO_LAYOUT,videoPlayers,evaluationDisplay,safeCameraScale} from './video-layout.js';
import {mergeClips} from './highlights.js';
import {alignLanding,adaptiveLanding} from './music.js';
import {threatArrows} from './threats.js';
import {normalizeCreator,moveEdit} from './creator.js';
import {animationVariant} from './impact.js';
import {IMPACT_PRESETS,attackDetails,impactEvent,impactTiming,impactDuration,impactHeadline,smoothImpactTiming,motionProgress,learningTiming,actionMotion} from './impact.js';
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
const mix=(a,b,t)=>a+(b-a)*t;
const colors={Brilliant:'#37ffed',Great:'#70baff',Best:'#a8ee83',Excellent:'#b7e6a0',Good:'#a9c58e',Book:'#d4caad',Inaccuracy:'#f3cf64',Mistake:'#ff9c55',Blunder:'#ff535f',Miss:'#ef8eb5'};
export const CINEMATIC_DEFAULTS={orientation:'white',framing:'full',speed:'balanced',pieceSpeed:'slow',learningHold:350,actionEffects:true,intensity:'medium',preset:'viral',variation:true,threatArrows:true,scope:'highlights',fps:30,resolution:1080,smoothMotion:true,syncMode:'adaptive',captions:true,title:'',watermark:''};
export function cinematicKind(move,review){return move?.san?.includes('#')?'Mate':review?.kind||'Good';}
export function cinematicTitle(timeline){return timeline.opts.title?.trim()||(timeline.peak.kind==='Brilliant'?'BRILLIANT TACTIC':timeline.peak.kind==='Mate'?'CHECKMATE FINISH':timeline.peak.kind==='Great'?'TACTICAL MOMENT':'GAME HIGHLIGHTS');}
const isSpecial=k=>['Brilliant','Great','Blunder','Miss','Mate'].includes(k);
const priority=k=>({Brilliant:10,Mate:9,Great:7,Blunder:5,Miss:6,Mistake:3,Inaccuracy:1}[k]||0);
export function cinematicTimeline(game,reviews,options={},narration=[]){
 const opts={...CINEMATIC_DEFAULTS,...options},creator=normalizeCreator(opts.creator),n=game.moves.length;if(!n)throw Error('Play at least one move before exporting.');
 let from=0,to=n-1;
 if(opts.scope==='highlights'&&n>16){let peak=n-1,score=-1;for(let i=0;i<n;i++){const q=priority(cinematicKind(game.moves[i],reviews[i]));if(q>=score){score=q;peak=i;}}from=Math.max(0,peak-9);to=Math.min(n-1,Math.max(peak+5,from+15));from=Math.max(0,to-15);}
 const clips=opts.scope==='smart'?mergeClips(opts.clips,n):[{from,to}];if(!clips.length)throw Error('Select at least one highlight clip or add a manual clip.');from=clips[0].from;to=clips.at(-1).to;
 const speed=({fast:.73,balanced:1,dramatic:1.35})[opts.speed]||1;
 const entries=[];let start=creator.introMs;const impact=opts.preset!=='classic',sacrifices=new Set(opts.sacrificeIndices||[]);
 for(const [clipIndex,clip] of clips.entries()){if(clipIndex)start+=creator.cutMs;for(let i=clip.from;i<=clip.to;i++){const move=game.moves[i],kind=cinematicKind(move,reviews[i]),details=impact?attackDetails(move):null,previous=entries.at(-1),event=impact?impactEvent(move,kind,details,previous?.index===i-1?previous:null,sacrifices.has(i)&&!['Blunder','Miss','Mistake','Inaccuracy'].includes(kind)):null;const edit=moveEdit(opts,move);let duration=Math.max(edit.durationMs??Math.round((impact?impactDuration(event,kind,opts.preset):({Brilliant:2450,Great:1750,Mate:2500,Blunder:1550,Miss:1850,Mistake:1000,Inaccuracy:950,Book:620}[kind]||780))*speed),narration[i]?narration[i].duration*1000+1000:0);let timing=impact?(opts.smoothMotion?smoothImpactTiming(event,duration):impactTiming(event,duration,opts.preset)):null;if(impact){const learn=learningTiming(event,duration,opts.pieceSpeed,opts.learningHold,edit.durationMs!==null);duration=learn.duration;timing=learn.timing;}let beatSynced=false;if(impact&&opts.beatGrid){const aligned=opts.syncMode==='strict'?alignLanding(start,timing,duration,opts.beatGrid,event):adaptiveLanding(start,timing,duration,opts.beatGrid,event);timing=aligned.timing;duration=aligned.duration;beatSynced=opts.syncMode==='strict'||aligned.synced;}const chosen=edit.effect!=='auto'?edit.effect:creator.effect,variant=chosen!=='auto'?chosen:impact?animationVariant(move,event,i,opts.variation):'classic',threats=opts.threatArrows?threatArrows(move.after,{perspective:move.color,previousFen:move.before,brilliantSide:kind==='Brilliant'?move.color:null,limit:3}):[];entries.push({index:i,kind,start,duration,cut:clipIndex>0&&i===clip.from,clipIndex,event,details,timing,color:move.color,to:move.to,variant,threats,beatSynced,edit,baseDuration:duration});entries.at(-1).duration+=edit.freezeMs;start+=duration+edit.freezeMs;}}
 const strength=e=>Math.max(priority(e.kind),({sacrifice:10,mate:9,fork:7,great:7,promotion:6,capture:3,check:4,attack:2,acceptance:5}[e.event]||0));const peak=entries.reduce((a,b)=>strength(b)>=strength(a)?b:a,entries[0]);
 return {entries,intro:creator.introMs,end:start,total:start+creator.outroMs,from,to,peak,opts,clips,creator};
}
const sq=(square,flip)=>{const f=square.charCodeAt(0)-97,r=+square[1]-1;return [flip?7-f:f,flip?r:7-r];};
const all=c=>c.board().flat().filter(Boolean);
function write(ctx,str,x,y,size,color='#f5f7f7',weight=700,align='center',max=960){ctx.save();ctx.font=weight+' '+size+'px system-ui,sans-serif';ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillStyle=color;ctx.fillText(String(str),x,y,max);ctx.restore();}
function lines(ctx,str,width,size,maxLines=2){ctx.font='600 '+size+'px system-ui';const out=[];let line='';for(const word of String(str).split(/\s+/)){const t=line?line+' '+word:word;if(line&&ctx.measureText(t).width>width){out.push(line);line=word;}else line=t;}if(line)out.push(line);if(out.length>maxLines){out.length=maxLines;out[maxLines-1]=out[maxLines-1].replace(/[.,;:]$/,'')+'…';}return out;}
function glow(ctx,x,y,r,c,a){ctx.save();ctx.globalAlpha=clamp(a);const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,c);g.addColorStop(1,'transparent');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);ctx.restore();}
function piece(ctx,img,x,y,s,alpha=1,rot=0,scale=1,halo=null){if(!img)return;ctx.save();ctx.globalAlpha=clamp(alpha);ctx.translate(x,y);ctx.rotate(rot);ctx.scale(scale,scale);if(halo){ctx.shadowColor=halo;ctx.shadowBlur=26;}ctx.drawImage(img,-s/2,-s/2,s,s);ctx.restore();}
function arrow(ctx,from,to,s,flip,color){const [a,b]=sq(from,flip),[c,d]=sq(to,flip);const x=(a+.5)*s,y=(b+.5)*s,X=(c+.5)*s,Y=(d+.5)*s,t=Math.atan2(Y-y,X-x);ctx.save();ctx.strokeStyle=color;ctx.fillStyle=color;ctx.globalAlpha=.8;ctx.lineWidth=s*.095;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X-s*.24*Math.cos(t),Y-s*.24*Math.sin(t));ctx.stroke();ctx.beginPath();ctx.moveTo(X,Y);ctx.lineTo(X-s*.32*Math.cos(t-.5),Y-s*.32*Math.sin(t-.5));ctx.lineTo(X-s*.32*Math.cos(t+.5),Y-s*.32*Math.sin(t+.5));ctx.fill();ctx.restore();}
function captionFor(m,r,k){if(k==='Mate')return 'CHECKMATE';if(k==='Brilliant')return r?.coach?.text?.split(/(?<=[.!?])\s+/)[0]||'A brilliant tactical idea';if(k==='Great')return 'A critical move';if(k==='Miss')return 'A winning opportunity missed';if(k==='Blunder')return 'A costly mistake';if(m.captured)return 'Capture';if(m.san.includes('+'))return 'Check';return '';}
export function createCinematicRenderer({ctx,game,reviews,evals,imgs,badges,flip,timeline,pieceCredit}){
 const W=1080,H=1920,L=VIDEO_LAYOUT,B=L.boardSize,S=B/8,midY=L.boardCenterY,midX=L.boardCenterX,style=timeline.creator||normalizeCreator(timeline.opts.creator),players=videoPlayers(game,flip);
 const cache=new Map(),pieceCache=new Map();const state=i=>{if(!cache.has(i))cache.set(i,new Chess(game.positions[i]));return cache.get(i);};const boardPieces=i=>{if(!pieceCache.has(i))pieceCache.set(i,all(state(i)));return pieceCache.get(i);};
 // Rasterize static board once, at the output scale; reuse it for every frame.
 const lowLoad=timeline.opts.resolution===720||timeline.opts.fps===60;const makeLayer=(w,h)=>{if(typeof document==='undefined')return null;const el=document.createElement('canvas');el.width=w;el.height=h;return el;};const boardLayer=makeLayer(B,B);if(boardLayer){const b=boardLayer.getContext('2d');for(let row=0;row<8;row++)for(let file=0;file<8;file++){b.fillStyle=(file+row)%2?style.dark:style.light;b.fillRect(file*S,row*S,S+.5,S+.5);}}
 const bg=ctx.createLinearGradient(0,0,0,H);bg.addColorStop(0,style.edge);bg.addColorStop(.5,style.background);bg.addColorStop(1,style.edge);const shade=ctx.createLinearGradient(0,285,0,475);shade.addColorStop(0,style.edge);shade.addColorStop(1,'transparent');const bottom=ctx.createLinearGradient(0,1430,0,1580);bottom.addColorStop(0,'transparent');bottom.addColorStop(1,style.edge);
 const {entries,opts}=timeline,impact=opts.preset!=='classic',power=IMPACT_PRESETS[opts.preset]?.power||0,fx=({low:.48,medium:.8,high:1.12})[opts.intensity]||.8;
 const ring=(x,y,r,color,alpha,width=4)=>{ctx.save();ctx.globalAlpha=clamp(alpha);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.stroke();ctx.restore();};
 function burst(x,y,age,color,scale=1){const p=clamp(age/540);if(age<0||p>=1)return;ring(x,y,S*(.15+p*1.9)*scale,color,(1-p)*.8*fx,Math.max(1,7*(1-p)));for(let j=0;j<(lowLoad?12:22);j++){const a=j*2.39996,d=S*(.1+p*(.65+(j%7)*.15))*scale;ctx.save();ctx.globalAlpha=(1-p)**2*fx;ctx.translate(x+Math.cos(a)*d,y+Math.sin(a)*d);ctx.rotate(a+p*2);ctx.fillStyle=j%3===0?'#ffffff':color;ctx.fillRect(-3,-2,4+(j%4)*3,3);ctx.restore();}}
 function attackLine(from,to,progress,color){const [a,b]=sq(from,flip),[c,d]=sq(to,flip),x=(a+.5)*S,y=(b+.5)*S,X=(c+.5)*S,Y=(d+.5)*S,p=ease(progress);ctx.save();ctx.globalAlpha=.86;ctx.strokeStyle=color;ctx.lineWidth=6;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(mix(x,X,p),mix(y,Y,p));ctx.stroke();ctx.restore();if(p>.94){ring(X,Y,S*.43,color,.86,5);ring(X,Y,S*.49,color,.35,2);}}
 function shatter(img,x,y,age){if(!img||age<0||age>460)return;const p=clamp(age/460);for(let j=0;j<9;j++){const cx=j%3,cy=Math.floor(j/3),dx=(cx-1)*S*.9*p,dy=(cy-1)*S*.9*p+p*p*S*.22;ctx.save();ctx.globalAlpha=(1-p)**2*.78*power;ctx.translate(x+dx,y+dy);ctx.rotate((j%2?1:-1)*p*.65);ctx.beginPath();ctx.rect(-S/2+cx*S/3,-S/2+cy*S/3,S/3,S/3);ctx.clip();ctx.drawImage(img,-S/2,-S/2,S,S);ctx.restore();}}
 function streak(from,to,p,color){if(p<=0||p>=1)return;const [a,b]=sq(from,flip),[d,e]=sq(to,flip);ctx.save();ctx.strokeStyle=color;ctx.lineWidth=10;ctx.globalAlpha=Math.sin(Math.PI*p)*.65*power;ctx.lineCap='round';ctx.beginPath();ctx.moveTo((mix(a,d,Math.max(0,p-.38))+.5)*S,(mix(b,e,Math.max(0,p-.38))+.5)*S);ctx.lineTo((mix(a,d,p)+.5)*S,(mix(b,e,p)+.5)*S);ctx.stroke();ctx.restore();}
 function lightning(x,y,age,color){if(age<0||age>300)return;ctx.save();ctx.globalAlpha=(1-age/300)*.8*power;ctx.strokeStyle=color;ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(x-S*.85,y-S*1.6);for(let j=1;j<=7;j++)ctx.lineTo(x-S*.85+j*S*.85/7+(j%2?S*.2:-S*.12),y-S*1.6+j*S*1.6/7);ctx.stroke();ctx.restore();}
 const tacticalGlow=event=>['mate','sacrifice','fork','promotion','great','capture','acceptance','check','attack'].includes(event);
 function energyArc(x,y,age,color,major){if(age<0||age>650)return;const p=clamp(age/650);ctx.save();ctx.globalAlpha=(1-p)*.7*fx;ctx.strokeStyle=color;ctx.lineWidth=major?7:4;for(let j=0;j<2;j++){const r=S*(.45+p*(major?2.1:1.25)+j*.28);ctx.beginPath();ctx.arc(x,y,r,p*3+j*Math.PI,p*3+j*Math.PI+Math.PI*.72);ctx.stroke();}ctx.restore();}
 function boardPulse(x,y,age,color,major){if(age<0||age>540)return;const p=clamp(age/540),radius=S*(.35+p*(major?3.5:2.0));ctx.save();ctx.strokeStyle=color;ctx.globalAlpha=(1-p)*.38*fx;ctx.lineWidth=3;ctx.strokeRect(x-radius,y-radius,radius*2,radius*2);ctx.globalAlpha=(1-p)*.16*fx;ctx.strokeRect(x-radius-S*.15,y-radius-S*.15,(radius+S*.15)*2,(radius+S*.15)*2);ctx.restore();}
 const focus=(entry,t,hook=false)=>{
  t=Math.min(t,Math.max(0,(entry.baseDuration??entry.duration)-1));
  const i=entry.index,m=game.moves[i],r=reviews[i],kind=entry.kind,event=entry.event,details=entry.details,col=style.accentOverride?style.accent:kind==='Mate'?'#ff4e5a':impact&&event==='sacrifice'?'#37ffed':impact&&event==='fork'?'#ffd46b':impact&&['capture','acceptance'].includes(event)?'#f6b979':colors[kind]||'#b9d3ac',special=isSpecial(kind)||impact&&['fork','sacrifice','promotion','acceptance','check','capture','great','mate'].includes(event);
  const variant=entry.variant||'classic',effects=variant!=='none',motionFx=effects&&(impact||variant!=='classic'),timing=entry.timing,hold=timing?.hold||0,moveTime=timing?.landing||Math.min((entry.baseDuration??entry.duration)*.43,special?440:230),travel=timing?.travel||moveTime,u=clamp((t-hold)/travel),p=impact?(opts.smoothMotion?motionProgress(u,opts.pieceSpeed!=='verySlow'&&opts.pieceSpeed!=='slow'&&['mate','sacrifice','fork','promotion','great'].includes(event)):u*u*(2-u)):ease(u),arrived=t>=moveTime,age=t-moveTime,hit=impact&&special&&arrived?Math.exp(-age/180):0,anticipation=impact&&hold&&t<hold?ease(t/hold):0;
  const action=!!opts.actionEffects&&impact&&effects,majorAction=['mate','sacrifice','fork','promotion','great'].includes(event),motion=actionMotion(t,moveTime,entry.baseDuration??entry.duration,majorAction);
  const pulse=special?Math.sin(Math.PI*clamp((t-moveTime)/Math.max(1,(entry.baseDuration??entry.duration)-moveTime))):0;
  const pop=effects&&(kind==='Brilliant'||impact&&event==='sacrifice')?Math.sin(Math.PI*clamp((t-moveTime-80)/Math.max(1,(entry.baseDuration??entry.duration)-moveTime-220))):0;
  const [df,dr]=sq(m.to,flip),after=state(i+1),before=state(i),victimSquare=m.flags?.includes('e')?m.to[0]+m.from[1]:m.to;
  const king=kind==='Mate'?all(after).find(v=>v.type==='k'&&v.color===after.turn()):null;
  const [kf,kr]=king?sq(king.square,flip):[df,dr];
  const transition=opts.smoothMotion?Math.sin(Math.PI*clamp(t/(entry.baseDuration??entry.duration))):1;const rawZoom=1+(special?.56:.07)*fx*(hook?.8:opts.smoothMotion?Math.max(pulse,transition*.18):Math.max(.18,pulse))+(impact?power*fx*(hit*.24+anticipation*.22)*(opts.smoothMotion?Math.min(1,transition*3):1):0);
  const zoom=style.camera==='static'||!effects?1:1+(rawZoom-1+(action?motion.zoom*fx:0))*(style.zoom/100)*(style.camera==='zoom'?1.25:1);const shake=style.camera==='static'||!effects?0:impact&&special&&arrived?Math.sin(age*.073)*hit*12*power*fx:kind==='Blunder'||kind==='Mate'?Math.sin(t*.065)*Math.exp(-Math.max(0,t-moveTime)/320)*6*fx:0;
  ctx.save();ctx.beginPath();ctx.rect(L.clipX,L.clipY,L.clipW,L.clipH);ctx.clip();
  // Focus camera interpolates around the destination; keep the board center on screen.
  const dx=shake+(action&&style.camera!=='static'?motion.impact*6*fx:0),dy=action&&style.camera!=='static'?motion.drive*-5:0,angle=motionFx&&style.camera!=='static'?(anticipation*.025-hit*.028+(variant==='orbit'||style.camera==='orbit'?pulse*.065:0)+(action?motion.tilt:0))*Math.max(.6,power)*fx*(m.color==='w'?1:-1):0;
  const full=opts.framing!=='close',z=full?1:zoom;ctx.translate(midX+(full?0:dx),midY+(full?0:dy));ctx.rotate(full?0:angle);ctx.scale(z,z*(action&&!full&&style.camera!=='static'?1-.018*motion.drive:1));const pan=full||style.camera==='zoom'?0:clamp((z-1)*(style.camera==='follow'?2:1.35));ctx.translate(-B/2-(kf-3.5)*S*pan,-B/2-(kr-3.5)*S*pan);
  ctx.shadowColor='#000';ctx.shadowBlur=lowLoad?0:18;ctx.fillStyle='#000';ctx.fillRect(-5,-5,B+10,B+10);ctx.shadowBlur=0;
  if(boardLayer)ctx.drawImage(boardLayer,0,0,B,B);else for(let row=0;row<8;row++)for(let file=0;file<8;file++){ctx.fillStyle=(file+row)%2?style.dark:style.light;ctx.fillRect(file*S,row*S,S+.5,S+.5);}
  for(const square of [m.from,m.to]){const [a,b]=sq(square,flip);ctx.fillStyle=col;ctx.globalAlpha=arrived?.58:.26;ctx.fillRect(a*S,b*S,S,S);ctx.globalAlpha=1;}
  if(action&&arrived&&(special||event==='attack'))boardPulse((df+.5)*S,(dr+.5)*S,age,col,majorAction);
  if(king){ctx.fillStyle='#ff343d';ctx.globalAlpha=.38+pulse*.33;ctx.fillRect(kf*S,kr*S,S,S);ctx.globalAlpha=1;}
  if(effects&&arrived&&special)glow(ctx,(df+.5)*S,(dr+.5)*S,S*(1.35+pulse),col,(.3+pulse*.43)*fx);
  if(motionFx&&special&&(anticipation>0||event==='fork'&&arrived||event==='mate'&&arrived)){const [af,ar]=sq(arrived?m.to:m.from,flip);ctx.save();ctx.fillStyle='#080b10';ctx.globalAlpha=(anticipation*.23+(arrived?.13:0))*power;ctx.fillRect(0,0,B,B);ctx.restore();glow(ctx,(af+.5)*S,(ar+.5)*S,S*1.6,col,.35*power);}
  const castle=m.san.startsWith('O-O'),rookFrom=castle?(m.san.startsWith('O-O-O')?'a':'h')+m.from[1]:null,rookTo=castle?(m.san.startsWith('O-O-O')?'d':'f')+m.from[1]:null;
  for(const v of boardPieces(i+1)){
   if((!arrived&&v.square===m.to)||(!arrived&&rookTo&&v.square===rookTo)||(arrived&&v.square===m.to&&pop>.04))continue;
   const [a,b]=sq(v.square,flip);const collapse=variant==='collapse'&&arrived&&king?.square===v.square?ease(age/720):0;piece(ctx,imgs[v.color+v.type],(a+.5)*S,(b+.5)*S+collapse*S*.13,S*.96,1,collapse*1.15,1-collapse*.12);
  }
  if(!arrived){
   const old=before.get(m.from),captured=before.get(victimSquare);if(captured){const [a,b]=sq(victimSquare,flip);piece(ctx,imgs[captured.color+captured.type],(a+.5)*S,(b+.5)*S,S*.96,variant==='shatter'||action?1:1-p);}
   const [a,b]=sq(m.from,flip);if(old){const img=imgs[old.color+old.type];if(motionFx&&style.trail!=='none'&&u>0){for(let j=lowLoad?2:3;j>=1;j--){const lag=clamp(p-j*.085);piece(ctx,img,(mix(a,df,lag)+.5)*S,(mix(b,dr,lag)+.5)*S,S*.96,(4-j)*.07*Math.max(.6,power),0,1,style.trail==='neon'?col:null);}}if(motionFx&&['slash','rail'].includes(variant))streak(m.from,m.to,p,col);const lift=effects&&(variant==='hop'||(impact&&old.type==='n'&&entry.edit?.effect==='auto'))?Math.sin(Math.PI*p)*S*.22:action?Math.sin(Math.PI*u)*S*({p:.055,b:.09,r:.035,q:.14,k:.06}[old.type]||.04):0;const X=(mix(a,df,p)+.5)*S,Y=(mix(b,dr,p)+.5)*S;const arc=action?Math.sin(Math.PI*u):0;if(action&&arc>.03){ctx.save();ctx.globalAlpha=arc*.24;ctx.fillStyle='#101519';ctx.beginPath();ctx.ellipse(X,Y+S*.22,S*.28*(1+arc*.3),S*.11,0,0,Math.PI*2);ctx.fill();ctx.restore();if(!lowLoad&&tacticalGlow(event))glow(ctx,X,Y-lift,S*.72,col,arc*.19);}piece(ctx,img,X,Y-lift,S*.96,1,effects&&impact?Math.sin(Math.PI*p)*.12*power+(action?arc*.06:0):0,1+anticipation*.16*power+(action?arc*.12:0),anticipation>0?col:null);}
   if(rookFrom){const rook=before.get(rookFrom),[a,b]=sq(rookFrom,flip),[c,d]=sq(rookTo,flip);if(rook)piece(ctx,imgs[rook.color+rook.type],(mix(a,c,p)+.5)*S,(mix(b,d,p)+.5)*S,S*.96);}
  }else if(pop>.04){const moving=after.get(m.to);if(moving)piece(ctx,imgs[moving.color+moving.type],(df+.5)*S,(dr+.5)*S-35*pop,S*.96,1,pop*.65*fx,1+pop*.85*fx,col);}
  if(action&&arrived&&m.captured&&variant!=='shatter'&&age<360){const victim=before.get(victimSquare),[a,b]=sq(victimSquare,flip),q=ease(age/360),dir=m.color==='w'?-1:1;if(victim)piece(ctx,imgs[victim.color+victim.type],(a+.5+q*.35)*S,(b+.5+q*dir*.6)*S,S*.96,(1-q)*.58,q*.9,1-q*.35);}
  if(motionFx&&arrived&&variant==='shatter'&&m.captured){const victim=before.get(victimSquare),[a,b]=sq(victimSquare,flip);if(victim)shatter(imgs[victim.color+victim.type],(a+.5)*S,(b+.5)*S,age);}
  if(action&&arrived&&tacticalGlow(event))energyArc((df+.5)*S,(dr+.5)*S,age,col,majorAction);
  if(motionFx&&arrived&&variant==='lightning')lightning((df+.5)*S,(dr+.5)*S,age,col);
  if(motionFx&&arrived&&(special||variant==='shockwave')){const x=(df+.5)*S,y=(dr+.5)*S;if(m.captured||event==='mate'||event==='sacrifice'||event==='promotion'||variant==='shockwave')burst(x,y,age,col,Math.max(.6,power));if(details?.mate&&details.king){const [a,b]=sq(details.king,flip);ring((a+.5)*S,(b+.5)*S,S*(.45+Math.min(1,age/500)*.8),'#ff535f',Math.max(0,1-age/900)*fx,6);}}
  if(opts.threatArrows&&impact&&arrived&&variant==='xray'&&event==='fork'){for(const target of details.targets){const [a,b]=sq(target.square,flip);glow(ctx,(a+.5)*S,(b+.5)*S,S*.72,col,.22*power);}}
  if(opts.threatArrows&&arrived&&age>=45){for(const [j,a] of (entry.threats||[]).entries()){const progress=clamp((age-45-j*60)/200);if(progress>0)attackLine(a.from,a.to,progress,a.color);if(progress>.94)arrow(ctx,a.from,a.to,S,flip,a.color);}}
  if(opts.threatArrows&&arrived&&['Blunder','Miss'].includes(kind)&&evals[i]?.best){const best=evals[i].best;arrow(ctx,best.slice(0,2),best.slice(2,4),S,flip,'#ffbd68');}
  if(effects&&arrived&&special){for(let j=0;j<(lowLoad?9:18);j++){const a=j*2.39996,rr=(.25+pulse*1.35)*S*(.7+(j%5)*.11),x=(df+.5)*S+Math.cos(a)*rr,y=(dr+.5)*S+Math.sin(a)*rr;ctx.globalAlpha=pulse*.75*fx;ctx.fillStyle=col;ctx.beginPath();ctx.arc(x,y,2+j%4,0,Math.PI*2);ctx.fill();}ctx.globalAlpha=1;}
  if(style.showBadges&&arrived&&badges[r?.kind]){const s=S*(special?.42:.28);ctx.drawImage(badges[r.kind],(df+.78)*S-s/2,(dr+.18)*S-s/2,s,s);}
  ctx.restore();
  if(effects&&arrived&&special){const flash=Math.max(0,1-(t-moveTime)/170)*(impact?.08+.12*power:.15)*fx;ctx.globalAlpha=flash;ctx.fillStyle=col;ctx.fillRect(L.clipX,L.clipY,L.clipW,L.clipH);ctx.globalAlpha=1;}
  return {col,kind,m,r,arrived,event,details,anticipation};
 };
 function panel(x,y,w,h,fill,border='#36434c'){ctx.save();ctx.fillStyle=fill;ctx.strokeStyle=border;ctx.lineWidth=2;ctx.beginPath();ctx.roundRect(x,y,w,h,18);ctx.fill();ctx.stroke();ctx.restore();}
 function playerCard(p,y,turn,col){
  panel(L.playerX,y,L.playerW,72,'#11191f',turn===p.side?col:'#39454e');
  ctx.save();ctx.fillStyle=p.side==='w'?'#f3f5f2':'#151a20';ctx.strokeStyle='#aebac0';ctx.lineWidth=2;ctx.beginPath();ctx.arc(L.playerX+36,y+36,20,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.restore();
  write(ctx,p.color,L.playerX+70,y+19,20,'#9baab3',750,'left',120);
  write(ctx,p.name,L.playerX+70,y+47,32,'#f5f7f7',750,'left',L.playerW-250);
  if(p.rating)write(ctx,p.rating,L.playerX+L.playerW-24,y+43,30,'#c4d0d4',650,'right',110);
  if(turn===p.side){ctx.fillStyle=col;ctx.fillRect(L.playerX+L.playerW-10,y+15,4,42);}
 }
 function evalCard(score,col){
  const e=evaluationDisplay(score,flip),x=L.playerX,y=1552,w=L.playerW;
  panel(x,y,w,112,'#11191f');write(ctx,'EVALUATION',x+24,y+22,20,'#9baab3',800,'left',210);write(ctx,e.label,x+w-24,y+24,35,'#f1f5f4',850,'right',210);write(ctx,e.leader,x+24,y+54,25,col,650,'left',w-48);
  const bx=x+24,by=y+78,bw=w-48;ctx.fillStyle='#343b45';ctx.fillRect(bx,by,bw,14);ctx.fillStyle='#eef0ea';ctx.fillRect(bx,by,bw*e.white,14);ctx.fillStyle='#7e929e';ctx.fillRect(bx+bw/2-1,by-3,2,20);
 }
 return function render(elapsed){
  const t=clamp(elapsed,0,timeline.total),intro=t<timeline.intro,ending=t>=timeline.end;
  const entry=intro?timeline.peak:ending?entries.at(-1):entries.find(e=>t<e.start+e.duration)||entries.at(-1);
  const local=intro?(entry.baseDuration??entry.duration)*.7:ending?(entry.baseDuration??entry.duration)-1:t-entry.start,cut=!intro&&!ending&&entry.cut&&local<0;
  ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
  const {kind,col,m,r,arrived,event,details,anticipation}=focus(entry,Math.max(0,local),intro);
  const title=cinematicTitle(timeline),center=L.boardCenterX,turn=arrived?(m.color==='w'?'b':'w'):m.color;
  if(style.showBrand||opts.watermark)write(ctx,opts.watermark||'CHESS REVIEW STUDIO',center,72,24,'#a5b5bf',750,'center',L.playerW);
  write(ctx,title,center,130,Math.min(style.headlineSize,62), '#f4f6f5',900,'center',L.playerW);
  const headline=intro?'HIGHLIGHT PREVIEW':cut?'NEXT HIGHLIGHT':ending?(kind==='Mate'?'CHECKMATE':timeline.to===game.moves.length-1&&game.result!=='*'?'GAME OVER':'HIGHLIGHT COMPLETE'):impact?(anticipation>.05?'WATCH THIS MOVE':impactHeadline(event,details,kind)):kind.toUpperCase();
  write(ctx,headline,center,187,29,col,800,'center',L.playerW);
  if(style.showNames){playerCard(players.top,L.playerTopY,turn,col);playerCard(players.bottom,L.playerBottomY,turn,col);}
  if(style.showSAN){const san=m.before.split(' ')[5]+(m.color==='w'?'. ':'... ')+m.san;write(ctx,san,L.playerX+20,1508,54,'#f5f6f7',900,'left',L.playerW*.52);if(style.showBadges&&badges[r?.kind])ctx.drawImage(badges[r.kind],L.playerX+L.playerW-300,1481,42,42);if(style.showBadges)write(ctx,kind==='Mate'?'CHECKMATE':kind.toUpperCase(),L.playerX+L.playerW-20,1503,28,col,800,'right',240);}
  if(style.showEval)evalCard(evals[entry.index+(arrived?1:0)]?.score,col);
  if(opts.captions){const cap=intro?'Watch the key moment':cut?'Earlier moves skipped':ending?(kind==='Mate'?'The king has no escape':'Highlight complete'):impact&&event==='fork'?'Two valuable targets threatened':impact&&event==='acceptance'?'The opponent captures the offered piece':impact&&event==='sacrifice'?'Material offered for a tactical idea':captionFor(m,r,kind);const custom=!intro&&!cut&&!ending&&entry.edit?.caption?entry.edit.caption:cap;const size=Math.min(style.captionSize,40),cy=style.captionPosition==='top'&&!style.showNames?251:1700;lines(ctx,custom,L.playerW-30,size,2).forEach((line,j)=>write(ctx,line,center,cy+j*(size+9),size,col,650,'center',L.playerW-30));}
  if(cut&&style.transition!=='none'){ctx.save();ctx.globalAlpha=.78*clamp(-local/Math.max(1,style.cutMs))+.12;ctx.fillStyle=style.transition==='flash'?'#ffffff':style.edge;ctx.fillRect(L.clipX,L.clipY,L.clipW,L.clipH);ctx.restore();write(ctx,'CLIP '+(entry.clipIndex+1),center,midY,54,'#e4eef4',850);}
  if(style.showProgress){write(ctx,'MOVE '+(entry.index+1)+' / '+game.moves.length, L.playerX,1810,22,'#9baab3',600,'left',L.playerW/2);ctx.fillStyle='#2a323a';ctx.fillRect(L.playerX,1830,L.playerW,5);ctx.fillStyle=col;ctx.fillRect(L.playerX,1830,L.playerW*t/timeline.total,5);}write(ctx,pieceCredit,center,1868,17,'#83909a',500,'center',L.playerW);
 };
}
