import {sacrificeEvidence} from './review.js';
export const HIGHLIGHT_CATEGORIES=['Brilliant','Great','Sacrifice','Checkmate','Blunder','Miss','Mistake'];
export const HIGHLIGHT_DEFAULTS={categories:['Brilliant','Great','Sacrifice','Checkmate'],before:5,after:5,excluded:[],custom:null};
export function moveLabel(game,index){const m=game.moves[index];return m?m.before.split(' ')[5]+(m.color==='w'?'. ':'... ')+m.san:'—';}
// One event per ply, even when multiple categories describe it.
export function detectHighlights(game,reviews,evals=[]){
 const result=[];
 game.moves.forEach((m,index)=>{
  const r=reviews[index],kinds=[];if(['Brilliant','Great','Blunder','Miss','Mistake'].includes(r?.kind))kinds.push(r.kind);
  // Sacrifice is an engine-line candidate, not a guarantee of soundness.
  if(r?.kind==='Brilliant'||r&&r.kind!=='Book'&&evals[index]?.score&&evals[index+1]?.score&&sacrificeEvidence(m,evals[index],evals[index+1]))kinds.push('Sacrifice');
  if(m.san.includes('#'))kinds.push('Checkmate');
  if(kinds.length)result.push({index,kinds,label:moveLabel(game,index)});
 });
 return result;
}
export function normalizeClips(clips,count){
 if(!Number.isInteger(count)||count<1)return [];
 const clean=[];
 for(const c of clips||[]){
  if(!Number.isInteger(c?.from)||!Number.isInteger(c?.to)||c.from>c.to||c.to<0||c.from>=count)continue;
  clean.push({from:Math.max(0,c.from),to:Math.min(count-1,c.to)});
 }
 return clean.sort((a,b)=>a.from-b.from||a.to-b.to);
}
export function mergeClips(clips,count){
 const out=[];
 for(const c of normalizeClips(clips,count)){const last=out.at(-1);if(last&&c.from<=last.to+1)last.to=Math.max(last.to,c.to);else out.push({...c});}
 return out;
}
export function contextClip(index,before,after,count){
 if(!Number.isInteger(index)||index<0||index>=count)return null;
 const distance=v=>Math.max(0,Math.min(30,Math.trunc(Number(v)||0)));
 return {from:Math.max(0,index-distance(before)),to:Math.min(count-1,index+distance(after))};
}
export function autoClips(events,count,settings=HIGHLIGHT_DEFAULTS){
 const categories=new Set(settings.categories||[]),excluded=new Set(settings.excluded||[]);
 return mergeClips(events.filter(e=>!excluded.has(e.index)&&e.kinds.some(k=>categories.has(k))).map(e=>contextClip(e.index,settings.before,settings.after,count)),count);
}
export function selectedClips(events,count,settings=HIGHLIGHT_DEFAULTS){return settings.custom===null?autoClips(events,count,settings):mergeClips(settings.custom,count);}
