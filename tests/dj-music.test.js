import {test} from 'node:test';import assert from 'node:assert/strict';
import {dropAnchor,recordingSections,detectDrop,FESTIVAL_TRACK} from '../src/dj-music.js';
test('song drop follows strongest positive feedback, never a blunder capture',()=>{
 const schedule=[0,1,2,3].map(index=>({index,start:index*3000,timing:{landing:500}}));
 const game={moves:[{san:'e4'},{san:'Qxh7+'},{san:'Nxf7'},{san:'Rg8#'}]},reviews=[{kind:'Good'},{kind:'Blunder'},{kind:'Brilliant'},{kind:'Best'}];
 assert.deepEqual(dropAnchor(schedule,game,reviews),{index:2,time:6.5,rank:10});
 assert.equal(dropAnchor([schedule[1]],game,reviews),null);
});
test('build phrase reaches its exact drop at the chosen landing, for short and long games',()=>{
 const {drop,loopEnd}=FESTIVAL_TRACK;
 for(const hero of [.05,2,8,drop,drop+3,200]){
  const sections=recordingSections(44,drop,loopEnd,hero,hero+10);
  assert.equal(sections.length,2);assert.equal(sections[0].until,hero);assert.equal(sections[1].at,hero);assert.equal(sections[1].offset,drop);
  const phase=(sections[0].offset+hero)%drop;assert.ok(Math.min(phase,drop-phase)<1e-8);
 }
 assert.equal(recordingSections(44,drop,loopEnd,null,30).length,1);
 assert.equal(recordingSections(44,drop,loopEnd,8,30,false)[0].offset,0);
});
test('energy detector suggests the transition into a louder section',()=>{
 const data=new Float32Array(12*8000);for(let i=0;i<data.length;i++)data[i]=(i<5*8000?.01:.5)*Math.sin(i*.1);
 const t=detectDrop({sampleRate:8000,duration:12,getChannelData:()=>data});assert.ok(Math.abs(t-5)<.3,t);
});
