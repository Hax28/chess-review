const recentLimit = 20;
const supportedSpeeds = 'ultraBullet,bullet,blitz,rapid,classical,correspondence';
const cache = new Map();
const cooldown = new Map();

async function read(url, accept, signal) {
 const cached = cache.get(url);
 if (cached && Date.now() < cached.expires) return cached.body;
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
 const body = await response.text();
 if (cache.size >= 8) cache.delete(cache.keys().next().value);
 cache.set(url,{body,expires:Date.now()+300000});
 return body;
}

export async function recentGames(platform, username, signal) {
 const name = encodeURIComponent(username.trim().toLowerCase());
 if (platform === 'lichess') {
  const query = new URLSearchParams({max:String(recentLimit),pgnInJson:'true',perfType:supportedSpeeds});
  const text = await read('https://lichess.org/api/games/user/'+name+'?'+query,'application/x-ndjson',signal);
  return text.split(/\r?\n/).filter(line=>line.trim()).map(line=>JSON.parse(line)).filter(g=>g.pgn&&g.variant==='standard').map(g=>({
   id:g.id, pgn:g.pgn, white:g.players.white.user?.name||'White', black:g.players.black.user?.name||'Black', time:g.lastMoveAt, speed:g.speed
  }));
 }
 const base = 'https://api.chess.com/pub/player/'+name+'/games/';
 const {archives} = JSON.parse(await read(base+'archives','application/json',signal));
 const games = [];
 for (const archive of [...archives].reverse()) {
  const month = archive.match(/\/(\d{4}\/\d{2})$/)?.[1];
  if (!month) continue;
  const data = JSON.parse(await read(base+month,'application/json',signal));
  const standard = data.games.filter(g=>g.rules==='chess'&&g.pgn).sort((a,b)=>b.end_time-a.end_time);
  games.push(...standard.slice(0,recentLimit-games.length).map(g=>({
   id:g.url,pgn:g.pgn,white:g.white.username,black:g.black.username,time:g.end_time*1000,speed:g.time_class
  })));
  if (games.length===recentLimit) break;
 }
 return games;
}
