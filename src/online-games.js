const recentLimit = 20;
const supportedSpeeds = 'ultraBullet,bullet,blitz,rapid,classical,correspondence';
const cache = new Map();
const cooldown = new Map();

async function request(url, accept, signal) {
 const host = new URL(url).host;
 const remaining = (cooldown.get(host) || 0) - Date.now();
 if (remaining > 0) throw Error('Rate limit reached. Try again in '+Math.ceil(remaining/1000)+' seconds.');
 const response = await fetch(url,{headers:{Accept:accept},signal,credentials:'omit'});
 if (response.status === 429) {
  const retry = Number(response.headers.get('Retry-After'));
  const seconds = Math.max(60, Number.isFinite(retry) ? retry : 0);
  cooldown.set(host,Date.now()+seconds*1000);
  throw Error('Rate limit reached. Try again in '+seconds+' seconds.');
 }
 if (response.status === 404) throw Error('Player or archive not found. Check the username and platform.');
 if (!response.ok) throw Error('The game archive is unavailable (HTTP '+response.status+'). Try again later.');
 return response;
}
async function read(url,accept,signal){
 const cached=cache.get(url);
 if(cached&&Date.now()<cached.expires)return cached.body;
 const response=await request(url,accept,signal);
 const body = await response.text();
 if (cache.size >= 8) cache.delete(cache.keys().next().value);
 cache.set(url,{body,expires:Date.now()+300000});
 return body;
}

export async function* gameBatches(platform, username, signal, limit=recentLimit) {
 const name = encodeURIComponent(username.trim().toLowerCase());
 if (platform === 'lichess') {
  const query = new URLSearchParams({...(Number.isFinite(limit)?{max:String(limit)}:{}),pgnInJson:'true',perfType:supportedSpeeds});
  const url='https://lichess.org/api/games/user/'+name+'?'+query;
  const response=await request(url,'application/x-ndjson',signal);
  const reader=response.body.getReader(),decoder=new TextDecoder();
  let pending='',batch=[];
  try{
   while(true){
    const {value,done}=await reader.read();
    pending+=decoder.decode(value,{stream:!done});
    const lines=pending.split('\n');pending=done?'':lines.pop();
    for(const line of lines){
     if(!line.trim())continue;
     const g=JSON.parse(line);
     if(g.pgn&&g.variant==='standard')batch.push({id:g.id,pgn:g.pgn,white:g.players.white.user?.name||'White',black:g.players.black.user?.name||'Black',time:g.lastMoveAt,speed:g.speed});
     if(batch.length===32){yield batch;batch=[];}
    }
    if(done)break;
   }
   if(batch.length)yield batch;
  }finally{await reader.cancel().catch(()=>{});}
  return;
 }
 const base = 'https://api.chess.com/pub/player/'+name+'/games/';
 const {archives} = JSON.parse(await read(base+'archives','application/json',signal));
 let loaded=0;
 for (const archive of [...archives].reverse()) {
  const month = archive.match(/\/(\d{4}\/\d{2})$/)?.[1];
  if (!month) continue;
  const data = JSON.parse(await read(base+month,'application/json',signal));
  const standard = data.games.filter(g=>g.rules==='chess'&&g.pgn).sort((a,b)=>b.end_time-a.end_time);
  const batch=standard.slice(0,limit-loaded).map(g=>({
   id:g.url,pgn:g.pgn,white:g.white.username,black:g.black.username,time:g.end_time*1000,speed:g.time_class
  }));
  loaded+=batch.length;
  if(batch.length)yield batch;
  if(loaded===limit)break;
 }
}

export async function recentGames(platform,username,signal,limit=recentLimit){
 const games=[];
 for await(const batch of gameBatches(platform,username,signal,limit))games.push(...batch);
 return games;
}
