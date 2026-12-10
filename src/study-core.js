import {slidingMotifs,isBackRankMate} from './threats.js';
import {Chess} from 'chess.js';
import {normalizeFen,uci,openingsFor} from './game.js';
import {numeric,phaseOf} from './review.js';

export const errorKinds=['Inaccuracy','Mistake','Blunder','Miss'];
export function positionAt(line){
 const board=new Chess();
 for(const san of line) board.move(san);
 return board;
}
export function branches(lines,path){
 const counts=new Map();
 for(const line of lines){
  if(line.moves.length<=path.length||!path.every((m,i)=>m===line.moves[i]))continue;
  const san=line.moves[path.length];
  counts.set(san,(counts.get(san)||0)+1);
 }
 return counts;
}
// Preserve each recursive annotation variation from its parent position.
export function importLines(text){
 if(/\[FEN\s+"/i.test(text))throw Error('Opening repertoires must start from the standard starting position.');
 const tokens=text.replace(/\{[^}]*\}|;[^\n]*|\[[^\]]*\]|\$\d+/g,' ').replace(/\d+\.(?:\.\.)?/g,' ').match(/\(|\)|[^\s()]+/g)||[];
 const lines=[],stack=[];
 let path=[],board=new Chess();
 function save(){if(path.length)lines.push({name:path.join(' '),moves:[...path]});}
 for(const raw of tokens){
  if(raw==='('){if(!path.length)throw Error('Variation has no parent move.');stack.push(path);path=path.slice(0,-1);board=positionAt(path);}
  else if(raw===')'){if(!stack.length)throw Error('Unexpected closing parenthesis.');save();path=stack.pop();board=positionAt(path);}
  else if(['1-0','0-1','1/2-1/2','*'].includes(raw)){if(!stack.length){save();path=[];board=new Chess();}}
  else{const san=raw.replace(/[!?]+$/,'');if(san&&san!=='...')path.push(board.move(san).san);}
 }
 if(stack.length)throw Error('Unclosed PGN variation.');
 save();if(!lines.length)throw Error('Paste a PGN containing moves.');
 return lines;
}

export function endgameType(fen){
 if(phaseOf(fen)!==2)return null;
 const pieces=fen.split(' ')[0].toLowerCase();
 for(const [piece,label] of [['q','Queen'],['r','Rook']])if(pieces.includes(piece))return label;
 if(pieces.includes('n')&&pieces.includes('b'))return 'Mixed minor-piece';
 if(pieces.includes('n'))return 'Knight';
 if(pieces.includes('b'))return 'Bishop';
 return 'Pawn';
}
function themeOf(move,evaluation,side){
 const pv=evaluation?.lines?.[0]?.pv||[];
 if(!pv.length)return 'Move choice';
 const c=new Chess(move.before);
 try{
  const token=pv[0],m=c.move({from:token.slice(0,2),to:token.slice(2,4),promotion:token[4]});
  if(c.isCheckmate())return isBackRankMate(c)?'Back-rank mating opportunity':'Mating opportunity';
  const targets=c.board().flat().filter(p=>p&&p.color!==side&&['q','r','k'].includes(p.type)&&c.attackers(p.square,side).includes(m.to));
  if(targets.length>=2)return 'Fork opportunity';
  const motif=slidingMotifs(c,side).find(a=>a.from===m.to);
  if(motif)return motif.kind==='pin'?'Pin opportunity':'Skewer opportunity';
  if(m.captured)return 'Missed capture';
  if(m.san.includes('+'))return 'Forcing check';
 }catch{}
 return phaseOf(move.before)===2?'Endgame technique':'Move choice';
}
export function snapshot(game,pgn,reviews,evals,book,identity={}){
 const rows=openingsFor(game,book), opening=rows.at(-1)?.opening;
 const moments=[];const acc={w:[],b:[]};const advantages={w:false,b:false};
 for(const [i,m] of game.moves.entries()){
  const r=reviews[i],before=evals[i],after=evals[i+1];if(!r||!before)continue;
  const sign=m.color==='w'?1:-1;
  if(Number.isFinite(r.accuracy))acc[m.color].push(r.accuracy);
  if(numeric(before.score)*sign>=3)advantages[m.color]=true;
  const missedMate=before.score.type==='mate'&&numeric(before.score)*sign>0&&after&&!(after.score.type==='mate'&&numeric(after.score)*sign>0);
  if(!errorKinds.includes(r.kind)&&r.kind!=='Brilliant'&&!missedMate)continue;
  moments.push({ply:i+1,side:m.color,kind:r.kind,played:m.san,fen:m.before,best:before.best,pv:before.lines?.[0]?.pv?.slice(0,6)||[],theme:missedMate?'Missed forced mate':themeOf(m,before,m.color),missedMate});
 }
 const date=identity.date||game.headers.UTCDate?.replaceAll('.','-')||game.headers.Date?.replaceAll('.','-')||null;
 const id=game.headers.Link||(/^https:\/\/lichess\.org\/[a-zA-Z0-9]{8}(?:$|\/)/.test(game.headers.Site)?game.headers.Site:null)||identity.id||JSON.stringify([game.white,game.black,date,game.positions[0],game.moves.map(uci)]);
 return {...identity,id,pgn,white:game.white,black:game.black,result:game.result,opening:opening?.name||'Unclassified',moves:game.moves.map(m=>m.san),endgame:endgameType(game.positions.at(-1)),moments,advantages,acc,reviewed:reviews.filter(Boolean).length,date};
}
export function sideOf(g,user){return g.white.toLowerCase()===user.toLowerCase()?'w':g.black.toLowerCase()===user.toLowerCase()?'b':null;}
export function outcome(g,side){if(g.result==='1/2-1/2')return 'Draw';if(!['1-0','0-1'].includes(g.result))return 'Unfinished';return ((g.result==='1-0')===(side==='w'))?'Win':'Loss';}
export function profileBook(games,user,side){
 const map={};let elo=0,count=0;
 for(const g of games){
  if(sideOf(g,user)!==side)continue;
  const rating=Number(g.pgn.match(new RegExp('\\['+(side==='w'?'White':'Black')+'Elo "(\\d+)"'))?.[1]);if(rating){elo+=rating;count++;}
  const board=new Chess();
  for(const san of g.moves.slice(0,20)){
   const key=normalizeFen(board.fen());let move;
   try{move=board.move(san);}catch{break;}
   if(move.color!==side)continue;
   const row=map[key]||={};const token=uci(move);row[token]=(row[token]||0)+1;
  }
 }
 return {map,rating:count?Math.round(elo/count):1500};
}
export function chooseBook(map,fen,random=Math.random){
 const entries=Object.entries(map?.[normalizeFen(fen)]||{});
 let target=random()*entries.reduce((n,[,v])=>n+v,0);
 for(const [move,count] of entries){target-=count;if(target<0)return move;}
 return null;
}
