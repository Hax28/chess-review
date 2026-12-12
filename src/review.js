import {Chess} from 'chess.js';
import {uci,sanLine} from './game.js';
export const CLASSES={Brilliant:{icon:'!!',color:'#27c5bc',label:'Brilliant'},Great:{icon:'!',color:'#63b5ec',label:'Great Find'},Book:{icon:'▤',color:'#a6a0e9',label:'Book move'},Best:{icon:'★',color:'#79d6aa',label:'Best move'},Excellent:{icon:'✓✓',color:'#91c98a',label:'Excellent'},Good:{icon:'✓',color:'#a9c779',label:'Good'},Inaccuracy:{icon:'?!',color:'#e9c46a',label:'Inaccuracy'},Mistake:{icon:'?',color:'#f3a15c',label:'Mistake'},Blunder:{icon:'??',color:'#f07880',label:'Blunder'},Miss:{icon:'⊘',color:'#ef8eb5',label:'Miss'}};
export function numeric(score){if(!score)return 0;if(score.type==='cp')return Math.max(-99,Math.min(99,score.value/100));const sign=score.winner?(score.winner==='w'?1:-1):Math.sign(score.value);return sign*(100-Math.min(90,Math.abs(score.value)*0.01));}
export function evalText(s){if(!s)return '—';if(s.type==='mate')return `${numeric(s)<0?'−':'+'}M${Math.abs(s.value)}`;return `${s.value>=0?'+':''}${(s.value/100).toFixed(2)}`;}
export function whiteShare(s){return s?.type==='mate'?(numeric(s)>0?100:0):100/(1+Math.exp(-numeric(s)*.368208));}
// Independent rating-sensitive model. Coefficients are provisional, not Chess.com data.
// Expected score is 0–100 (win + half draw); retain whiteShare for the eval bar.
export function expectedPoints(score,side='w',rating=1500){
 const elo=Math.max(400,Math.min(2800,Number(rating)||1500));
 const slope=.368208*Math.pow(elo/1500,.45);
 if(!score)return 50;
 const cp=numeric(score)*(side==='w'?1:-1);
 if(score.type==='mate')return cp>0?100:cp<0?0:50;
 return 100/(1+Math.exp(-cp*slope));
}
export function chanceLoss(before,after,side,rating=1500){return Math.max(0,expectedPoints(before,side,rating)-expectedPoints(after,side,rating));}
export function annotationPolicy(rating=1500){
 const elo=Math.max(400,Math.min(2800,Number(rating)||1500)),t=(elo-400)/2400;
 return {nearBest:5-3*t,minimum:39+6*t,gap:11+6*t,winning:73+3*t,losing:27-3*t,overwhelming:94-3*t,missLoss:12+3*t};
}
export function comparableAlternatives(before,move){const lines=(before?.lines||[]).filter(l=>l.score&&l.pv?.length).sort((a,b)=>a.rank-b.rank);const first=lines[0];return first?lines.filter(l=>l.depth===first.depth&&l.pv[0]!==uci(move)):[];}
export function moveAccuracy(loss){if(loss<=0)return 100;return Math.max(0,Math.min(100,103.1668*Math.exp(-.04354*loss)-3.1669));}
export function classifyChance(loss,book,best){if(book)return 'Book';if(best||loss<.001)return 'Best';if(loss<=2)return 'Excellent';if(loss<=5)return 'Good';if(loss<=10)return 'Inaccuracy';if(loss<=20)return 'Mistake';return 'Blunder';}
export function classify(loss,book,best){if(book)return 'Book';if(best||loss<=0.15+1e-8)return 'Best';if(loss<=0.5+1e-8)return 'Good';if(loss<=1+1e-8)return 'Inaccuracy';if(loss<=2.5+1e-8)return 'Mistake';return 'Blunder';}
const pieceName={p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'};const value={p:1,n:3,b:3,r:5,q:9,k:100};
const pieces=c=>c.board().flat().filter(Boolean);
const threats=(c,s,side)=>pieces(c).filter(p=>p.color!==side&&c.attackers(p.square,side).includes(s));
const other=c=>c==='w'?'b':'w';
const material=(c,side)=>pieces(c).reduce((n,p)=>n+(p.type==='k'?0:value[p.type])*(p.color===side?1:-1),0);
const moveUci=(c,token)=>c.move({from:token.slice(0,2),to:token.slice(2,4),...(token[4]?{promotion:token[4]}:{})});
const relative=(score,side)=>numeric(score)*(side==='w'?1:-1);
// Conservative, engine-supported estimates; not Chess.com's proprietary model.
// Detect sound material offers from legal engine-supported lines, including near-best moves,
// delayed acceptance, and sacrifices of a different piece. This is our own approximation.
// Candidates for targeted capture search: only newly offered or newly exposed material.
export function sacrificeCandidates(move){
 const b=new Chess(move.before),a=new Chess(move.after),side=move.color,enemy=other(side);
 return a.moves({verbose:true}).filter(reply=>reply.captured&&value[reply.captured]>=3&&(
 reply.to===move.to||!b.isAttacked(reply.to,enemy)||b.attackers(reply.to,enemy).length<a.attackers(reply.to,enemy).length||b.attackers(reply.to,side).length>a.attackers(reply.to,side).length
 )).map(uci);
}
export function sacrificeEvidence(move,before,after){
 const side=move.color,prior=new Chess(move.before),position=new Chess(move.after),initial=material(prior,side);
 const lines=[...(after.lines||[]),...(after.sacrificeLines||[])].filter(l=>l.pv?.length&&l.score),bestLine=(after.lines||[]).find(l=>l.rank===1&&l.score&&l.pv?.length);
 if(!bestLine)return null;
 const candidates=new Set(sacrificeCandidates(move)),offered=new Set([...candidates].map(token=>token.slice(2,4)));
 for(const line of lines){
  if(line.score&&bestLine.score&&relative(line.score,side)<relative(bestLine.score,side)-.75)continue;
  const c=new Chess(move.after);let accepted=false,minimum=initial,stable=false,capturedPiece=null,firstDeficit=false;
  try{
   for(const [j,token] of line.pv.slice(0,10).entries()){
    const reply=moveUci(c,token),balance=material(c,side);
    if(reply.color!==side&&reply.captured&&value[reply.captured]>=3&&(j===0?candidates.has(token):j<=4&&offered.has(reply.to)&&position.get(reply.to)?.type===reply.captured)){
     accepted=true;capturedPiece=reply.captured;
    }
    if(accepted){minimum=Math.min(minimum,balance);if(reply.color===side&&initial-balance>=2){if(firstDeficit)stable=true;firstDeficit=true;}else if(reply.color===side)firstDeficit=false;}
   }
  }catch{continue;}
  const final=material(c,side),mate=c.isCheckmate()&&c.turn()!==side;
  // Count material left invested across two turns, or a sustained investment in a forced mating line.
  if(accepted&&initial-minimum>=2&&(stable&&(initial-final>=2||mate||relative(after.score,side)>=1.5)||initial-final>=2&&line.pv.length>=3))return {piece:capturedPiece,amount:Math.max(2,initial-minimum),pv:line.pv.slice(0,10)};
 }
 return null;
}
// Use the actual mover's perspective throughout; previous is the evaluation
// before the opponent's last move, not the post-move evaluation of this move.
export function specialAnnotation(move,before,after,rating=1500,previous=null){
 const side=move.color,prior=new Chess(move.before);
 if(!before?.score||!after?.score||prior.moves().length<2||new Chess(move.after).isCheckmate())return null;
 const p=annotationPolicy(rating),pre=expectedPoints(before.score,side,rating),post=expectedPoints(after.score,side,rating),loss=Math.max(0,pre-post),top=before.best===uci(move),alternatives=comparableAlternatives(before,move),alt=alternatives.length?Math.max(...alternatives.map(l=>expectedPoints(l.score,side,rating))):null;
 const near=(top||loss<=p.nearBest)&&loss<=p.nearBest+1;
 const only=alt!==null&&pre-alt>=p.gap&&post-alt>=p.gap-2;
 const evidence=near&&post>=p.minimum&&pre<99&&(alt===null?pre<p.overwhelming:alt<p.overwhelming)?sacrificeEvidence(move,before,after):null;
 // Endgames: an ordinary exchange or a sacrifice with many equivalent alternatives is not brilliant.
 if(evidence&&(phaseOf(move.before)!==2||only))return {kind:'Brilliant',reason:'sound-sacrifice',pre,post,alternative:alt,evidence};
 if(!near||post<p.minimum||pre>=p.overwhelming)return null;
 if(previous?.score){const earlier=expectedPoints(previous.score,side,rating);
  if(earlier<=p.losing&&pre>=42&&post>=42&&post>=earlier+p.gap)return {kind:'Great',reason:'saving-move',pre,post,earlier,alternative:alt};
  if(earlier>=40&&earlier<=60&&pre>=p.winning&&post>=p.winning)return {kind:'Great',reason:'winning-opportunity',pre,post,earlier,alternative:alt};
 }
 if(only)return {kind:'Great',reason:'only-good-move',pre,post,alternative:alt};
 return null;
}
export function specialMove(move,before,after,loss,rating=1500,previous=null){return specialAnnotation(move,before,after,rating,previous)?.kind||null;}
export function missedOpportunity(move,before,after,rating=1500,previous=null){
 if(!before?.score||!after?.score||!before.best||before.best===uci(move))return false;
 const p=annotationPolicy(rating),pre=expectedPoints(before.score,move.color,rating),post=expectedPoints(after.score,move.color,rating);
 if(post<p.losing||pre-post<p.missLoss)return false;
 if(previous?.score&&expectedPoints(previous.score,move.color,rating)>=p.winning)return false;
 return pre>=p.winning&&post<Math.min(62,p.winning-8);
}
// Identify newly created line motifs geometrically, not as a claim of forced material gain.
function lineMotifs(c,side){
 const result=[];
 for(const p of pieces(c).filter(p=>p.color===side&&['b','r','q'].includes(p.type))){
  const dirs=p.type==='b'?[[1,1],[1,-1],[-1,1],[-1,-1]]:p.type==='r'?[[1,0],[-1,0],[0,1],[0,-1]]:[[1,1],[1,-1],[-1,1],[-1,-1],[1,0],[-1,0],[0,1],[0,-1]];
  for(const [dx,dy] of dirs){let x=p.square.charCodeAt(0)-97+dx,y=+p.square[1]-1+dy,first=null;
   while(x>=0&&x<8&&y>=0&&y<8){const square=String.fromCharCode(97+x)+(y+1),q=c.get(square);
    if(q){if(q.color===side)break;if(!first){first={...q,square};}else{
      const kind=q.type==='k'&&first.type!=='k'?'pin':first.type==='k'||value[first.type]>value[q.type]?'skewer':null;
      if(kind)result.push({kind,key:[kind,p.square,first.square,square].join(':'),text:kind==='pin'?`Pins the ${pieceName[first.type]} on ${first.square} to its king.`:`Creates a potential skewer along ${first.square}–${square}.`});break;
    }}x+=dx;y+=dy;
   }
  }
 }
 return result;
}
function kingPressure(c,side){const k=pieces(c).find(p=>p.color===other(side)&&p.type==='k');if(!k)return 0;let n=0;const x=k.square.charCodeAt(0)-97,y=+k.square[1]-1;for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){const a=x+dx,b=y+dy;if(a>=0&&a<8&&b>=0&&b<8&&c.isAttacked(String.fromCharCode(97+a)+(b+1),side))n++;}return n;}

