import {Chess} from 'chess.js';
export const IMPACT_PRESETS={classic:{label:'Original Cinematic',power:0},cinematic:{label:'Cinematic Impact',power:.6},aggressive:{label:'Aggressive',power:.85},viral:{label:'Viral Edit',power:1}};
const value={p:1,n:3,b:3,r:5,q:9,k:100};
const names={p:'PAWN',n:'KNIGHT',b:'BISHOP',r:'ROOK',q:'QUEEN',k:'KING'};
export function attackDetails(move){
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
 return {targets,threats,checking,fork,check,mate,king:king?.square,name:names[piece?.type||move.piece]||'PIECE'};
}
export function impactEvent(move,kind,details,previous=null,sacrifice=false){
 if(kind==='Mate'||details.mate)return 'mate';
 if(kind==='Brilliant'||sacrifice)return 'sacrifice';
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
 const active=preset!=='classic',major=['mate','sacrifice','fork','great','blunder','promotion'].includes(event);
 const hold=active&&major?Math.min(360,duration*.2):0;
 const travel=active?Math.min(duration*.48,major?330:event==='setup'?150:190):Math.min(duration*.43,major?440:230);
 return {hold,travel,landing:hold+travel};
}
// Continuous smooth start/finish, with intentional acceleration through the middle.
export function motionProgress(u,major=false){u=Math.max(0,Math.min(1,u));if(!major)return u*u*(3-2*u);const ramp=u*u*(3-2*u);return ramp*ramp*(3-2*ramp);}
export function smoothImpactTiming(event,duration){const major=['mate','sacrifice','fork','great','blunder','promotion'].includes(event),hold=major?Math.min(100,duration*.07):0;const travel=Math.min(duration-hold-55,major?Math.max(300,Math.min(720,duration*.43)):event==='setup'?Math.max(120,duration*.68):Math.max(170,Math.min(390,duration*.54)));return {hold,travel:Math.max(40,travel),landing:hold+Math.max(40,travel)};}
export function impactDuration(event,kind,preset='viral'){
 const table={setup:350,attack:680,capture:800,check:960,acceptance:1250,fork:1800,great:1650,promotion:1650,sacrifice:2700,mate:3000,blunder:1500};
 const d=table[event]||620;return preset==='cinematic'?Math.round(d*1.15):preset==='aggressive'?Math.round(d*.92):d;
}
export function impactHeadline(event,details,kind){
 return ({mate:'CHECKMATE',sacrifice:kind==='Brilliant'?'BRILLIANT SACRIFICE':'SACRIFICE',fork:details.name+' FORK',acceptance:'SACRIFICE ACCEPTED',capture:details.name+' CAPTURE',promotion:'PROMOTION',check:'CHECK',attack:details.name+' ATTACK',great:'CRITICAL MOVE',blunder:'BLUNDER',setup:'BUILDING THE POSITION'})[event]||kind.toUpperCase();
}

export function animationVariant(move,event,index,enabled=true){if(!enabled)return 'classic';if(event==='mate')return 'collapse';if(event==='sacrifice')return index%2?'lightning':'orbit';if(move.captured)return index%2?'shatter':'slash';if(event==='fork'||event==='attack')return 'xray';if(move.piece==='n')return 'hop';if(move.piece==='b')return 'slash';if(move.piece==='r')return 'rail';if(move.piece==='q')return 'orbit';return 'classic';}
