import { Chess, validateFen } from 'chess.js';
export const SAMPLE=`[Event "Opera Game"]
[Site "Paris"]
[Date "1858.??.??"]
[White "Paul Morphy"]
[Black "Duke of Brunswick & Count Isouard"]
[Result "1-0"]
[ECO "C41"]
[Opening "Philidor Defense"]

1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`;
export const normalizeFen=fen=>fen.split(' ').slice(0,4).join(' ');
export const uci=m=>m.from+m.to+(m.promotion||'');
export function parseGame(pgn){if(!pgn.trim())throw Error('Paste a PGN or load the sample game first.');const c=new Chess();try{c.loadPgn(pgn.trim());}catch(e){throw Error(`Invalid PGN: ${e.message}`);}const moves=c.history({verbose:true});if(!moves.length)throw Error('The PGN does not contain any legal moves.');const headers=c.getHeaders();return {headers,moves,positions:[moves[0].before,...moves.map(m=>m.after)],white:headers.White||'White',black:headers.Black||'Black',result:headers.Result||'*'};}
export async function loadBook(){const r=await fetch(`${import.meta.env.BASE_URL}openings.json`);if(!r.ok)throw Error('Opening database unavailable. Run npm run assets.');const data=await r.json();const map=new Map();for(const row of data){const key=normalizeFen(row.fen);if(!map.has(key)||map.get(key).ply<row.ply)map.set(key,row);}return map;}
export function openingsFor(game,book){let current=null;return game.positions.map((fen,i)=>{const hit=i?book.get(normalizeFen(fen)):null;if(hit)current=hit;const fallback=game.headers.ECO||game.headers.Opening?{eco:game.headers.ECO||'—',name:game.headers.Opening||'Opening from PGN',source:'PGN'}:null;return {opening:current||fallback,book:!!hit};});}
export function sanLine(fen,pv){const c=new Chess(fen);const out=[];for(const token of pv||[]){try{const n=Number(c.fen().split(' ')[5]),side=c.turn();const m=c.move({from:token.slice(0,2),to:token.slice(2,4),promotion:token[4]});out.push(`${side==='w'?`${n}. `:out.length?'':`${n}... `}${m.san}`);}catch{break;}}return out.join(' ');}
export function terminal(fen){const c=new Chess(fen);if(c.isCheckmate())return {score:{type:'mate',value:0,winner:c.turn()==='w'?'b':'w'},lines:[],best:null};if(c.isDraw())return {score:{type:'cp',value:0},lines:[],best:null};return null;}

export function freshGame(){const c=new Chess();return {headers:{Event:'Manual game'},moves:[],positions:[c.fen()],white:'White',black:'Black',result:'*'};}
export function replayPosition(game,index=game.moves.length){const c=new Chess(game.positions[0]);for(const m of game.moves.slice(0,index))c.move({from:m.from,to:m.to,...(m.promotion?{promotion:m.promotion}:{})});return c;}
export function branchGame(game,index,move=null){const c=replayPosition(game,index);if(move){if(c.isGameOver())throw Error('This position has ended. Go back or start a new game.');c.move(move);}const moves=c.history({verbose:true}),headers={...game.headers,Event:'Manual analysis'};delete headers.ECO;delete headers.Opening;delete headers.Result;const result=c.isCheckmate()?(c.turn()==='w'?'0-1':'1-0'):c.isDraw()?'1/2-1/2':'*';return {...game,headers,result,moves,positions:[game.positions[0],...moves.map(m=>m.after)]};}
export function toPgn(game){const c=replayPosition(game);for(const [key,val] of Object.entries({...game.headers,White:game.white,Black:game.black,Result:game.result})){if(typeof val==='string'&&!['SetUp','FEN'].includes(key))c.setHeader(key,val);}if(game.positions[0]!==START_FEN){c.setHeader('SetUp','1');c.setHeader('FEN',game.positions[0]);}return c.pgn();}

// Queued moves are revalidated only after the opposing move has occurred.
export function applyPremove(game,queued){if(!queued)return null;const c=replayPosition(game);if(c.isGameOver()||c.turn()!==queued.color||c.get(queued.from)?.color!==queued.color||(queued.piece&&c.get(queued.from)?.type!==queued.piece))return null;const moves=c.moves({square:queued.from,verbose:true}).filter(m=>m.to===queued.to);const m=moves.find(m=>!m.promotion||m.promotion===(queued.promotion||'q'));if(!m)return null;return branchGame(game,game.moves.length,{from:m.from,to:m.to,...(m.promotion?{promotion:m.promotion}:{})});}

