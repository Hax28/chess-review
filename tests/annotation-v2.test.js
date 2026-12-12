import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Chess} from 'chess.js';
import {expectedPoints,chanceLoss,annotationPolicy,specialAnnotation,reviewMove,missedOpportunity} from '../src/review.js';
import {verifyAnnotation} from '../src/annotation-verification.js';
const cp=value=>({type:'cp',value});
const g=new Chess(),move=g.move('e4');
const root=(value,alt=0)=>({score:cp(value),best:'e2e4',lines:[{rank:1,depth:14,score:cp(value),pv:['e2e4']},{rank:2,depth:14,score:cp(alt),pv:['d2d4']}]});
const end=value=>({score:cp(value),best:'e7e5',lines:[{rank:1,depth:14,score:cp(value),pv:['e7e5']}]});
test('rating-sensitive expected score is symmetric, monotonic and terminal-aware',()=>{
 assert.equal(expectedPoints(cp(0),'w',800),50);assert.equal(expectedPoints(cp(0),'b',2200),50);
 assert.ok(expectedPoints(cp(200),'w',2200)>expectedPoints(cp(200),'w',800));
 assert.ok(Math.abs(expectedPoints(cp(200),'w',2200)+expectedPoints(cp(200),'b',2200)-100)<1e-8);
 assert.equal(expectedPoints({type:'mate',value:0,winner:'b'},'b',800),100);
 assert.equal(expectedPoints({type:'mate',value:0,winner:'b'},'w',2200),0);
 assert.equal(chanceLoss(cp(100),cp(200),'w',1500),0);assert.ok(annotationPolicy(800).nearBest>annotationPolicy(2200).nearBest);
});
test('Great recognizes only good move, saving move and winning opportunity from mocked engine scores',()=>{
 assert.equal(specialAnnotation(move,root(200),end(190),1500).reason,'only-good-move');
 assert.equal(specialAnnotation(move,root(0,-10),end(0),1500,{score:cp(-400)}).reason,'saving-move');
 assert.equal(specialAnnotation(move,root(400,350),end(390),1500,{score:cp(0)}).reason,'winning-opportunity');
 assert.equal(specialAnnotation(move,root(400,350),end(390),1500,{score:cp(350)}),null);
 assert.equal(specialAnnotation(move,root(1400,1200),end(1400),1500),null);
 assert.equal(reviewMove(move,root(200),end(190),true,1500).kind,'Book');
});
test('Miss requires an actual winning opportunity and does not mark an already-winning prior position as a new chance',()=>{
 const before={...root(450),best:'d2d4'};
 assert.equal(missedOpportunity(move,before,end(0),1500,{score:cp(0)}),true);
 assert.equal(missedOpportunity(move,before,end(0),1500,{score:cp(450)}),false);
 assert.equal(missedOpportunity(move,before,end(-450),1500,{score:cp(0)}),false);
});
test('verification searches only candidates and returns non-mutating per-move proof',async()=>{
 const calls=[],engine={async analyze(fen,depth,history,searchMoves=[]){calls.push({fen,depth,searchMoves});return fen===move.before?root(210):end(200);}};
 const a=root(200),b=end(190);
 const v=await verifyAnnotation({engine,move,before:a,after:b,depth:14});
 assert.equal(v.depth,16);assert.equal(v.searches,2);assert.equal(v.verified,true);assert.equal(calls.length,2);
 assert.equal(a.score.value,200);assert.equal(b.score.value,190);
 const quiet=await verifyAnnotation({engine,move,before:root(20,10),after:end(20),depth:14});
 assert.equal(quiet.searches,0);assert.equal(calls.length,2);
 const disabled=await verifyAnnotation({engine,move,before:a,after:b,depth:14,enabled:false});
 assert.equal(disabled.searches,0);
 await assert.rejects(verifyAnnotation({engine,move,before:a,after:b,depth:14,isCurrent:()=>false}),/cancelled/);
});