export function coach(move,beforeEval,afterEval,kind,loss){const b=new Chess(move.before),a=new Chess(move.after),side=move.color,enemy=other(side),name=pieceName[move.piece],signals=[];const targets=threats(a,move.to,side).filter(p=>value[p.type]>=3);const forks=targets.filter(p=>p.type==='k'||!a.isAttacked(p.square,enemy)||value[p.type]>value[move.piece]);const gain=(numeric(afterEval.score)-numeric(beforeEval.score))*(side==='w'?1:-1);const isError=['Inaccuracy','Mistake','Blunder','Miss'].includes(kind);let tactical=false,defensive=false;
 if(kind==='Brilliant'){signals.push('Sound sacrifice: a competitive engine continuation accepts material, yet the position remains favorable or balanced.');tactical=true;}
 if(kind==='Great'){signals.push('Critical choice: Stockfish rates the next-best candidate substantially lower.');defensive=relative(beforeEval.score,side)<0;tactical=!defensive;}
 const oldMotifs=new Set(lineMotifs(b,side).map(m=>m.key));
 const motif=lineMotifs(a,side).find(m=>!oldMotifs.has(m.key));
 if(motif){signals.push(motif.text);tactical=true;}
 if(kingPressure(a,side)-kingPressure(b,side)>=2){signals.push('Increases control of squares around the opposing king.');tactical=true;}
 const relief=kingPressure(b,enemy)-kingPressure(a,enemy);
 if(relief>=2){signals.push('Reduces pressure around the friendly king.');defensive=true;}
 if(move.promotion){signals.push('Promotes the pawn, changing the material balance.');tactical=true;}
 if(a.isCheckmate())signals.push('Checkmate — the opposing king has no legal escape.');
 else if(a.isCheck()){signals.push('Gives check and forces a king-safety response.');tactical=true;}
 if(forks.length>=2){signals.push(`${name[0].toUpperCase()+name.slice(1)} fork motif: attacks ${forks.map(p=>`${pieceName[p.type]} on ${p.square}`).join(' and ')}.`);tactical=true;}
 const discovered=pieces(a).filter(p=>p.color===side&&p.square!==move.to&&['b','r','q'].includes(p.type)).flatMap(p=>threats(a,p.square,side).filter(t=>value[t.type]>=3&&b.get(t.square)?.color===enemy&&!b.attackers(t.square,side).includes(p.square)).map(t=>`${pieceName[p.type]} on ${p.square} attacks ${pieceName[t.type]} on ${t.square}`));if(discovered.length){signals.push(`Opens a line: ${discovered[0]}.`);tactical=true;}
 if(move.captured){signals.push(`Captures the ${pieceName[move.captured]} on ${move.to}${move.captured==='p'&&move.flags.includes('e')?' (en passant)':''}.`);tactical=true;}
 if(move.piece==='p'&&pieces(b).some(p=>p.color===enemy&&p.type==='p'&&Math.abs(p.square.charCodeAt(0)-move.to.charCodeAt(0))===1&&+p.square[1]===+move.to[1]+(side==='w'?1:-1))){signals.push('Pawn break challenges the opposing pawn structure.');tactical=true;}
 const king=pieces(a).find(p=>p.color===enemy&&p.type==='k');if(king&&'fgh'.includes(king.square[0])&&'fgh'.includes(move.to[0])&&targets.length&&Math.abs(+king.square[1]- +move.to[1])<=3){signals.push('Applies pressure near the enemy kingside.');tactical=true;}
 if(b.isCheck()){signals.push('Responds to check and restores king safety.');defensive=true;}
 if(move.san.startsWith('O-O')){signals.push('Castles, repositioning the king and activating the rook.');defensive=true;}
 if(value[move.piece]>=3&&b.isAttacked(move.from,enemy)&&!a.isAttacked(move.to,enemy)){signals.push(`Moves the attacked ${name} to safety.`);defensive=true;}
 const defended=pieces(a).filter(p=>p.color===side&&value[p.type]>=3&&p.square!==move.to&&b.isAttacked(p.square,enemy)&&!b.isAttacked(p.square,side)&&a.isAttacked(p.square,side));if(defended.length){signals.push(`Adds protection to the attacked ${pieceName[defended[0].type]} on ${defended[0].square}.`);defensive=true;}
 if(move.captured&&b.isAttacked(move.from,enemy)&&value[move.captured]>=value[move.piece]){signals.push('Removes an attacker through a favorable or equal trade.');defensive=true;}
 if(gain>=1.5)signals.push('The engine evaluation improves sharply.');
 if(!isError&&numeric(beforeEval.score)*(side==='w'?1:-1)<-1.5&&loss<0.16){signals.push('Holds a difficult position close to the engine’s best defense.');defensive=true;}
 if(isError){const reply=afterEval.best;let why=kind==='Miss'?'Misses a winning opportunity according to Stockfish.':'Concedes an advantage according to Stockfish.';const loose=pieces(a).filter(p=>p.color===side&&p.type!=='k'&&value[p.type]>=3&&a.isAttacked(p.square,enemy)&&!a.isAttacked(p.square,side)&&(!b.get(p.square)||!b.isAttacked(p.square,enemy)||b.isAttacked(p.square,side)));if(loose.length)why=`Leaves the ${pieceName[loose[0].type]} on ${loose[0].square} attacked and undefended.`;if(reply){try{const r=new Chess(move.after).move({from:reply.slice(0,2),to:reply.slice(2,4),promotion:reply[4]});why+=` The opponent can play ${r.san}${r.captured?` to take the ${pieceName[r.captured]}`:''}.`;}catch{}}
 if(beforeEval.score?.type==='mate'&&relative(beforeEval.score,side)>0&&!(afterEval.score?.type==='mate'&&relative(afterEval.score,side)>0))why='Missed a forced mating sequence. '+why;const best=beforeEval.best!==uci(move)?sanLine(move.before,[beforeEval.best].filter(Boolean)):'';const continuation=sanLine(move.after,afterEval.lines?.find(l=>l.rank===1)?.pv?.slice(0,4));if(continuation)why+=` Engine line: ${continuation}.`;return {text:`${kind}: ${why}${best?` Better was ${best}.`:''}`,attack:tactical,defense:defensive,key:true};}
 if(kind==='Book')signals.unshift('Follows a recognized opening position.');if(!signals.length)signals.push(kind==='Best'?'Matches or closely approaches Stockfish’s best choice.':kind==='Excellent'?'Keeps nearly all of the position’s winning chances.':'A reasonable move with a modest impact on winning chances.');return {text:signals.slice(0,3).join(' '),attack:tactical,defense:defensive,key:tactical||defensive||gain>=1.5||kind==='Brilliant'||kind==='Great'};}
