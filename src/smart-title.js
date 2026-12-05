import {Chess} from 'chess.js';
import {sacrificeEvidence} from './review.js';
const names={p:'Pawn',n:'Knight',b:'Bishop',r:'Rook',q:'Queen',k:'King'};
const values={p:1,n:3,b:3,r:5,q:9,k:100};
const weight={Brilliant:100,Great:80,Blunder:48,Miss:52,Mistake:35,Best:15,Excellent:12,Good:8,Book:0};
function describe(m,r,before,after){
 const moving=names[m.piece]||'Piece',side=m.color==='w'?'White':'Black',kind=r?.kind;
 const label=m.before.split(' ')[5]+(m.color==='w'?'. ':'... ')+m.san;
 const prefix=kind==='Brilliant'?'Brilliant ':kind==='Great'?'Great ':'';
 if(m.san.includes('#'))return {score:95,title:(m.promotion?names[m.promotion]:moving)+' Checkmate — '+label};
 if(m.promotion)return {score:Math.max(65,weight[kind]||0),title:'Pawn Promotion to '+names[m.promotion]+' — '+label};
 let evidence=null;if(before?.score&&after?.score&&kind!=='Book')evidence=sacrificeEvidence(m,before,after);
 if(evidence&&names[evidence.piece]&&!['Blunder','Miss','Mistake','Inaccuracy'].includes(kind))return {score:kind==='Brilliant'?115:88,title:prefix+names[evidence.piece]+' Sacrifice — '+label};
 if(['Blunder','Mistake','Miss'].includes(kind))return {score:weight[kind],title:moving+' '+kind+' — '+label};
 const position=new Chess(m.after),enemy=m.color==='w'?'b':'w';
 const targets=position.board().flat().filter(p=>p?.color===enemy&&values[p.type]>=3&&position.attackers(p.square,m.color).includes(m.to)&&(p.type==='k'||values[p.type]>values[m.piece]||!position.isAttacked(p.square,enemy)));
 if(targets.length>=2)return {score:Math.max(62,weight[kind]||0),title:prefix+moving+' Fork — '+label};
 if(m.san.startsWith('O-O'))return {score:Math.max(10,weight[kind]||0),title:prefix+(m.san.startsWith('O-O-O')?'Queenside':'Kingside')+' Castling — '+label};
 if(m.captured)return {score:Math.max(22+values[m.captured]*3,weight[kind]||0),title:prefix+moving+' Captures '+names[m.captured]+' — '+label};
 if(m.san.includes('+'))return {score:Math.max(40,weight[kind]||0),title:prefix+moving+' Check — '+label};
 return {score:weight[kind]||5,title:prefix+(prefix?'':side+' ')+moving+' to '+m.to+' — '+label};
}
// Analyze only actual exported moves, never invent a tactic or use an LLM.
export function smartVideoTitle(game,reviews=[],evals=[],indices=null){
 const selection=indices??game.moves.map((_,i)=>i);
 let best=null;
 for(const i of selection){const m=game.moves[i];if(!m)continue;const candidate=describe(m,reviews[i],evals[i],evals[i+1]);if(!best||candidate.score>=best.score)best=candidate;}
 return best?.title||'Chess Game Review';
}
