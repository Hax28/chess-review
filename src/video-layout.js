import {evalText,whiteShare,numeric} from './review.js';
export const VIDEO_LAYOUT={boardSize:1080,boardX:0,boardY:300,boardCenterX:540,boardCenterY:840,clipX:0,clipY:300,clipW:1080,clipH:1080,playerTopY:216,playerBottomY:1392,playerW:1016,playerX:32};
export function resolveVideoFlip(orientation,mainFlip=false){return orientation==='black'||(orientation!=='white'&&!!mainFlip);}
export function videoPlayers(game,flip=false){
 const side=c=>{const white=c==='w',key=white?'White':'Black',raw=game.headers?.[key+'Elo'],rating=Number(raw);return {side:c,color:key.toUpperCase(),name:game[white?'white':'black']||key,rating:raw&&Number.isFinite(rating)&&rating>0?String(rating):'',};};
 return {top:side(flip?'w':'b'),bottom:side(flip?'b':'w')};
}
export function evaluationDisplay(score,flip=false){
 const share=score?whiteShare(score)/100:.5,n=score?numeric(score):0,leader=!score?'Not analyzed':score.type==='mate'?(n>0?'White has mate':'Black has mate'):Math.abs(n)<.1?'Equal position':n>0?'White advantage':'Black advantage';
 return {white:share,bottom:flip?1-share:share,label:evalText(score),leader};
}
// Keep the rotated board completely inside the broadcast safe frame, including its shadow.
export function safeCameraScale(requested,angle,frameW,frameH,size,dx=0,dy=0){const span=size*(Math.abs(Math.cos(angle))+Math.abs(Math.sin(angle)));return Math.max(.75,Math.min(requested,(frameW-20-2*Math.abs(dx))/span,(frameH-20-2*Math.abs(dy))/span));}