export function reviewMove(move,before,after,book,rating=1500,previous=null){
 const side=move.color==='w'?1:-1,rawLoss=Math.max(0,(numeric(before.score)-numeric(after.score))*side);
 const exact=before.best===uci(move),loss=exact||book?0:rawLoss,points=book||exact?0:chanceLoss(before.score,after.score,move.color,rating);
 const special=book?null:specialAnnotation(move,before,after,rating,previous),miss=!book&&missedOpportunity(move,before,after,rating,previous);
 const kind=book?'Book':miss?'Miss':special?.kind||classifyChance(points,false,exact);
 const ratingEligible=!book&&new Chess(move.before).moves().length>1&&(Math.abs(numeric(before.score))<6||points>=5);
 const coaching=coach(move,before,after,kind,loss);
 if(kind==='Brilliant'&&special?.evidence){const ev=special.evidence,reply=sanLine(move.after,ev.pv.slice(0,6));coaching.text='Sound '+pieceName[ev.piece]+' sacrifice: '+(reply?'if accepted, '+reply+'. ':'')+'Stockfish keeps the position competitive. '+coaching.text.replace('Sound sacrifice: a competitive engine continuation accepts material, yet the position remains favorable or balanced. ','').replace('Sound sacrifice: a competitive engine continuation accepts material, yet the position remains favorable or balanced.','');}
 if(kind==='Great'&&special?.reason==='saving-move')coaching.text='Critical defense: capitalizes on the opponent’s mistake to recover a difficult position. '+coaching.text.replace('Critical choice: Stockfish rates the next-best candidate substantially lower. ','').replace('Critical choice: Stockfish rates the next-best candidate substantially lower.','');
 if(kind==='Great'&&special?.reason==='winning-opportunity')coaching.text='Finds the move that converts the opponent’s mistake into a winning opportunity. '+coaching.text.replace('Critical choice: Stockfish rates the next-best candidate substantially lower. ','').replace('Critical choice: Stockfish rates the next-best candidate substantially lower.','');
 return {kind,loss,points,accuracy:moveAccuracy(points),ratingEligible,coach:coaching,annotation:{model:'expected-points-v2',rating,reason:miss?'missed-winning-opportunity':special?.reason||'expected-points-loss',before:expectedPoints(before.score,move.color,rating),after:expectedPoints(after.score,move.color,rating),alternative:special?.alternative??null,evidence:special?.evidence||null}};
}
// Independent heuristic rating scale, NOT trained or calibrated against a rated game corpus.
export function estimatePerformance(moves,reviews,side){
 const sample=reviews.filter((r,i)=>r&&moves[i]?.color===side&&r.ratingEligible&&Number.isFinite(r.accuracy));
 const n=sample.length;if(n<8)return {rating:null,range:null,n,quality:null};
 const mean=sample.reduce((sum,r)=>sum+r.accuracy,0)/n,blunders=sample.filter(r=>['Blunder','Miss'].includes(r.kind)).length/n;
 const quality=Math.max(0,Math.min(100,mean-8*blunders));
 const anchors=[[0,300],[35,400],[50,650],[65,950],[75,1250],[83,1550],[90,1900],[95,2250],[98,2500],[100,2800]];
 let raw=2800;for(let i=1;i<anchors.length;i++){if(quality<=anchors[i][0]){const [a,x]=anchors[i-1],[b,y]=anchors[i];raw=x+(quality-a)/(b-a)*(y-x);break;}}
 const rating=Math.round(raw/50)*50,margin=Math.max(300,Math.ceil(700*Math.sqrt(8/n)/50)*50);
 return {rating,range:[Math.max(300,rating-margin),Math.min(3200,rating+margin)],n,quality};
}
function accuracyBucket() {
 return {n:0, total:0, inverse:0, accuracy:null};
}

