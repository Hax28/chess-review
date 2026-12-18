// Real Web Audio regression: render adaptive music and encode a small video in Chromium.
import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4175','--strictPort'],{stdio:'ignore'});
let browser;
try{
 for(let i=0;i<60;i++){try{if((await fetch('http://127.0.0.1:4175')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const page=await browser.newPage();await page.goto('http://127.0.0.1:4175');
 const result=await page.evaluate(async()=>{
  const {prepareMusic,startMusicBuffer}=await import('/src/music.js');
  const {adaptivePlan}=await import('/src/adaptive-music.js');
  const {encodePrecision}=await import('/src/precision-video.js');
  const game={moves:[{san:'e4'},{san:'Qh7#'}]},reviews=[{kind:'Good'},{kind:'Mate'}],schedule=[{index:0,start:0},{index:1,start:4000}];
  async function render(o){const ctx=new OfflineAudioContext(2,48000*8,48000);const buffer=await prepareMusic(ctx,o);const musicPlan=adaptivePlan(schedule,game,reviews,[],{...o,musicBpm:112},8,[{duration:2}]);startMusicBuffer(ctx,ctx.destination,buffer,{...o,musicPlan},0,8);const pcm=await ctx.startRendering(),data=pcm.getChannelData(0);let peak=0,energy=0;for(const v of data){if(!Number.isFinite(v))throw Error('Nonfinite PCM');peak=Math.max(peak,Math.abs(v));energy+=v*v;}return {peak,energy};}
  const layered=await render({musicPreset:'adaptive'}),legacy=await render({musicPreset:'phonk'}),fixed=await render({musicPreset:'adaptive',adaptiveMusic:false}),festival=await render({musicPreset:'festival',dropSync:true,bassBoost:3});
  const decode=new OfflineAudioContext(2,1,48000),buffer=await prepareMusic(decode,{musicPreset:'festival',dropSync:true});
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;const ctx=canvas.getContext('2d');
  const blob=await encodePrecision({canvas,frame:t=>{ctx.fillStyle=t>4000?'red':'green';ctx.fillRect(0,0,128,128);},total:8000,fps:30,bitrate:200000,format:'webm',game,reviews,schedule,narration:[],musicBuffer:buffer,audioOptions:{music:true,musicPreset:'festival',dropSync:true,bassBoost:3,musicVolume:40,sfx:false},onProgress:()=>{},onPhase:()=>{}});
  return {layered,legacy,fixed,festival,videoBytes:blob.size};
 });
 for(const key of ['layered','legacy','fixed','festival']){assert.ok(result[key].peak>.01&&result[key].peak<1);assert.ok(result[key].energy>1);}
 assert.notEqual(result.layered.energy,result.fixed.energy);assert.ok(result.videoBytes>1000);console.log(JSON.stringify(result));
}finally{await browser?.close();server.kill();}
