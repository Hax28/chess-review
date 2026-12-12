import {Chess} from 'chess.js';
import {annotationPolicy,chanceLoss,expectedPoints,specialAnnotation,missedOpportunity,sacrificeCandidates,sacrificeEvidence} from './review.js';

// Preserve the initial graph evaluation. Deeper classification snapshots are per move.
// All searches reuse the selected local engine and its history-aware cache.
export async function verifyAnnotation({engine,move,before,after,previous=null,book=false,rating=1500,depth=14,beforeHistory=null,afterHistory=null,isCurrent=()=>true,enabled=true}){
 const base={before,after,depth,verified:false,searches:0};
 if(!enabled||book||!before?.score||!after?.score||!before.best||new Chess(move.before).moves().length<2||new Chess(move.after).isGameOver())return base;
 const p=annotationPolicy(rating),side=move.color;
 const pre=expectedPoints(before.score,side,rating),post=expectedPoints(after.score,side,rating);
 const plausibleOffer=pre<99&&post>=p.minimum-4&&chanceLoss(before.score,after.score,side,rating)<=p.nearBest+3&&sacrificeCandidates(move).length>0;
 const candidate=specialAnnotation(move,before,after,rating,previous)||missedOpportunity(move,before,after,rating,previous)||plausibleOffer;
 if(!candidate)return base;
 // At low depths add two plies; no automatic search deeper than 22.
 // Explicit deep single-move analysis keeps its selected depth.
 const d=Math.max(depth,Math.min(22,Math.max(16,depth+2)));
 let a=before,b=after,searches=0;
 if(!isCurrent())throw Error('Analysis cancelled');
 if(d>depth){a=await engine.analyze(move.before,d,beforeHistory);searches++;if(!isCurrent())throw Error('Analysis cancelled');b=await engine.analyze(move.after,d,afterHistory);searches++;}
 if(!isCurrent())throw Error('Analysis cancelled');
 const currentPre=expectedPoints(a.score,side,rating),currentPost=expectedPoints(b.score,side,rating);
 if(plausibleOffer&&currentPre<99&&currentPost>=p.minimum&&chanceLoss(a.score,b.score,side,rating)<=p.nearBest+1&&!sacrificeEvidence(move,a,b)){
  const existing=new Set((b.lines||[]).map(l=>l.pv?.[0]));
  const captures=sacrificeCandidates(move).filter(token=>!existing.has(token)).slice(0,3);
  if(captures.length){const extra=await engine.analyze(move.after,Math.max(14,d-2),afterHistory,captures);searches++;if(!isCurrent())throw Error('Analysis cancelled');b={...b,sacrificeLines:extra.lines||[]};}
 }
 return {before:a,after:b,depth:d,verified:searches>0,searches};
}
