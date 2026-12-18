import {test} from 'node:test';import assert from 'node:assert/strict';
import {feedbackTreatment} from '../src/video-director.js';
import {resolveMoveEffects} from '../src/smart-effects.js';
import {cinematicTimeline} from '../src/cinematic.js';
import {parseGame,SAMPLE} from '../src/game.js';
import {superVideoOptions} from '../src/video-options.js';
test('feedback determines the treatment even on a capture or check',()=>{
 const o=superVideoOptions();
 for(const kind of ['Good','Best','Excellent','Book','Inaccuracy','Mistake','Blunder','Miss'])for(const event of ['capture','check','sacrifice','fork']){
  const d=feedbackTreatment(resolveMoveEffects(o,kind,event),kind,event,[],o);
  for(const effect of ['lightning','shatter','hop','pop','slow','shockwave'])assert.ok(!d.rule.effects.includes(effect),kind+' must not celebrate '+event);
  if(['Blunder','Miss'].includes(kind))assert.ok(d.rule.effects.includes('arrows'));
 }
});
test('repeated brilliant feedback has distinct treatments without inventing effects',()=>{
 const history=[],rule=resolveMoveEffects({},'Brilliant','sacrifice');
 for(let i=0;i<12;i++){const d=feedbackTreatment(rule,'Brilliant','sacrifice',history);assert.notEqual(d.variant,history.at(-1)?.variant);assert.ok(d.rule.effects.every(f=>rule.effects.includes(f)));history.push(d);}
 assert.ok(new Set(history.map(d=>d.variant)).size>=3);
});
test('custom effects and variation-off preserve exact selected behavior',()=>{
 const rule=resolveMoveEffects({},'Brilliant','sacrifice');
 assert.equal(feedbackTreatment(rule,'Brilliant','sacrifice',[],{effectPreset:'custom'}).rule,rule);
 assert.equal(feedbackTreatment(rule,'Brilliant','sacrifice',[],{variation:false}).rule,rule);
 assert.equal(feedbackTreatment(rule,'Brilliant','sacrifice',[],{},'lightning').variant,'lightning');
});
test('timeline variations are deterministic, chronological and feedback-aware',()=>{
 const g=parseGame(SAMPLE),r=g.moves.map((_,i)=>({kind:i%3===0?'Brilliant':i%3===1?'Blunder':'Good'})),o={...superVideoOptions({},'full')};
 const a=cinematicTimeline(g,r,o),b=cinematicTimeline(g,r,o);assert.deepEqual(a,b);assert.deepEqual(a.entries.map(e=>e.index),g.moves.map((_,i)=>i));
 for(const e of a.entries.filter(e=>e.kind==='Blunder'))assert.ok(!e.fxRule.effects.includes('bass'));
});
