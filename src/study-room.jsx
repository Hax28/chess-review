import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Chess} from 'chess.js';
import {Engine} from './engine.js';
import {parseGame,toPgn,openingsFor,uci} from './game.js';
import {reviewMove} from './review.js';
import {gameBatches} from './online-games.js';
import {RetryMove} from './study-board.jsx';
import {Repertoire} from './repertoire.jsx';
import {readHistory,writeHistory} from './study-store.js';
import {errorKinds,snapshot,sideOf,outcome,profileBook} from './study-core.js';
import {LivePlay} from './study-live.jsx';

function counts(values){const map=new Map();for(const v of values)map.set(v,(map.get(v)||0)+1);return [...map].sort((a,b)=>b[1]-a[1]);}
function Scores({games,group,user}){
 const rows=new Map();
 for(const g of games){const label=group(g);if(!label)continue;const o=outcome(g,sideOf(g,user));if(o==='Unfinished')continue;const row=rows.get(label)||{Win:0,Draw:0,Loss:0,n:0};row[o]++;row.n++;rows.set(label,row);}
 const score=r=>(r.Win+r.Draw/2)/r.n;
 return rows.size?<table><thead><tr><th>Group</th><th>W/D/L</th><th>Score</th></tr></thead><tbody>{[...rows].sort((a,b)=>score(a[1])-score(b[1])).map(([k,v])=><tr key={k}><td>{k}</td><td>{v.Win}/{v.Draw}/{v.Loss}</td><td>{Math.round(score(v)*100)}%</td></tr>)}</tbody></table>:<p>No matching finished games.</p>;
}
function Report({games,user,practice,openGame}){
 const [days,period]=useState(30),[theme,filter]=useState('');
 const moments=games.flatMap(g=>g.moments.filter(m=>m.side===sideOf(g,user)).map(m=>({...m,game:g})));
 const errors=moments.filter(m=>errorKinds.includes(m.kind)&&m.best),themes=counts(errors.map(m=>m.theme));
 const now=Date.now(),span=days*86400000;
 const dated=games.filter(g=>Number.isFinite(Date.parse(g.date)));
 function stats(from,to){const period=dated.filter(g=>Date.parse(g.date)>=from&&Date.parse(g.date)<to);const acc=period.flatMap(g=>g.acc[sideOf(g,user)]);return [period.length,period.filter(g=>outcome(g,sideOf(g,user))==='Win').length,acc.length?(acc.reduce((a,b)=>a+b,0)/acc.length).toFixed(1)+'%':'—'];}
 const playStats=games.flatMap(g=>g.moves.filter((_,i)=>(i%2===0)===(sideOf(g,user)==='w')));
 const cas=playStats.filter(m=>m==='O-O'||m==='O-O-O').length;
 const firstMoves=counts(games.map(g=>g.moves[sideOf(g,user)==='w'?0:1]).filter(Boolean)).slice(0,5);
 const hours=counts(dated.filter(g=>g.date.includes('T')).map(g=>new Date(g.date).getHours()));
 function downloadYear(){
  const year=new Date().getFullYear(),yearGames=dated.filter(g=>new Date(g.date).getFullYear()===year);
  const tally=counts(yearGames.map(g=>outcome(g,sideOf(g,user))));
  const openings=counts(yearGames.map(g=>g.opening)).slice(0,5);
  const highlights=yearGames.flatMap(g=>g.moments.filter(m=>m.kind==='Brilliant'&&m.side===sideOf(g,user)).map(m=>g.white+' vs '+g.black+' · '+Math.ceil(m.ply/2)+'. '+m.played));
  const body=[user+' · '+year+' chess year in review',yearGames.length+' imported games',...tally.map(([k,n])=>k+' · '+n),'Most played openings',...openings.map(([k,n])=>k+' · '+n),'Brilliant moves from reviewed games',...(highlights.length?highlights:['None recorded'])].join('\n');
  const href=URL.createObjectURL(new Blob([body],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=href;a.download='chess-year-'+year+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(href),1000);
 }
 const blown=games.filter(g=>g.advantages[sideOf(g,user)]&&outcome(g,sideOf(g,user))==='Loss');
 return <><h3>Training missions</h3><p>{themes.length?'Most frequent mistake: '+themes[0][0]+' ('+themes[0][1]+')':'Analyze games to find personal training positions.'}</p><label>Mistake theme <select value={theme} onChange={e=>filter(e.target.value)}><option value="">All themes</option>{themes.map(([t,n])=><option key={t} value={t}>{t} ({n})</option>)}</select></label>
 <div className="study-list">{errors.filter(m=>!theme||m.theme===theme).map(m=><button className="study-line" key={m.game.id+m.ply} onClick={()=>practice(m)}>{m.theme} · {m.game.white} vs {m.game.black} · move {Math.ceil(m.ply/2)}</button>)}</div>
 <h3>Opening weaknesses</h3><Scores games={games} group={g=>g.opening+' · '+(sideOf(g,user)==='w'?'White':'Black')} user={user}/>
 <h3>Endgame profile</h3><Scores games={games} group={g=>g.endgame} user={user}/>
 <h3>Missed mates and brilliant moves</h3><div className="study-list">{moments.filter(m=>m.missedMate||m.kind==='Brilliant').map(m=><button className="study-line" key={m.game.id+m.ply} onClick={()=>openGame(m.game.pgn,m.ply)}>{m.missedMate?'Missed mate':'Brilliant'} · {m.game.white} vs {m.game.black} · {m.played}</button>)}</div>
 <h3>Winning positions lost ({blown.length})</h3><small>Reviewed games lost after an engine advantage of at least three pawns.</small><div className="study-list">{blown.map(g=><button className="study-line" key={g.id} onClick={()=>openGame(g.pgn)}>{g.white} vs {g.black}</button>)}</div>
 <h3>Playstyle and activity</h3><p>{games.length} games · {cas} castles · {playStats.filter(m=>m.includes('x')).length} captures · {playStats.filter(m=>/[+#]/.test(m)).length} checks</p><p>Frequent first moves · {firstMoves.map(([m,n])=>m+' ('+n+')').join(', ')||'—'}</p>{hours.length>0&&<p>Most active local finish hour · {hours[0][0]}:00 ({hours[0][1]} games)</p>}
 <h3>Progress report</h3><select aria-label="Report period" value={days} onChange={e=>period(+e.target.value)}><option value={7}>7 days</option><option value={30}>30 days</option><option value={365}>Year in review</option></select>
 <table><thead><tr><th>Period</th><th>Games</th><th>Wins</th><th>Mean move accuracy</th></tr></thead><tbody>{[['Current',...stats(now-span,now+1)],['Previous',...stats(now-2*span,now-span)]].map(row=><tr key={row[0]}>{row.map((v,i)=><td key={i}>{v}</td>)}</tr>)}</tbody></table>
 <button className="btn" disabled={!dated.length} onClick={downloadYear}>Download my year in review</button><p>{dated.length} dated games · {new Set(dated.map(g=>g.date.slice(0,10))).size} active days</p></>;
}
export function StudyRoom({initial,initialPuzzle,onClose,theme,book,engineUrl,depth,game,reviews,evals,onLoad,onRival}){
 const [tab,selectTab]=useState(initial||'Repertoire'),[puzzle,practice]=useState(initialPuzzle),[all,setAll]=useState([]),[user,setUser]=useState(()=>localStorage.getItem('study-player')||''),[platform,setPlatform]=useState('chesscom'),[limit,setLimit]=useState(20),[busy,setBusy]=useState(false),[status,tell]=useState(''),[rivalSide,chooseSide]=useState('b');
 const today=new Date().toLocaleDateString('en-CA');
 const [goals,setGoals]=useState(()=>{try{return JSON.parse(localStorage.getItem('study-solved'))||{};}catch{return {};}});
 function solved(item){const key=item.fen+'|'+item.best;const next={...goals,[today]:[...new Set([...(goals[today]||[]),key])]};setGoals(next);try{localStorage.setItem('study-solved',JSON.stringify(next));}catch{tell('Practice progress could not be saved.');}}
 const dialog=useRef(null),task=useRef(null),worker=useRef(null);
 useEffect(()=>{dialog.current.showModal();readHistory().then(setAll).catch(e=>tell(e.message));return ()=>{task.current?.abort();worker.current?.close();};},[]);
 const games=useMemo(()=>all.filter(g=>(!g.platform||g.platform===platform)&&sideOf(g,user.trim())).sort((a,b)=>(b.date||'').localeCompare(a.date||'')),[all,user,platform]);
 function enter(name){setUser(name);try{localStorage.setItem('study-player',name);}catch{}}
 function stop(){task.current?.abort();worker.current?.close();}
 async function run(fn){
  if(task.current)return;const controller=new AbortController();task.current=controller;setBusy(true);
  try{await fn(controller.signal);}catch(e){tell(controller.signal.aborted?'Stopped. Completed games are saved.':e.message);}
  finally{worker.current?.close();worker.current=null;task.current=null;setBusy(false);readHistory().then(setAll).catch(e=>tell(e.message));}
 }
 async function persist(rows){await writeHistory(rows);setAll(await readHistory());}
 function importHistory(){run(async signal=>{
  tell('Loading game history…');let count=0,skipped=0;
  for await(const batch of gameBatches(platform,user.trim(),signal,limit)){
   for(let i=0;i<batch.length;i+=32){
    signal.throwIfAborted();const records=[];
    for(const g of batch.slice(i,i+32)){try{records.push(snapshot(parseGame(g.pgn),g.pgn,[],[],book||new Map(),{platform,id:g.id,date:new Date(g.time).toISOString()}));}catch{skipped++;}}
    await writeHistory(records);count+=records.length;tell(count+' games saved…');
   }
  }
  tell(count+' games imported.'+(skipped?' Skipped '+skipped+' unreadable games.':''));
 });}
 function analyze(){run(async signal=>{
  const engine=new Engine(engineUrl);worker.current=engine;
  const queue=games.filter(g=>g.reviewed<g.moves.length||g.engineUrl!==engineUrl||g.depth!==depth);
  for(const [j,record] of queue.entries()){
   const game=parseGame(record.pgn),positions=[],reviews=[],opening=openingsFor(game,book||new Map());
   for(const [i,fen] of game.positions.entries()){
    signal.throwIfAborted();tell('Game '+(j+1)+'/'+queue.length+' · position '+(i+1)+'/'+game.positions.length);
    positions.push(await engine.analyze(fen,depth,{start:game.positions[0],moves:game.moves.slice(0,i).map(uci),final:i===game.moves.length&&game.result==='1/2-1/2'}));
    if(i)reviews.push(reviewMove(game.moves[i-1],positions[i-1],positions[i],opening[i].book));
   }
   await persist([snapshot(game,record.pgn,reviews,positions,book||new Map(),{platform:record.platform,id:record.id,date:record.date,depth,engineUrl})]);
  }
  tell(queue.length+' games analyzed.');
 });}
 function openGame(pgn,index=0){onLoad(pgn,index);onClose();}
 const rival=useMemo(()=>profileBook(games,user.trim(),rivalSide),[games,user,rivalSide]);
 return <dialog ref={dialog} className="study-room" onClose={onClose} onKeyDown={e=>e.stopPropagation()}><header><h2>Study room</h2><button className="btn" onClick={onClose}>Close study</button></header>
 <nav aria-label="Study tools">{['Repertoire','Game history','Insights','Scout','Live Lichess'].map(t=><button key={t} className={'btn '+(t===tab?'primary':'')} onClick={()=>{practice(null);selectTab(t);}}>{t}</button>)}</nav>
 {puzzle?<><RetryMove key={puzzle.fen} item={puzzle} theme={theme} onSolved={solved}/><button className="btn" onClick={()=>initialPuzzle?onClose():practice(null)}>Back</button></>:tab==='Repertoire'?<Repertoire games={games} user={user.trim()} theme={theme}/>:tab==='Live Lichess'?<LivePlay theme={theme} onReview={openGame}/>:<>
 <div className="study-actions"><label>Player <input aria-label="History username" disabled={busy} value={user} onChange={e=>enter(e.target.value)} /></label><select aria-label="History platform" disabled={busy} value={platform} onChange={e=>setPlatform(e.target.value)}><option value="chesscom">Chess.com</option><option value="lichess">Lichess</option></select><select aria-label="History size" value={limit} onChange={e=>setLimit(+e.target.value)}>{[20,100,500,Infinity].map(v=><option key={v} value={v}>{v===Infinity?'Full history':v+' games'}</option>)}</select><button className="btn" disabled={busy||!user.trim()||!book} onClick={importHistory}>Import history</button></div>
 <p>{games.length} games · {games.filter(g=>g.reviewed===g.moves.length).length} fully reviewed</p>
 {tab==='Game history'?<><button className="btn" disabled={busy||!games.length||!book} onClick={analyze}>Analyze history · depth {depth}</button> <button className="btn" disabled={busy||!game.moves.length} onClick={()=>run(async()=>{const pgn=toPgn(game);await persist([snapshot(game,pgn,reviews,evals,book||new Map())]);if(!sideOf(game,user.trim()))enter(game.white);tell('Current game saved.');})}>Save current review</button>
 <div className="study-list">{games.map(g=><button className="study-line" key={g.id} onClick={()=>openGame(g.pgn)}>{g.white} vs {g.black} · {g.result} · {g.opening} · {g.reviewed}/{g.moves.length} reviewed</button>)}</div></>:tab==='Insights'?<><p>Daily practice · {Math.min(3,goals[today]?.length||0)}/3 personal positions solved</p><Report games={games} user={user.trim()} practice={practice} openGame={openGame}/></>:<><h3>Scout opponent</h3><Scores games={games} user={user.trim()} group={g=>g.opening}/><label>Rival plays <select value={rivalSide} onChange={e=>chooseSide(e.target.value)}><option value="b">Black</option><option value="w">White</option></select></label> <button className="btn" disabled={!Object.keys(rival.map).length} onClick={()=>{onRival({human:rivalSide==='w'?'b':'w',rating:rival.rating,map:rival.map,name:user.trim()});onClose();}}>Play rival · ~{rival.rating} Elo</button><p>Uses this player’s observed replies through move 10, then Stockfish.</p></>}
 </>}{busy&&<button className="btn" onClick={stop}>Stop task</button>}<p role="status">{status}</p></dialog>;
}
