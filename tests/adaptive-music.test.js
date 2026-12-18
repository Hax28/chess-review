import {test} from 'node:test';
import assert from 'node:assert/strict';
import {composeStems,adaptivePlan,adaptiveCurves,STEM_NAMES} from '../src/adaptive-music.js';
import {prepareMusic} from '../src/music.js';
import {creatorPreset} from '../src/creator.js';
const moves=Array.from({length:8},()=>({san:'e4'}));
const schedule=moves.map((_,index)=>({index,start:1000+index*1500,timing:{landing:500}}));
const game={moves};
test('original stems share one bounded deterministic musical clock',()=>{
 const a=composeStems(8000),b=composeStems(8000);assert.deepEqual(a,b);
 const sizes=new Set();for(const name of STEM_NAMES){sizes.add(a.stems[name].length);assert.ok(a.stems[name].some(x=>Math.abs(x)>.01));assert.ok(a.stems[name].every(x=>Number.isFinite(x)&&Math.abs(x)<1));}assert.equal(sizes.size,1);
});
test('quiet opening builds into tactics with cooldown and beat-aligned transitions',()=>{
 const reviews=moves.map((_,i)=>({kind:i>=2?'Brilliant':'Good'}));
 const plan=adaptivePlan(schedule,game,reviews,[],{musicBpm:120},15);
 assert.ok(plan.points[1].level<.4);assert.ok(plan.points.some(p=>p.level>.9));
 for(const p of plan.points)assert.ok(Math.abs(p.time/.5-Math.round(p.time/.5))<1e-8);
 for(let i=1;i<plan.accents.length;i++)assert.ok(plan.accents[i].time-plan.accents[i-1].time>=4);
 assert.ok(plan.accents.every(a=>a.buildStart<a.time));
 const curves=adaptiveCurves(plan);for(const a of Object.values(curves))assert.ok(a.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
 assert.equal(curves.duck[0],0);assert.equal(curves.duck.at(-1),0);
});
test('cut and mute boundaries, mate and missing analysis remain safe',()=>{
 const s=schedule.map(x=>({...x,edit:{mute:true},cut:true}));
 const p=adaptivePlan(s,game,[],[],{},15);assert.equal(p.accents.length,0);
 const g={moves:[{san:'Qh7#'}]};const mate=adaptivePlan([{index:0,start:0}],g,[],[],{},2);assert.equal(mate.accents[0].type,'mate');
 assert.deepEqual(adaptivePlan([],undefined,[],[],{},1).points,[{time:0,level:.16}]);
});
test('narration ducks music even with adaptive disabled and overlapping speech',()=>{
 const plan=adaptivePlan(schedule,game,[],[],{voice:true},15,[{duration:3},{duration:3}]);
 const curves=adaptiveCurves(plan,false),at=t=>curves.duck[Math.round(t/15*(curves.duck.length-1))];
 assert.ok(at(3)<.3);assert.ok(at(5)<.3);assert.ok(at(9)>.99);
});
test('evaluation reversal raises intensity without inventing a brilliant label',()=>{
 const plan=adaptivePlan(schedule.slice(0,1),game,[],[{score:{type:'cp',value:500}},{score:{type:'cp',value:-500}}],{},5);
 assert.ok(plan.points[1].level>.35);assert.equal(plan.accents.length,0);
});
test('stem errors are actionable and saved presets exclude local files',async()=>{
 await assert.rejects(prepareMusic({}, {musicPreset:'stems'}),/all four/);
 const files=Object.fromEntries(STEM_NAMES.map(k=>[k,{size:20*1024*1024}]));
 await assert.rejects(prepareMusic({}, {musicPreset:'stems',stemFiles:files}),/60 MB/);
 const preset=creatorPreset({}, {musicPreset:'stems',adaptiveMusic:true,stemFiles:files},'classic');
 assert.equal(preset.audio.musicPreset,'adaptive');assert.equal(preset.audio.adaptiveMusic,true);assert.ok(!('stemFiles' in preset.audio));
 const fakeFiles=Object.fromEntries(STEM_NAMES.map(k=>[k,{size:1,arrayBuffer:async()=>new ArrayBuffer(1)}]));let i=0;
 await assert.rejects(prepareMusic({decodeAudioData:async()=>({duration:++i})},{musicPreset:'stems',stemFiles:fakeFiles}),/matching durations/);
});
