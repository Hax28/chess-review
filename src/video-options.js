import {mergeClips} from './highlights.js';
export const CINEMATIC_DEFAULTS={orientation:'white',framing:'full',speed:'balanced',pieceSpeed:'normal',learningHold:350,actionEffects:true,effectPreset:'selective',intensity:'medium',preset:'viral',variation:true,threatArrows:true,scope:'highlights',fps:30,resolution:1080,smoothMotion:true,syncMode:'adaptive',captions:true,title:'',watermark:''};
export function cinematicKind(move,review){return move?.san?.includes('#')?'Mate':review?.kind||'Good';}
export const priority=k=>({Brilliant:10,Mate:9,Great:7,Blunder:5,Miss:6,Mistake:3,Inaccuracy:1}[k]||0);
export function videoClips(game,reviews,options={}){const opts={...CINEMATIC_DEFAULTS,...options},n=game.moves.length;if(!n)return [];
 let from=0,to=n-1;
 if(opts.scope==='highlights'&&n>16){let peak=n-1,score=-1;for(let i=0;i<n;i++){const q=priority(cinematicKind(game.moves[i],reviews[i]));if(q>=score){score=q;peak=i;}}from=Math.max(0,peak-9);to=Math.min(n-1,Math.max(peak+5,from+15));from=Math.max(0,to-15);}
 const clips=opts.scope==='smart'?mergeClips(opts.clips,n):[{from,to}];return clips;
}
