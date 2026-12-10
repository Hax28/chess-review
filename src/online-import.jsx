import React,{useEffect,useRef,useState} from 'react';
import {recentGames} from './online-games.js';

export function OnlineImport({onLoad,error,setError}) {
 const [platform,setPlatform]=useState('chesscom');
 const [username,setUsername]=useState('');
 const [games,setGames]=useState(null);
 const [busy,setBusy]=useState(false);
 const request=useRef(null);
 useEffect(()=>()=>request.current?.abort(),[]);
 function reset(){
  request.current?.abort(); request.current=null;
  setGames(null); setBusy(false); setError('');
 }
 async function search(event){
  event.preventDefault();
  if (!username.trim() || busy) return;
  reset();
  const controller=new AbortController();
  request.current=controller; setBusy(true);
  try {
   const result=await recentGames(platform,username,controller.signal);
   if (!controller.signal.aborted) setGames(result);
  } catch(e) {
   if (!controller.signal.aborted) setError(e.message==='Failed to fetch'?'Could not reach the game archive. Check your connection and try again.':e.message);
  } finally {
   if (request.current===controller) setBusy(false);
  }
 }
 return <div className="online-import">
  <form onSubmit={search}>
   <label>Platform<select aria-label="Platform" value={platform} onChange={e=>{reset();setPlatform(e.target.value);}}><option value="chesscom">Chess.com</option><option value="lichess">Lichess</option></select></label>
   <label>Player username<input value={username} autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={80} onChange={e=>{reset();setUsername(e.target.value);}} required/></label>
   <button className="btn primary" disabled={busy||!username.trim()}>{busy?'Loading…':'Find games'}</button>
  </form>
  {error&&<p className="alert" role="alert">{error}</p>}
  {games&&<p role="status">{games.length?'Recent standard games · '+games.length:'No completed standard games found.'}</p>}
  {games?.length>0&&<ul>{games.map(g=><li key={g.id}><button className="btn" onClick={()=>onLoad(g.pgn)}><strong>{g.white} vs {g.black}</strong><small>{new Date(g.time).toLocaleDateString()} · {g.speed} · Open game</small></button></li>)}</ul>}
  {platform==='chesscom'&&<small className="muted">Chess Review Studio is independent and is not affiliated with Chess.com.</small>}
 </div>;
}
