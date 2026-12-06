import {Chess} from 'chess.js';
import {positionThreats} from './threats.js';
export const REPLY_DELAYS={slow:1500,normal:950,fast:400};
export function moveVisuals(state,showTactics=true){const c=new Chess(state.fen),squares={},arrows=[],labels=[];const set=(sq,color)=>{squares[sq]={...squares[sq],backgroundColor:color,boxShadow:'inset 0 0 0 3px '+color.slice(0,7)};};
 if(state.last){set(state.last.slice(0,2),'#e4c55788');set(state.last.slice(2,4),'#e4c55799');}
 if(showTactics&&state.last&&state.previousFen){const mover=c.turn()==='w'?'b':'w',from=state.last.slice(2,4),before=new Chess(state.previousFen),threats=positionThreats(state.fen,mover,state.previousFen).filter(t=>t.from===from||t.kind==='discovered'||(t.kind==='pin'||t.kind==='skewer')&&!before.attackers(t.to,mover).includes(t.from));const colors={fork:'#e5a72e',pin:'#a985e8',skewer:'#e5a72e',discovered:'#2bc3d2',attack:'#e87541'};for(const t of threats.filter(t=>colors[t.kind]).slice(0,4)){const color=colors[t.kind];set(t.from,color+'55');set(t.to,color+'99');if(t.behind)set(t.behind,color+'88');arrows.push({...t,color});const name={fork:'Fork',pin:'Pin',skewer:'Skewer',discovered:'Discovered attack',attack:'Attack'}[t.kind];if(!labels.includes(name))labels.push(name);}}
 if(c.isCheck()){const king=c.board().flat().find(p=>p?.type==='k'&&p.color===c.turn());if(king){set(king.square,'#ef4444cc');labels.unshift(c.isCheckmate()?'Checkmate':'Check');for(const from of c.attackers(king.square,c.turn()==='w'?'b':'w')){set(from,'#ef444477');arrows.push({from,to:king.square,color:'#ef4444',kind:'check'});}}}
 return {squares,arrows,labels};}

// Curated positional focus, indexed by half-move. Empty squares are intentional.
export const LESSON_FOCUS={
 italian:['d5 f5','d4 f4','e5','e5','f7','f2','d4','e4','e4'],
 london:['e5 c5','e4 c4','d4 e5','e4 d5','e5','d5','d4','f4','h7 f4'],
 ruy:['d5 f5','d4','e5','e5','c6 e5','b5','c6','e4','g1 f1'],
 caro:['d5 f5','d5','e4 d4','e4','e4','e4','c5 d6 f6 g5','e4'],
 sicilian:['d5 f5','d4','d4','e5','c5','c4 c3 c2','d4','e4','e4','b5'],
 french:['d5 f5','d5','e4 d4','e4','e4','e4','f6 d8','f6 e7']
};
export function lessonVisuals(state,lessonId,step,showTactics=true){const base=moveVisuals(state,showTactics);if(!step)return base;const focus=LESSON_FOCUS[lessonId]?.[step-1]?.split(' ')||[];for(const sq of focus){if(!base.squares[sq])base.squares[sq]={backgroundColor:'#28b99b66',boxShadow:'inset 0 0 0 3px #28b99b'};else if(!['#ef4444cc','#ef444477'].includes(base.squares[sq].backgroundColor))base.squares[sq]={...base.squares[sq],boxShadow:'inset 0 0 0 3px #28b99b'};}if(state.last){const from=state.last.slice(0,2),to=state.last.slice(2,4);if(!base.arrows.some(a=>a.from===from&&a.to===to))base.arrows.unshift({from,to,color:'#e4c557',kind:'lesson'});}return base;}
