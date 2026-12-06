import {mergeClips} from './highlights.js';
import {positionThreats} from './threats.js';
export const CINEMATIC_DEFAULTS={orientation:'white',framing:'full',speed:'balanced',pieceSpeed:'normal',learningHold:350,actionEffects:true,effectPreset:'selective',intensity:'medium',preset:'viral',variation:true,threatArrows:true,scope:'highlights',fps:30,resolution:1080,smoothMotion:true,syncMode:'adaptive',captions:true,title:'',watermark:''};
export function cinematicKind(move,review){return move?.san?.includes('#')?'Mate':review?.kind||'Good';}
export const priority=k=>({Brilliant:10,Mate:9,Great:7,Blunder:5,Miss:6,Mistake:3,Inaccuracy:1}[k]||0);
export function videoClips(game,reviews,options={}){const opts={...CINEMATIC_DEFAULTS,...options},n=game.moves.length;if(!n)return [];
 let from=0,to=n-1;
 if(opts.scope==='highlights'&&n>16){let peak=n-1,score=-1;for(let i=0;i<n;i++){const q=priority(cinematicKind(game.moves[i],reviews[i]));if(q>=score){score=q;peak=i;}}from=Math.max(0,peak-9);to=Math.min(n-1,Math.max(peak+5,from+15));from=Math.max(0,to-15);}
 const clips=opts.scope==='super-highlights'?superHighlights(game,reviews):opts.scope==='smart'?mergeClips(opts.clips,n):[{from,to}];return clips;
}

// Separate action-first preset, with deterministic, chronological highlights.
export function superHighlights(game,reviews){const n=game.moves.length;if(!n)return [];if(n<=16)return [{from:0,to:n-1}];const ranked=game.moves.map((m,i)=>{const k=cinematicKind(m,reviews[i]);let score=priority(k)*10+(m.captured?5:0)+(m.san.includes('+')?8:0);if(m.after&&positionThreats(m.after,m.color,m.before).some(a=>a.from===m.to&&['pin','skewer','fork'].includes(a.kind)))score+=25;return {i,score};}).sort((a,b)=>b.score-a.score||b.i-a.i);const chosen=[];for(const x of ranked){if(chosen.length>=3)break;if(chosen.some(y=>Math.abs(y-x.i)<10))continue;if(x.score<=0&&chosen.length)break;chosen.push(x.i);}return mergeClips(chosen.map(i=>({from:Math.max(0,i-4),to:Math.min(n-1,i+5)})),n);}
export function superVideoOptions(base={},scope='highlights',quality='mobile'){const q=quality==='ultra'?{resolution:1080,fps:60}:quality==='hd'?{resolution:1080,fps:30}:{resolution:720,fps:30};return {...CINEMATIC_DEFAULTS,...q,orientation:base.orientation||'white',title:base.title||'',watermark:base.watermark||'',scope:scope==='full'?'full':'super-highlights',superAction:true,preset:'viral',effectPreset:'super',intensity:'high',speed:'balanced',pieceSpeed:'fast',learningHold:250,actionEffects:true,variation:true,threatArrows:true,smoothMotion:true,captions:true,creator:{theme:'neon',camera:'auto',zoom:115,trail:'neon',introMs:1600,outroMs:2400,cutMs:420,transition:'fade',bitrate:'standard'}};}
