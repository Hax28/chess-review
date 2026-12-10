import React,{useEffect,useRef,useState} from 'react';
import {Chess} from 'chess.js';
import {StudyBoard} from './study-board.jsx';

const host='https://lichess.org',client='chess-review-studio';
const redirect=()=>location.origin+location.pathname;
const encode=bytes=>btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
const random=()=>encode(crypto.getRandomValues(new Uint8Array(32)));
async function authorize(){
 const verifier=random(),state=random();
 const challenge=encode(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))));
 sessionStorage.setItem('study-oauth',JSON.stringify({verifier,state}));
 const query=new URLSearchParams({client_id:client,redirect_uri:redirect(),response_type:'code',code_challenge:challenge,code_challenge_method:'S256',state,scope:'board:play'});
 location.assign(host+'/oauth?'+query);
}
async function api(path,token,extra={}){
 const response=await fetch(host+path,{...extra,headers:{Authorization:'Bearer '+token,...extra.headers}});
 if(!response.ok)throw Error('Lichess returned '+response.status+'. '+(response.status===401?'Reconnect your account.':response.status===429?'Wait one minute before retrying.':'Please retry.'));
 return response;
}
export function LivePlay({theme,onReview}){
 const [token,connect]=useState(()=>sessionStorage.getItem('study-lichess-token')||''),[list,setList]=useState([]),[active,join]=useState(null),[position,update]=useState(null),[msg,tell]=useState(''),[sending,send]=useState(false),[retry,reload]=useState(0);
 const sendingRef=useRef(false);
 useEffect(()=>{
  const q=new URLSearchParams(location.search);
  if(!q.has('state')||!sessionStorage.getItem('study-oauth'))return;
  const saved=JSON.parse(sessionStorage.getItem('study-oauth'));
  sessionStorage.removeItem('study-oauth');history.replaceState(null,'',redirect());
  if(saved.state!==q.get('state')||!q.get('code')){tell('Lichess connection was cancelled or expired.');return;}
  fetch(host+'/api/token',{method:'POST',body:new URLSearchParams({grant_type:'authorization_code',client_id:client,code:q.get('code'),redirect_uri:redirect(),code_verifier:saved.verifier})}).then(async r=>{if(!r.ok)throw Error('Authorization failed. Reconnect to Lichess.');const data=await r.json();sessionStorage.setItem('study-lichess-token',data.access_token);connect(data.access_token);}).catch(e=>tell(e.message));
 },[]);
 useEffect(()=>{if(!token||active)return;const c=new AbortController();api('/api/account/playing',token,{signal:c.signal}).then(r=>r.json()).then(data=>setList(data.nowPlaying.filter(g=>g.variant.key==='standard'&&g.isMyTurn!==undefined))).catch(e=>{if(!c.signal.aborted)tell(e.message);});return ()=>c.abort();},[token,active,retry]);
 useEffect(()=>{
  if(!active)return;const c=new AbortController();update(null);tell('Connecting to game…');
  (async()=>{
   const response=await api('/api/board/game/stream/'+active.gameId,token,{signal:c.signal});
   const reader=response.body.getReader(),decoder=new TextDecoder();let pending='',full=null,ended=false;
   while(!ended){
    const {value,done}=await reader.read();if(done)break;
    pending+=decoder.decode(value,{stream:true});const lines=pending.split('\n');pending=lines.pop();
    for(const line of lines){if(!line.trim())continue;const event=JSON.parse(line);
     if(event.type==='gameFull')full=event;
     const state=event.type==='gameFull'?event.state:event.type==='gameState'?event:null;
     if(!state||!full)continue;
     const board=new Chess(full.initialFen==='startpos'?undefined:full.initialFen);
     for(const move of state.moves.trim().split(/\s+/).filter(Boolean))board.move({from:move.slice(0,2),to:move.slice(2,4),promotion:move[4]});
     ended=!['started','created'].includes(state.status);
     const result=state.winner==='white'?'1-0':state.winner==='black'?'0-1':['draw','stalemate'].includes(state.status)?'1/2-1/2':'*';
     board.setHeader('White',full.white.name||'White');board.setHeader('Black',full.black.name||'Black');board.setHeader('Result',result);
     update({fen:board.fen(),pgn:board.pgn(),ended,plies:board.history().length,white:state.wtime,black:state.btime});
     sendingRef.current=false;send(false);tell(ended?'Game ended · '+state.status:board.turn()===active.color[0]?'Your turn':'Opponent’s turn');
    }
   }
   if(!ended&&!c.signal.aborted)tell('Stream closed. Reconnect to refresh the board.');
  })().catch(e=>{if(!c.signal.aborted)tell(e.message);});
  return ()=>c.abort();
 },[active,token,retry]);
 async function play(m){if(sendingRef.current)return;sendingRef.current=true;send(true);try{await api('/api/board/game/'+active.gameId+'/move/'+m.from+m.to+(m.promotion||''),token,{method:'POST'});}catch(e){sendingRef.current=false;send(false);tell(e.message);}}
 return <section><h3>Live Lichess</h3>{!token?<button className="btn" onClick={()=>authorize().catch(e=>tell(e.message))}>Connect Lichess</button>:active?<><p>{active.color} vs {active.opponent?.username}</p>{position&&<><StudyBoard key={position.fen} fen={position.fen} side={active.color[0]} theme={theme} onMove={!sending&&!position.ended&&new Chess(position.fen).turn()===active.color[0]?play:null}/><p>Clock at last update · White {Math.ceil(position.white/1000)}s · Black {Math.ceil(position.black/1000)}s</p>{position.ended&&position.plies>0&&<button className="btn" onClick={()=>onReview(position.pgn)}>Review completed game</button>}</>}<button className="btn" onClick={()=>reload(retry+1)}>Reconnect</button> <button className="btn" onClick={()=>join(null)}>Game list</button></>:<>
 <a className="btn" href="https://lichess.org/lobby" target="_blank" rel="noreferrer">Find a game on Lichess</a> <button className="btn" onClick={()=>reload(retry+1)}>Refresh active games</button><p>Pair a standard rapid or classical game, then open it here.</p>{list.map(g=><button className="study-line" key={g.gameId} onClick={()=>join(g)}>Play {g.color} vs {g.opponent?.username}</button>)}<button onClick={()=>{sessionStorage.removeItem('study-lichess-token');connect('');setList([]);}}>Disconnect locally</button></>}<p role="status">{msg}</p></section>;
}
