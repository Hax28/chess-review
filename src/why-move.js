import {Chess} from 'chess.js';
import {uci} from './game.js';
import {evalText,numeric,sacrificeEvidence} from './review.js';
import {threatLine} from './threats.js';
export const EXPLAINABLE=['Brilliant','Great','Best','Excellent','Blunder','Miss','Mistake','Inaccuracy'];
const errorKinds=['Blunder','Miss','Mistake','Inaccuracy'];
const value={p:1,n:3,b:3,r:5,q:9,k:0};
const material=(fen,side)=>new Chess(fen).board().flat().filter(Boolean).reduce((sum,p)=>sum+value[p.type]*(p.color===side?1:-1),0);
export function whySummary(move,review,before,after){
 const kind=review.kind,played=uci(move),best=before?.best,loss=Number(review.points)||0;
 const evidence=before?.score&&after?.score&&kind==='Brilliant'?sacrificeEvidence(move,before,after):null;
 const alt=(before?.lines||[]).find(l=>l.pv?.[0]!==played&&l.score);
 const gap=alt&&before?.score?(numeric(before.score)-numeric(alt.score))*(move.color==='w'?1:-1):null;
 const reason=kind==='Brilliant'?(evidence?'The engine-supported line accepts a material investment of about '+evidence.amount+' pawn units while the position retains compensation. Watch how the continuation develops.':'The saved review flags a sound sacrifice. The available lines may not show the full sacrifice evidence; this is a heuristic classification.') : kind==='Great'?(gap!=null&&gap>0?'A critical choice: an alternative is about '+gap.toFixed(2)+' pawn units worse in the saved engine search.':'The saved review identifies a critical choice compared with alternatives.') : kind==='Best'?(best===played?'Matches Stockfish’s top move in the saved analysis.':'Near-equal to the engine’s top move under the app’s classification rule.') : kind==='Excellent'?'Preserves nearly all of the estimated winning chances; compare with the top move.' : 'The played move loses approximately '+loss.toFixed(1)+' percentage points of estimated winning chance. Watch the strongest available reply and compare with a better move.';
 return {reason,evidence,coach:review.coach?.text||'',before:evalText(before?.score),after:evalText(after?.score),loss};
}
export function whyVariations(move,review,before,after,maxPlies=8){
 const token=uci(move),isError=errorKinds.includes(review.kind),brilliant=review.kind==='Brilliant',seen=new Set(),out=[];
 const prior=(before?.lines||[]).filter(l=>l.pv?.length).sort((a,b)=>(a.rank??99)-(b.rank??99)),replies=(after?.lines||[]).filter(l=>l.pv?.length).sort((a,b)=>(a.rank??99)-(b.rank??99));
 const summary=whySummary(move,review,before,after),evidence=summary.evidence;
 const add=(label,pv,score,role)=>{if(out.length>=3)return;const steps=threatLine(move.before,pv).slice(0,maxPlies+1);if(!steps.length)return;const key=steps.map(s=>s.token).join(' ');if(seen.has(key))return;seen.add(key);
 const final=steps.at(-1).fen,c=new Chess(final),delta=material(final,move.color)-material(move.before,move.color);
 const outcome=c.isCheckmate()?'Checkmate — '+(c.turn()==='w'?'Black':'White')+' wins':c.isDraw()?'Draw':delta>0?'Material balance improves by '+delta+' pawn units in this preview':delta<0?'Material balance decreases by '+Math.abs(delta)+' pawn units in this preview':'No net material change in this preview';
 out.push({label,steps,score,role,outcome,finalFen:final});};
 const played=(l,label,role='played')=>add(label,[token,...(l?.pv||[])],l?.score||after?.score,role);
 const alternative=(l,label)=>{if(l&&l.pv[0]!==token)add(label,l.pv,l.score,'alternative');};
 const sacrificeLine=evidence&&[...replies,...(after?.sacrificeLines||[])].find(l=>l.pv?.slice(0,evidence.pv.length).join(' ')===evidence.pv.join(' '));
 if(brilliant&&evidence)add('Sacrifice accepted',[token,...evidence.pv],sacrificeLine?.score,'sacrifice');
 if(replies[0]||!out.length)played(replies[0],isError?'Played move — strongest reply':brilliant?'Played move — best defense':'Played move — best continuation');
 const alt=prior.find(l=>l.pv[0]!==token);
 alternative(alt,isError?'Better alternative':review.kind==='Great'?'Compare another candidate':'Compare engine alternative');
 for(const l of replies.slice(1))played(l,brilliant?'Another defense':'Alternative opponent reply');
 for(const l of prior.filter(l=>l.pv[0]!==token))alternative(l,'Another engine candidate');
 return out;
}