// Multi-premove has no fixed move-count limit.
// Project own pieces through queued moves, without inventing opponent replies.
// This is a selection aid, not a legal chess position.
export function projectPremoveBoard(position,queue,side){
 const draft=decodePosition(position.fen()),pieces={...draft.pieces},own=p=>p&&(side==='w'?p===p.toUpperCase():p===p.toLowerCase());
 for(const q of queue){
  const p=pieces[q.from];if(q.color!==side||!own(p)||q.from===q.to)break;
  const type=p.toLowerCase();delete pieces[q.from];
  pieces[q.to]=type==='p'&&/[18]$/.test(q.to)?(side==='w'?(q.promotion||'q').toUpperCase():q.promotion||'q'):p;
  if(type==='k'&&q.from[1]===q.to[1]&&Math.abs(q.from.charCodeAt(0)-q.to.charCodeAt(0))===2){const rank=q.from[1],short=q.to[0]>q.from[0],rf=(short?'h':'a')+rank,rt=(short?'f':'d')+rank;if(own(pieces[rf])&&pieces[rf].toLowerCase()==='r'){pieces[rt]=pieces[rf];delete pieces[rf];}}
 }
 return {...draft,pieces};
}
export function projectPremovePieces(position,queue,side){
 return new Map(Object.entries(projectPremoveBoard(position,queue,side).pieces).filter(([,p])=>side==='w'?p===p.toUpperCase():p===p.toLowerCase()).map(([sq,p])=>[sq,p.toLowerCase()]));
}
// React chessboard consumes placement only; this preview may be illegal as a real FEN.
export function premovePreviewFen(position,queue,side){return encodePosition(projectPremoveBoard(position,queue,side));}
export function advancePremoveQueue(game,queue){if(!queue.length)return {game,remaining:[],played:false,cancelled:false};const next=applyPremove(game,queue[0]);if(!next)return {game,remaining:[],played:false,cancelled:true};return {game:next,remaining:next.result==='*'?queue.slice(1):[],played:true,cancelled:false};}

