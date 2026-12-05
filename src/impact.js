import {Chess} from 'chess.js';
export const IMPACT_PRESETS={classic:{label:'Original Cinematic',power:0},cinematic:{label:'Cinematic Impact',power:.6},aggressive:{label:'Aggressive',power:.85},viral:{label:'Viral Edit',power:1}};
const value={p:1,n:3,b:3,r:5,q:9,k:100};
const names={p:'PAWN',n:'KNIGHT',b:'BISHOP',r:'ROOK',q:'QUEEN',k:'KING'};
const attackCache=new WeakMap();
export function attackDetails(move){const cached=attackCache.get(move);if(cached)return cached;
 const a=new Chess(move.after),b=new Chess(move.before),enemy=move.color==='w'?'b':'w',piece=a.get(move.to),targets=[];
 if(piece)for(const p of a.board().flat().filter(Boolean)){
  if(p.color!==enemy||!a.attackers(p.square,move.color).includes(move.to))continue;
  if(p.type!=='k'&&(value[p.type]<3||value[p.type]<=value[piece.type]&&a.isAttacked(p.square,enemy)))continue;
  targets.push({square:p.square,type:p.type});
 }
 const king=a.board().flat().find(p=>p?.color===enemy&&p.type==='k');
 const check=a.isCheck(),mate=a.isCheckmate();
 const checking=check&&king?a.attackers(king.square,move.color).map(from=>({from,to:king.square})):[];
 const fork=targets.length>=2;
 const threats=targets.filter(p=>p.type==='k'||!b.attackers(p.square,move.color).includes(move.from));
 const result={targets,threats,checking,fork,check,mate,king:king?.square,name:names[piece?.type||move.piece]||'PIECE'};attackCache.set(move,result);return result;
}
export function impactEvent(move,kind,details,previous=null,sacrifice=false){
 if(kind==='Mate'||details.mate)return 'mate';
 if(kind==='Brilliant'||sacrifice)return 'sacrifice';
 if(kind==='Miss')return 'miss';
 if(kind==='Blunder')return 'blunder';
 if(move.promotion)return 'promotion';
 if(details.fork)return 'fork';
 if(previous?.event==='sacrifice'&&move.captured&&previous.color!==move.color&&move.to===previous.to)return 'acceptance';
 if(kind==='Great')return 'great';
 if(move.captured)return 'capture';
 if(details.check)return 'check';
 if(details.threats.length)return 'attack';
 return 'setup';
}
export function impactTiming(event,duration,preset='viral'){
 const active=preset!=='classic',major=['mate','sacrifice','fork','great','blunder','miss','promotion'].includes(event);
 const hold=active&&major?Math.min(360,duration*.2):0;
 const travel=active?Math.min(duration*.48,major?330:event==='setup'?150:190):Math.min(duration*.43,major?440:230);
 return {hold,travel,landing:hold+travel};
}
// Continuous smooth start/finish, with intentional acceleration through the middle.
export function motionProgress(u,major=false){u=Math.max(0,Math.min(1,u));if(!major)return u*u*(3-2*u);const ramp=u*u*(3-2*u);return ramp*ramp*(3-2*ramp);}
export function smoothImpactTiming(event,duration){const major=['mate','sacrifice','fork','great','blunder','miss','promotion'].includes(event),hold=major?Math.min(100,duration*.07):0;const travel=Math.min(duration-hold-55,major?Math.max(300,Math.min(720,duration*.43)):event==='setup'?Math.max(120,duration*.68):Math.max(170,Math.min(390,duration*.54)));return {hold,travel:Math.max(40,travel),landing:hold+Math.max(40,travel)};}
export function impactDuration(event,kind,preset='viral'){
 const table={setup:350,attack:680,capture:800,check:960,acceptance:1250,fork:1800,great:1650,promotion:1650,sacrifice:2700,mate:3000,blunder:1500,miss:1900};
 const d=table[event]||620;return preset==='cinematic'?Math.round(d*1.15):preset==='aggressive'?Math.round(d*.92):d;
}
export function impactHeadline(event,details,kind){
 return ({mate:'CHECKMATE',sacrifice:kind==='Brilliant'?'BRILLIANT SACRIFICE':'SACRIFICE',fork:details.name+' FORK',acceptance:'SACRIFICE ACCEPTED',capture:details.name+' CAPTURE',promotion:'PROMOTION',check:'CHECK',attack:details.name+' ATTACK',great:'CRITICAL MOVE',blunder:'BLUNDER',miss:'MISSED OPPORTUNITY',setup:'BUILDING THE POSITION'})[event]||kind.toUpperCase();
}

export function animationVariant(move,event,index,enabled=true){if(!enabled)return 'classic';if(event==='mate')return 'collapse';if(event==='sacrifice')return index%2?'lightning':'orbit';if(move.captured)return index%2?'shatter':'slash';if(event==='fork'||event==='attack')return 'xray';if(move.piece==='n')return 'hop';if(move.piece==='b')return 'slash';if(move.piece==='r')return 'rail';if(move.piece==='q')return 'orbit';return 'classic';}

// Travel and readable landing time are independent from scene pace. Explicit
// per-move durations retain priority; otherwise lengthen the scene as needed.
export const PIECE_SPEEDS={verySlow:{quiet:950,tactical:1350},slow:{quiet:650,tactical:900},normal:{quiet:360,tactical:600},fast:{quiet:220,tactical:350}};
export function learningTiming(event,duration,speed='normal',readHold=350,explicit=false){
 const major=['mate','sacrifice','fork','great','promotion','blunder','miss'].includes(event),tactical=major||['capture','acceptance','check','attack'].includes(event),p=PIECE_SPEEDS[speed]||PIECE_SPEEDS.normal;
 const requested=tactical?p.tactical:p.quiet,hold=major?Math.min(80,duration*.05):0,study=Math.max(0,Math.min(2000,Number(readHold)||0));
 const total=explicit?duration:Math.max(duration,hold+requested+Math.max(100,study));
 const travel=Math.max(40,Math.min(requested,total-hold-55)),settle=Math.max(0,Math.min(study,total-hold-travel));
 return {duration:total,timing:{hold,travel,landing:hold+travel,readHold:settle}};
}
// Continuous 2D action envelope: start and finish at the same board transform.
export function actionMotion(t,landing,duration,major=false){
 const unit=x=>Math.max(0,Math.min(1,x)),u=unit(t/Math.max(1,duration)),travel=unit(t/Math.max(1,landing)),age=t-landing,window=Math.sin(Math.PI*u);
 const drive=Math.sin(Math.PI*travel),hit=age>=0?Math.exp(-age/145)*Math.sin(age/42):0;
 return {drive,window,impact:hit,zoom:window*(major?.045:.018)+drive*(major?.025:.012),tilt:window*(major?.025:.012)+hit*.012,lift:drive};
}
