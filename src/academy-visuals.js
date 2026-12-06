import {Chess} from 'chess.js';
import {positionThreats} from './threats.js';
export const REPLY_DELAYS={slow:1500,normal:950,fast:400};
export function moveVisuals(state,showTactics=true){const c=new Chess(state.fen),squares={},arrows=[],labels=[];const set=(sq,color)=>{squares[sq]={...squares[sq],backgroundColor:color};};
 if(state.last){set(state.last.slice(0,2),'#e4c55788');set(state.last.slice(2,4),'#e4c55799');}
 if(showTactics&&state.last&&state.previousFen){const mover=c.turn()==='w'?'b':'w',from=state.last.slice(2,4),before=new Chess(state.previousFen),threats=positionThreats(state.fen,mover,state.previousFen).filter(t=>t.from===from||t.kind==='discovered'||t.kind==='pin'&&!before.attackers(t.to,mover).includes(t.from));const colors={fork:'#e5a72e',pin:'#a985e8',discovered:'#2bc3d2',attack:'#e87541'};for(const t of threats.filter(t=>colors[t.kind]).slice(0,4)){const color=colors[t.kind];set(t.to,color+'99');arrows.push({...t,color});const name={fork:'Fork',pin:'Pin',discovered:'Discovered attack',attack:'Attack'}[t.kind];if(!labels.includes(name))labels.push(name);}}
 if(c.isCheck()){const king=c.board().flat().find(p=>p?.type==='k'&&p.color===c.turn());if(king){set(king.square,'#ef4444cc');labels.unshift(c.isCheckmate()?'Checkmate':'Check');for(const from of c.attackers(king.square,c.turn()==='w'?'b':'w'))arrows.push({from,to:king.square,color:'#ef4444',kind:'check'});}}
 return {squares,arrows,labels};}
