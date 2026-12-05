import {Chess} from 'chess.js';
import {terminal} from './game.js';
import {analysisCache} from './analysis-cache.js';
export function parseInfo(line,turn){if(!line.startsWith('info ')||/\b(upperbound|lowerbound)\b/.test(line))return null;const depth=line.match(/\bdepth (\d+)/),score=line.match(/\bscore (cp|mate) (-?\d+)/),pv=line.match(/\bpv (.+)$/),multi=line.match(/\bmultipv (\d+)/);if(!depth||!score||!pv)return null;const raw=Number(score[2]);return {depth:+depth[1],rank:multi?+multi[1]:1,score:{type:score[1],value:raw*(turn==='w'?1:-1)},pv:pv[1].trim().split(/\s+/)};}
export class Engine {
 constructor(url,WorkerType=Worker){this.url=url;this.cacheEnabled=typeof Worker!=='undefined'&&WorkerType===Worker;this.worker=new WorkerType(url);this.dead=false;this.options=new Map();this.pending=null;this.tail=Promise.resolve();this.worker.onmessage=e=>{for(const line of String(e.data).split(/\r?\n/))this.pending?.onLine(line.trim());};this.worker.onerror=e=>this.close(new Error(`Stockfish failed to load: ${e.message||'check WASM assets and browser support'}`));this.ready=this.init();this.ready.catch(()=>{});}
 command(text){if(this.dead)throw Error('Engine closed');this.worker.postMessage(text);}
 wait(send,handler,ms=30000){if(this.dead)return Promise.reject(Error('Engine closed'));if(this.pending)return Promise.reject(Error('Concurrent UCI command'));return new Promise((resolve,reject)=>{const finish=(error,value)=>{clearTimeout(timer);this.pending=null;error?reject(error):resolve(value);};const timer=setTimeout(()=>this.close(Error('Stockfish timed out. Try a lower depth.')),ms);this.pending={reject:e=>finish(e),onLine:line=>{try{const result=handler(line);if(result!==undefined)finish(null,result);}catch(e){this.close(e);}}};try{send();}catch(e){this.close(e);}});}
 async init(){await this.wait(()=>this.command('uci'),l=>{const opt=l.match(/^option name (.+?) type (\S+)(.*)$/);if(opt){const min=opt[3].match(/\bmin (-?\d+)/),max=opt[3].match(/\bmax (-?\d+)/);this.options.set(opt[1],{type:opt[2],min:min?+min[1]:null,max:max?+max[1]:null});}return l==='uciok'?true:undefined;});this.command('setoption name MultiPV value 3');this.command('setoption name Hash value 32');await this.wait(()=>this.command('isready'),l=>l==='readyok'?true:undefined);}
 analyze(fen,depth,history=null,searchMoves=[]){const task=this.tail.then(async()=>{await this.ready;if(this.dead)throw Error('Engine closed');const key=analysisCache.key(this.url,fen,depth,history,searchMoves),cached=this.cacheEnabled?analysisCache.get(key):null;if(cached)return cached;const end=terminal(fen);if(end)return end;if(history?.final){const replay=new Chess(history.start);for(const token of history.moves)replay.move({from:token.slice(0,2),to:token.slice(2,4),promotion:token[4]});if(replay.isThreefoldRepetition()&&history.final)return {score:{type:'cp',value:0},lines:[],best:null};}const turn=new Chess(fen).turn();const lines=new Map();const best=await this.wait(()=>{this.command(history?`position fen ${history.start}${history.moves.length?' moves '+history.moves.join(' '):''}`:`position fen ${fen}`);this.command(`go depth ${depth}${searchMoves.length?' searchmoves '+searchMoves.join(' '):''}`);},line=>{const item=parseInfo(line,turn);if(item&&(!lines.has(item.rank)||lines.get(item.rank).depth<=item.depth))lines.set(item.rank,item);if(line.startsWith('bestmove '))return line.split(' ')[1];},300000);const result=[...lines.values()].sort((a,b)=>a.rank-b.rank);if(!result.length)throw Error('No complete engine evaluation received.');const evaluated={best:best==='(none)'||best==='0000'?null:best,score:result[0].score,lines:result};if(this.cacheEnabled)analysisCache.set(key,evaluated);return evaluated;});this.tail=task.catch(()=>{});return task;}
 // Separate worker instance for play: strength limits never affect review engines.
 botMove(fen,rating,history=null,random=Math.random){const task=this.tail.then(async()=>{
  await this.ready;if(this.dead)throw Error('Engine closed');
  const c=history?new Chess(history.start):new Chess(fen);if(history)for(const token of history.moves)c.move({from:token.slice(0,2),to:token.slice(2,4),promotion:token[4]});
  if(c.isGameOver())return null;
  const legal=c.moves({verbose:true}),token=m=>m.from+m.to+(m.promotion||'');if(legal.length===1)return token(legal[0]);
  const elo=this.options.get('UCI_Elo'),supports=this.options.has('UCI_LimitStrength')&&elo?.min!=null&&elo?.max!=null;
  const requested=Math.max(300,Math.min(3200,Math.round(Number(rating)||1500))),floor=supports?elo.min:1350;
  // Below native minimum, blend the weakest setting with occasional legal beginner errors.
  if(requested<floor&&random()<Math.min(.80,(floor-requested)/Math.max(1,floor-300)*.80))return token(legal[Math.min(legal.length-1,Math.floor(random()*legal.length))]);
  this.command('setoption name MultiPV value 1');
  if(supports){this.command('setoption name UCI_LimitStrength value true');this.command('setoption name UCI_Elo value '+Math.max(elo.min,Math.min(elo.max,requested)));}
  else if(this.options.has('Skill Level'))this.command('setoption name Skill Level value '+Math.max(0,Math.min(20,Math.round((requested-floor)/(3200-floor)*20))));
  await this.wait(()=>this.command('isready'),l=>l==='readyok'?true:undefined);
  const ms=requested<1000?180:requested<1800?350:requested<2400?650:1200;
  const best=await this.wait(()=>{this.command(history?`position fen ${history.start}${history.moves.length?' moves '+history.moves.join(' '):''}`:`position fen ${fen}`);this.command('go movetime '+ms);},l=>l.startsWith('bestmove ')?l.split(' ')[1]:undefined,30000);
  if(!legal.some(m=>token(m)===best))throw Error('Bot returned an illegal or missing move. Retry the bot turn.');return best;
 });this.tail=task.catch(()=>{});return task;}
 close(reason=Error('Analysis cancelled')){if(this.dead)return;this.dead=true;this.pending?.reject(reason);this.worker.terminate();}
}