export const START_FEN=new Chess().fen();
export const EMPTY_FEN='8/8/8/8/8/8/8/8 w - - 0 1';
export function decodePosition(fen){
 const fields=fen.trim().split(/\s+/),rows=fields[0].split('/'),pieces={};
 if(rows.length!==8)throw Error('FEN must have eight ranks.');
 rows.forEach((row,i)=>{let file=0;for(const p of row){if(/[1-8]/.test(p)){file+=Number(p);}else if(/[prnbqkPRNBQK]/.test(p)&&file<8){pieces['abcdefgh'[file]+(8-i)]=p;file++;}else throw Error('Invalid FEN piece.');}if(file!==8)throw Error('Each rank needs eight squares.');});
 return {pieces,turn:fields[1]||'w',castling:fields[2]||'-',ep:fields[3]||'-',half:fields[4]??'0',full:fields[5]??'1'};
}
export function encodePosition(d){
 const rows=[];for(let rank=8;rank>=1;rank--){let row='',empty=0;for(const file of 'abcdefgh'){const p=d.pieces[file+rank];if(p){if(empty)row+=empty;empty=0;row+=p;}else empty++;}if(empty)row+=empty;rows.push(row);}
 return [rows.join('/'),d.turn,d.castling||'-',d.ep||'-',d.half,d.full].join(' ');
}
export function validatePosition(fen){
 const raw=fen.trim().replace(/\s+/g,' ');if(raw.split(' ').length!==6)throw Error('Enter a complete FEN with all six fields.');
 const check=validateFen(raw);if(!check.ok)throw Error(check.error||'Invalid FEN.');
 const d=decodePosition(raw),c=new Chess(raw),other=d.turn==='w'?'b':'w',pieces=c.board().flat().filter(Boolean);
 const opposingKing=pieces.find(p=>p.type==='k'&&p.color===other);
 if(!opposingKing||c.isAttacked(opposingKing.square,d.turn))throw Error('Invalid position: the side not to move cannot be in check.');
 for(const side of ['w','b']){const own=pieces.filter(p=>p.color===side);if(own.length>16||own.filter(p=>p.type==='p').length>8)throw Error('Too many pieces or pawns for one side.');}
 for(const [right,k,r,side] of [['K','e1','h1','w'],['Q','e1','a1','w'],['k','e8','h8','b'],['q','e8','a8','b']])if(d.castling.includes(right)&&(c.get(k)?.type!=='k'||c.get(k)?.color!==side||c.get(r)?.type!=='r'||c.get(r)?.color!==side))throw Error('Castling rights require the correct king and rook on their starting squares.');
 if(d.ep!=='-'){const file=d.ep[0],rank=d.turn==='w'?5:4,origin=d.turn==='w'?7:2;if(c.get(d.ep)||c.get(file+origin)||c.get(file+rank)?.type!=='p'||c.get(file+rank)?.color!==other)throw Error('Invalid en passant target for the previous pawn move.');}
 return raw;
}
export function gameFromFen(fen){const valid=validatePosition(fen),c=new Chess(valid);const result=c.isCheckmate()?(c.turn()==='w'?'0-1':'1-0'):c.isDraw()?'1/2-1/2':'*';return {headers:{Event:'Custom position',SetUp:'1',FEN:valid},moves:[],positions:[valid],white:'White',black:'Black',result};}
export function shouldCancelPremoves({queue,selected,preselect,occupied,projectedPiece}){return queue.length>0&&!selected&&!preselect&&!occupied&&!projectedPiece;}

 // Premove geometry allows speculative captures, including a recapture onto a
 // square occupied by a friendly piece. Actual legality is checked on execution.
 export function canQueuePremove(pieces,from,to,side,castling='KQkq'){
  if(!/^[a-h][1-8]$/.test(from||'')||! /^[a-h][1-8]$/.test(to||'')||from===to)return false;
  const p=pieces.get(from);if(!p)return false;
  const dx=to.charCodeAt(0)-from.charCodeAt(0),dy=Number(to[1])-Number(from[1]),x=Math.abs(dx),y=Math.abs(dy),forward=side==='w'?1:-1,home=side==='w'?'1':'8';
  if(p==='p')return (x===1&&dy===forward)||(x===0&&!pieces.has(to)&&(dy===forward||(dy===2*forward&&from[1]===(side==='w'?'2':'7')&&!pieces.has(from[0]+(Number(from[1])+forward)))));
  if(p==='n')return x*y===2;
  if(p==='k'){if(Math.max(x,y)===1)return true;if(from!=='e'+home||dy!==0||x!==2)return false;const right=side==='w'?(dx>0?'K':'Q'):(dx>0?'k':'q');return castling.includes(right)&&pieces.get((dx>0?'h':'a')+home)==='r';}
  if(!((p==='b'&&x===y)||(p==='r'&&(!x||!y))||(p==='q'&&(x===y||!x||!y))))return false;
  // Own intervening pieces cannot be jumped. Enemy pieces might move before execution.
  for(let i=1;i<Math.max(x,y);i++){const sq=String.fromCharCode(from.charCodeAt(0)+Math.sign(dx)*i)+(Number(from[1])+Math.sign(dy)*i);if(pieces.has(sq))return false;}return true;
 }

 // A new destination on an already moved real piece replaces the whole queue.
 // A projected destination remains a valid source for continuing a chain.
 export function planPremove({position,queue,from,to,side,multi=true,promotion='q',correction=false}){
  const actual=projectPremovePieces(position,[],side),projected=projectPremovePieces(position,multi?queue:[],side);
  const revising=correction||(!projected.has(from)&&actual.has(from)&&queue.some(q=>q.from===from));
  const repeated=(revising||!multi)&&queue.some(q=>q.from===from&&q.to===to);
  if(repeated)return {queue:[],status:'cancelled'};
  const prior=multi&&!revising?queue:[],map=projectPremovePieces(position,prior,side);
  if(!canQueuePremove(map,from,to,side,position.fen().split(' ')[2]))return {queue,status:'invalid'};
  return {queue:[...prior,{from,to,color:side,piece:map.get(from),promotion}],status:revising||(!multi&&queue.length)?'replaced':'queued'};
 }
 // Use the displayed position for hit-testing; actual origins remain explicit
 // correction handles only when the projected square is empty.
 export function premoveTapAction({queue,selected,preselect,occupied,projected,actual=projected,square,enabled,waiting,multi,side,castling,correction=false}){
  if(!enabled||!waiting)return 'normal';
  const map=correction?actual:projected;
  const original=actual.has(square)&&queue.some(q=>q.from===square)&&(!multi||!projected.has(square));
  if(selected)return 'normal';
  if(preselect){
   if(preselect===square)return correction?'cancel':'deselect';
   if((correction||!multi)&&queue.some(q=>q.from===preselect&&q.to===square))return 'cancel';
   if(canQueuePremove(map,preselect,square,side,castling))return 'queue';
   if(original)return 'correct-select';
   if(correction&&actual.has(square))return 'correct-select';
   if(!correction&&projected.has(square))return 'select';
   // Invalid empty-square tap is a deliberate cancel; occupied invalid
   // destinations only reset selection, preserving the valid existing queue.
   return !occupied?'cancel':'invalid';
  }
  if(original)return 'correct-select';
  if(projected.has(square))return 'select';
  if(queue.length&&!occupied)return 'cancel';
  return 'normal';
 }
