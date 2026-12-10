import React,{useEffect,useMemo,useState} from 'react';
import {positionAt,branches,importLines,outcome,sideOf} from './study-core.js';
import {StudyBoard} from './study-board.jsx';
const storageKey='chess-review-repertoire-v1';
function read(){try{return JSON.parse(localStorage.getItem(storageKey))||{w:[],b:[]};}catch{return {w:[],b:[]};}}
export function Repertoire({games,user,theme}){
 const [catalog,setCatalog]=useState([]),[saved,setSaved]=useState(read),[side,setSide]=useState('w'),[path,setPath]=useState([]),[query,search]=useState(''),[page,paginate]=useState(0),[showPgn,togglePgn]=useState(false),[pgn,setPgn]=useState(''),[status,tell]=useState(''),[training,train]=useState(null),[queue,setQueue]=useState([]),[finished,setFinished]=useState(0),[retry,reload]=useState(0);
 useEffect(()=>{const c=new AbortController();fetch(import.meta.env.BASE_URL+'opening-lines.json',{signal:c.signal}).then(r=>{if(!r.ok)throw Error('Opening library unavailable.');return r.json();}).then(setCatalog).catch(e=>{if(!c.signal.aborted)tell(e.message);});return ()=>c.abort();},[retry]);
 const board=useMemo(()=>positionAt(path),[path]);
 const continuations=useMemo(()=>branches(catalog,path),[catalog,path]);
 const personal=useMemo(()=>games.filter(g=>sideOf(g,user)===side&&path.every((s,i)=>g.moves[i]===s)),[games,user,side,path]);
 const filtered=useMemo(()=>catalog.filter(l=>(l.eco+' '+l.name).toLowerCase().includes(query.toLowerCase())),[catalog,query]);
 const known=catalog.find(l=>l.moves.length===path.length&&l.moves.every((v,i)=>v===path[i]));
 function save(lines){const merged=new Map(saved[side].map(l=>[l.moves.join(' '),l]));for(const l of lines)merged.set(l.moves.join(' '),l);
 const next={...saved,[side]:[...merged.values()]};try{localStorage.setItem(storageKey,JSON.stringify(next));setSaved(next);tell('Saved on this device.');}catch{tell('Device storage is full.');}}
 function go(next){setPath(next);tell('');}
 function practice(line,remaining=[]){
  setQueue(remaining);
  const start=side==='b'?line.moves.slice(0,1):[];
  if(start.length>=line.moves.length){tell('This line has no move for your side.');return;}
  train(line);go(start);
 }
 function play(move){
  if(!training){go([...path,move.san]);return;}
  if(training.moves[path.length]!==move.san){tell('Try again. This line uses a different move.');return;}
  const next=training.moves.slice(0,path.length+2);go(next);
  if(next.length===training.moves.length){train(null);setFinished(finished+1);tell('Line complete.');}
 }
 return <section><h3>Opening repertoire</h3><label>Study side <select value={side} onChange={e=>{setSide(e.target.value);train(null);setQueue([]);go([]);}}><option value="w">White</option><option value="b">Black</option></select></label>
 <p>{training?'Training · recall the next move':known?known.eco+' · '+known.name:'Explore variations'} · {board.turn()==='w'?'White':'Black'} to move</p>
 <StudyBoard key={path.join(' ')} fen={board.fen()} theme={theme} side={side} onMove={play}/><p>{board.pgn().split('\n').at(-1)?.replace(/\s*\*$/,'')||'Starting position'}</p>
 <p role="status">{status}</p>{training?<><button className="btn" onClick={()=>tell('Next move: '+training.moves[path.length])}>Hint</button> <button className="btn" onClick={()=>{train(null);setQueue([]);}}>End drill</button></>:<>
 <div className="study-actions"><button className="btn" disabled={!path.length} onClick={()=>go(path.slice(0,-1))}>Back one move</button><button className="btn" onClick={()=>go([])}>Start position</button><button className="btn" disabled={!path.length} onClick={()=>save([{moves:path,name:known?.name||path.join(' ')}])}>Save line for {side==='w'?'White':'Black'}</button></div>
 {queue.length>0&&<button className="btn primary" onClick={()=>practice(queue[0],queue.slice(1))}>Next variation · {finished} complete, {queue.length} remaining</button>}
 <button className="btn" disabled={!continuations.size} onClick={()=>{const lines=catalog.filter(l=>l.moves.length>path.length&&path.every((m,i)=>l.moves[i]===m)&&l.moves.length>(side==='w'?0:1));if(lines.length){setFinished(0);practice(lines[0],lines.slice(1));}}}>Drill all catalog variations from here</button>
 <h4>All legal continuations</h4><div className="study-branches">{board.moves().sort((a,b)=>(continuations.get(b)||0)-(continuations.get(a)||0)).map(san=>{
 const stats=personal.filter(g=>g.moves[path.length]===san);const outcomes=stats.map(g=>outcome(g,side));return <button className="btn" key={san} onClick={()=>go([...path,san])}>{san}{continuations.has(san)&&<small>{continuations.get(san)} catalog lines</small>}{stats.length>0&&<small>{['Win','Draw','Loss'].map(r=>outcomes.filter(v=>v===r).length).join('/')} W/D/L</small>}</button>;
 })}</div>
 <details><summary>Named opening catalog ({catalog.length})</summary>{!catalog.length&&<button onClick={()=>reload(retry+1)}>Reload catalog</button>}<input aria-label="Search opening name or ECO" placeholder="Search name or ECO" value={query} onChange={e=>{search(e.target.value);paginate(0);}}/><p>{filtered.length} matches</p>{filtered.slice(page*30,(page+1)*30).map(l=><button className="study-line" key={l.eco+l.name+l.moves.join(' ')} onClick={()=>go(l.moves)}>{l.eco} · {l.name}</button>)}<button disabled={!page} onClick={()=>paginate(page-1)}>Previous</button> <button disabled={(page+1)*30>=filtered.length} onClick={()=>paginate(page+1)}>Next</button></details>
 <details open={showPgn} onToggle={e=>togglePgn(e.currentTarget.open)}><summary>Import PGN with variations</summary><textarea aria-label="Repertoire PGN" value={pgn} onChange={e=>setPgn(e.target.value)}/><button className="btn" onClick={()=>{try{save(importLines(pgn));}catch(e){tell(e.message);}}}>Import all branches</button></details>
 <h4>My {side==='w'?'White':'Black'} lines ({saved[side].length})</h4>{saved[side].map(l=><div key={l.moves.join(' ')} className="study-actions"><button className="btn" onClick={()=>go(l.moves)}>{l.name}</button><button className="btn" onClick={()=>practice(l)}>Train line</button></div>)}</>}</section>;
}