function addAccuracy(bucket, accuracy) {
 bucket.n++;
 bucket.total += accuracy;
 bucket.inverse += 1 / Math.max(.01, accuracy);
 bucket.accuracy = (bucket.total / bucket.n + bucket.n / bucket.inverse) / 2;
}

export function phaseOf(fen) {
 const fields = fen.split(' ');
 const weights = {q:4, r:2, b:1, n:1};
 const material = Array.from(fields[0].toLowerCase()).reduce((sum,piece)=>sum+(weights[piece]||0),0);
 if (material <= 8) return 2;
 return Number(fields[5]) <= 10 && material >= 18 ? 0 : 1;
}

export function summarize(moves,reviews) {
 const phases = ['Opening','Middlegame','Endgame'];
 const result = {phases:Object.fromEntries(phases.map(name=>[name,{w:accuracyBucket(),b:accuracyBucket()}]))};
 for (const side of ['w','b']) {
  result[side] = {...accuracyBucket(), counts:Object.fromEntries(Object.keys(CLASSES).map(k=>[k,0])), performance:estimatePerformance(moves,reviews,side)};
 }
 let phase = 0;
 moves.forEach((move,i)=>{
  phase = Math.max(phase,phaseOf(move.before));
  const review = reviews[i];
  if (!review) return;
  const accuracy = review.accuracy ?? 100*Math.exp(-0.35*review.loss);
  result[move.color].counts[review.kind]++;
  addAccuracy(result[move.color],accuracy);
  addAccuracy(result.phases[phases[phase]][move.color],accuracy);
 });
 return result;
}
