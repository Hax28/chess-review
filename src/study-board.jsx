import React,{useState} from 'react';
import {Chess} from 'chess.js';
import {pieceUrl} from './pieces.js';

export function StudyBoard({fen,side='w',onMove,hint,theme='classic'}){
 const [source,select]=useState(null),[promotion,promote]=useState(null);
 const board=new Chess(fen);
 const squares=board.board().flat().map((_,i)=>'abcdefgh'[i%8]+(8-Math.floor(i/8)));
 if(side==='b')squares.reverse();
 function play(move){select(null);promote(null);onMove?.(move);}
 function tap(sq){
  if(!onMove||promotion)return;
  const moves=source?board.moves({square:source,verbose:true}).filter(m=>m.to===sq):[];
  if(moves.length>1){promote(moves);return;}
  if(moves[0]){play(moves[0]);return;}
  select(board.get(sq)?.color===board.turn()&&sq!==source?sq:null);
 }
 return <><div className="study-board" aria-label="Practice board">{squares.map(sq=>{
 const p=board.get(sq);return <button key={sq} type="button" aria-label={sq} data-square={sq} className={board.squareColor(sq)+(sq===source||sq===hint?' marked':'')} onClick={()=>tap(sq)}>{p&&<img alt={p.color+p.type} src={pieceUrl(p.color+p.type.toUpperCase(),theme)}/>}<small>{sq}</small></button>;
 })}</div>{promotion&&<div>{promotion.map(m=><button className="btn" key={m.promotion} onClick={()=>play(m)}>{m.san}</button>)}<button className="btn" onClick={()=>promote(null)}>Cancel</button></div>}</>;
}
export function RetryMove({item,theme,onSolved}){
 const [hint,setHint]=useState(false),[done,finish]=useState(false),[msg,message]=useState('');
 const board=new Chess(item.fen);
 const best=item.best;
 const winning=board.moves({verbose:true}).find(m=>m.from+m.to+(m.promotion||'')===best);
 if(!winning)return <p>No saved engine line for this position.</p>;
 function attempt(move){
  if(move.san===winning.san){finish(true);message('Correct · '+move.san);onSolved?.(item);}
  else message(move.san+' is legal. Try the engine’s top move.');
 }
 let line='';if(done){const replay=new Chess(item.fen);for(const token of item.pv||[]){try{line+=' '+replay.move({from:token.slice(0,2),to:token.slice(2,4),promotion:token[4]}).san;}catch{break;}}}
 return <section><h3>Practice my mistake</h3><p>{board.turn()==='w'?'White':'Black'} to move · Find the best move.</p><StudyBoard key={done?'answer':'try'} fen={done?winning.after:item.fen} side={board.turn()} theme={theme} hint={hint&&!done?winning.from:null} onMove={done?null:attempt}/><p role="status">{msg}</p>{done?<p>Engine line {line||winning.san}</p>:<><button className="btn" onClick={()=>setHint(true)}>Hint</button> <button className="btn" onClick={()=>{finish(true);message('Best move · '+winning.san);}}>Show solution</button></>}</section>;
}
