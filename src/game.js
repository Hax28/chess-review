import { Chess } from 'chess.js';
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
