import {Chess} from 'chess.js';
import {numeric,chanceLoss,sacrificeEvidence} from './review.js';
import {uci} from './game.js';
import {slidingMotifs,kingAttackArrows} from './threats.js';
export const FX_LABELS={zoom:'Camera zoom',shake:'Camera shake',slow:'Slow motion',freeze:'Freeze frame',lightning:'Lightning',glow:'Target glow',shockwave:'Shockwave',flash:'Color flash',pop:'Hero piece pop-out',shatter:'Capture shatter',collapse:'King collapse',arrows:'Tactical / better move arrows',bass:'Bass impact',trail:'Motion trail',slash:'Energy slash',hop:'Piece bounce',tilt:'Board tilt'};
export const RULE_LABELS={Brilliant:'Brilliant',Great:'Great Find',Best:'Best Move',Excellent:'Excellent',Good:'Good',Book:'Book',Inaccuracy:'Inaccuracy',Mistake:'Mistake',Blunder:'Blunder',Miss:'Miss',Mate:'Checkmate',fork:'Fork',discovered:'Discovered attack',pin:'Pin',skewer:'Skewer',doubleCheck:'Double check',sacrifice:'Sound sacrifice',promotion:'Strong promotion',setup:'Engine-line setup',capture:'Ordinary capture',check:'Ordinary check'};
export const FX_PRESETS={minimal:'Minimal',selective:'Selective Cinematic (recommended)',tactical:'Tactical Action',full:'Full Action',custom:'Custom'};
const major={Brilliant:['zoom','slow','lightning','glow','shockwave','pop','bass'],Great:['zoom','glow','shockwave','bass'],Blunder:['shake','flash','arrows','freeze'],Miss:['shake','flash','arrows','freeze'],Mistake:['flash','glow'],Inaccuracy:['flash','glow'],Mate:['zoom','shockwave','collapse','bass']};
const motifs={fork:['glow','arrows','shockwave'],discovered:['glow','arrows','slash'],pin:['glow','arrows'],skewer:['glow','arrows','slash'],doubleCheck:['glow','arrows','shockwave'],sacrifice:['zoom','slow','pop','bass'],promotion:['glow','shockwave'],setup:[]};
const bound=(v,min,max,d)=>Number.isFinite(+v)?Math.max(min,Math.min(max,+v)):d;
export function normalizedRule(raw={}){return {effects:Array.isArray(raw.effects)?[...new Set(raw.effects.filter(x=>Object.hasOwn(FX_LABELS,x)))]:[],zoom:bound(raw.zoom,100,150,125),duration:bound(raw.duration,250,2000,900),shake:bound(raw.shake,0,30,10),slow:bound(raw.slow,1,2.5,1.35),freeze:bound(raw.freeze,0,2000,500),intensity:bound(raw.intensity,20,150,100)};}
export function presetRules(preset='selective'){const map={};for(const key of Object.keys(RULE_LABELS)){let effects=preset==='minimal'?(['Brilliant','Mate'].includes(key)?major[key]:[]):major[key]||motifs[key]||[];if(preset==='tactical'&&motifs[key]?.length)effects=[...effects,'zoom','bass'];if(preset==='tactical'&&key==='setup')effects=['glow'];if(preset==='full'){if(['capture','check'].includes(key))effects=['zoom','glow','shockwave','bass'];if(['Best','Excellent','Good'].includes(key))effects=['glow','trail'];}map[key]=normalizedRule({effects});}return map;}
const superBase=['trail','hop','glow'];
const superHeavy=['zoom','slow','glow','shockwave','arrows','trail','hop','pop','slash','bass'];
export function superEffectRules(){const map=presetRules('full');for(const key of ['Good','Book','Best','Excellent','Inaccuracy','Mistake'])map[key]=normalizedRule({effects:superBase,duration:420,zoom:110,intensity:110});for(const key of ['Brilliant','Great','fork','pin','skewer','discovered','doubleCheck','sacrifice','promotion','check','capture','attack','Mate','Blunder','Miss']){const effects=[...superHeavy,...(key==='capture'?['shatter']:[]),...(key==='Mate'?['collapse']:[]),...(['Brilliant','Mate','sacrifice'].includes(key)?['lightning']:[]),...(['Blunder','Miss'].includes(key)?['shake','flash']:[])];map[key]=normalizedRule({effects,zoom:118,duration:['Brilliant','Mate','sacrifice','skewer','fork','pin'].includes(key)?1300:720,slow:1.18,shake:5,intensity:120});}return map;}
export function effectRules(options={}){const preset=options.effectPreset||'selective';if(preset==='super')return superEffectRules();const defaults=presetRules(preset==='custom'?'selective':preset);if(preset==='custom')for(const [k,v] of Object.entries(options.effectRules||{}))if(Object.hasOwn(RULE_LABELS,k))defaults[k]=normalizedRule(v);return defaults;}
const val={p:1,n:3,b:3,r:5,q:9,k:100},other=c=>c==='w'?'b':'w',pieces=c=>c.board().flat().filter(Boolean),directions=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]],inside=(x,y)=>x>=0&&x<8&&y>=0&&y<8,square=(x,y)=>String.fromCharCode(97+x)+(y+1);
const rays=slidingMotifs;
export function tacticalMotifs(move,review,before,after,knownSacrifice=false){
 if(new Chess(move.after).isCheckmate())return [{kind:'Mate',lines:kingAttackArrows(move.after)}];
 if(!review||!before?.score||!after?.score||!['Brilliant','Great','Best','Excellent'].includes(review.kind))return [];
 const side=move.color,sign=side==='w'?1:-1,pre=numeric(before.score)*sign,post=numeric(after.score)*sign;
 if(post<-.75||chanceLoss(before.score,after.score,side)>3||pre-post>1.5&&before.best!==uci(move))return [];
 const b=new Chess(move.before),a=new Chess(move.after),enemy=other(side),out=[],add=(kind,lines)=>{if(lines.length)out.push({kind,lines});};
 const targets=pieces(a).filter(p=>p.color===enemy&&(p.type==='k'||val[p.type]>=3&&!a.isAttacked(p.square,enemy)||val[p.type]>val[a.get(move.to)?.type]&&p.type!=='p')&&a.attackers(p.square,side).includes(move.to));
 const newTargets=targets.filter(p=>!b.attackers(p.square,side).includes(move.from));
 // If best defense immediately takes the attacker, do not celebrate the geometric fork unless supported by sacrifice evidence.
 const reply=after.lines?.find(l=>l.rank===1)?.pv?.[0]||after.best,replyMove=reply?(()=>{try{return new Chess(move.after).move({from:reply.slice(0,2),to:reply.slice(2,4),promotion:reply[4]});}catch{return null;}})():null;
 const sacrifice=knownSacrifice||review.kind==='Brilliant'&&!!sacrificeEvidence(move,before,after);
 if(targets.length>=2&&newTargets.length&&(!(replyMove?.captured&&replyMove.to===move.to)||sacrifice))add('fork',targets.map(p=>({from:move.to,to:p.square})));
 const discovered=[];for(const p of pieces(a).filter(p=>p.color===side&&p.square!==move.to&&'brq'.includes(p.type)&&b.get(p.square)?.type===p.type&&b.get(p.square)?.color===side)){for(const q of pieces(a).filter(q=>q.color===enemy&&(q.type==='k'||val[q.type]>=3&&(val[q.type]>val[p.type]||!a.isAttacked(q.square,enemy))))){if(a.attackers(q.square,side).includes(p.square)&&!b.attackers(q.square,side).includes(p.square))discovered.push({from:p.square,to:q.square});}}
 add('discovered',discovered);
 const previous=new Set(rays(b,side).map(p=>p.kind+p.from+p.to+p.behind));for(const kind of ['pin','skewer'])add(kind,rays(a,side).filter(p=>p.kind===kind&&!previous.has(p.kind+p.from+p.to+p.behind)));
 const king=pieces(a).find(p=>p.color===enemy&&p.type==='k');if(king&&a.isCheck()){const checking=a.attackers(king.square,side);if(checking.length>=2)add('doubleCheck',checking.map(from=>({from,to:king.square})));}
 if(sacrifice)out.push({kind:'sacrifice',lines:[]});if(move.promotion&&post>=1)out.push({kind:'promotion',lines:[]});return out;
}
// A setup tag requires the actual following moves to match a saved legal engine PV.
const tacticCache=new WeakMap(),EMPTY_EVALS=[];
export function detectVideoTactics(game,reviews,evals=EMPTY_EVALS,sacrificeIndices=[]){const key=sacrificeIndices.join(','),cached=tacticCache.get(game);if(cached&&cached.reviews===reviews&&cached.evals===evals&&cached.key===key)return cached.result;const known=new Set(sacrificeIndices),all=game.moves.map((m,i)=>tacticalMotifs(m,reviews[i],evals[i],evals[i+1],known.has(i)));for(let i=0;i<all.length;i++){if(all[i].length||!['Best','Excellent','Great'].includes(reviews[i]?.kind))continue;const pv=evals[i]?.lines?.find(l=>l.rank===1)?.pv||[];for(const delta of [2,4]){if(!all[i+delta]?.length||game.moves[i+delta].color!==game.moves[i].color)continue;const actual=game.moves.slice(i,i+delta+1).map(uci);if(actual.every((m,j)=>pv[j]===m)){all[i]=[{kind:'setup',lines:[],reveal:i+delta}];break;}}}tacticCache.set(game,{reviews,evals,key,result:all});return all;}
export function resolveMoveEffects(options,kind,event,tactics=[],override='auto',rules=effectRules(options)){
 if(options.actionEffects===false)return {...normalizedRule(),active:false,labels:[],lines:[]};
 const keys=[kind,...tactics.map(t=>t.kind)];if(event==='capture'||event==='acceptance')keys.push('capture');if(event==='check')keys.push('check');if(options.superAction&&event==='attack')keys.push('attack');
 const found=keys.filter(k=>rules[k]?.effects.length),primary=rules[options.superAction?[...found].sort((a,b)=>rules[b].duration-rules[a].duration)[0]:found[0]]||normalizedRule();let effects=[...new Set(found.flatMap(k=>rules[k].effects))];
 if(options.effectPreset==='full'&&event==='fork'&&!tactics.some(t=>t.kind==='fork'))effects=effects.filter(e=>e!=='arrows');
 const map={classic:[],none:[],hop:['hop'],slash:['slash'],rail:['slash'],lightning:['lightning'],shatter:['shatter'],orbit:['zoom','tilt'],shockwave:['shockwave'],dissolve:['flash']};if(override!=='auto'&&Object.hasOwn(map,override))effects=map[override];
 return {...primary,effects,active:effects.length>0,labels:tactics.filter(t=>rules[t.kind]?.effects.length).map(t=>RULE_LABELS[t.kind]),lines:[...new Map(tactics.flatMap(t=>t.lines).map(l=>[l.from+l.to,l])).values()].slice(0,6)};
}
