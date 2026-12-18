// All built-in music and sound are synthesized locally. Uploaded audio is user-provided.
import {startMusicBuffer} from './music.js';
const clamp=v=>Math.max(0,Math.min(1,v/100));
export function createAudioMix(audio,dest,options={}){
 const master=audio.createDynamicsCompressor();master.connect(dest);
 const bus=volume=>{const g=audio.createGain();g.gain.value=clamp(volume);g.connect(master);return g;};
 const fx=bus(options.sfx===false?0:options.sfxVolume??80),music=bus(options.music===false?0:options.musicVolume??20),voice=bus(options.voice?options.voiceVolume??100:0);
 function tone(out,f,t,d,amp,type='sine'){const o=audio.createOscillator(),g=audio.createGain();o.type=type;o.frequency.value=f;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,amp),t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g).connect(out);o.start(t);o.stop(t+d+.02);}
 function knock(t,strong){const n=Math.ceil(audio.sampleRate*.12),buffer=audio.createBuffer(1,n,audio.sampleRate),data=buffer.getChannelData(0);for(let i=0;i<n;i++){const s=i/audio.sampleRate;data[i]=(Math.random()*2-1)*Math.exp(-s*65)*.65+Math.sin(2*Math.PI*210*s)*Math.exp(-s*45)*.28;}
 const source=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();source.buffer=buffer;filter.type='bandpass';filter.frequency.value=strong?1100:1550;filter.Q.value=.75;gain.gain.value=strong?1:.72;source.connect(filter).connect(gain).connect(fx);source.start(t);tone(fx,strong?185:255,t,.085,strong?.22:.13,'triangle');}
 function startMusic(when=audio.currentTime,buffer=null,total=Infinity){return startMusicBuffer(audio,music,buffer,options,when,total);}

 let lastDrop=-Infinity;
 function play(move,review,narration,when=audio.currentTime+.025,event=null,mute=false,rule=null){const has=k=>!rule||rule.effects.includes(k);const t=Math.max(audio.currentTime+.005,when);if(!mute&&options.music!==false&&options.bassDrop&&!['festival','upload'].includes(options.musicPreset)&&(t-lastDrop>=4||move.san.includes('#'))&&(rule?has('bass'):['Brilliant','Mate'].includes(review.kind)||move.san.includes('#'))){lastDrop=t;tone(music,46,t,.55,.48,'sine');tone(music,92,t,.20,.19,'triangle');}if(!mute&&options.sfx!==false){knock(t,!!move.captured);if(options.impact&&options.actionEffects&&has('bass')&&(rule||['capture','acceptance','sacrifice','mate','fork','promotion','great','check'].includes(event))){tone(fx,95,t,.16,.15,'triangle');tone(fx,56,t+.025,.23,.22,'sine');}if(options.impact&&has('bass')&&(rule||['capture','acceptance','sacrifice','mate','fork','promotion','great'].includes(event))){tone(fx,event==='mate'?48:72,t,.32,.28,'sine');tone(fx,120,t,.15,.16,'triangle');if(event==='fork'||event==='sacrifice')tone(fx,880,t+.14,.20,.09,'sine');}if(move.captured)knock(t+.045,true);else if(move.san.startsWith('O-O'))knock(t+.105,false);if(!rule||rule.active){if(move.san.includes('#'))[440,554,659,880].forEach((f,i)=>tone(fx,f,t+.10+i*.12,.42,.12));else if(review.kind==='Brilliant')[523,659,784,1047].forEach((f,i)=>tone(fx,f,t+.07+i*.075,.32,.11));else if(review.kind==='Miss'){[410,270,180].forEach((f,i)=>tone(fx,f,t+.06+i*.08,.19,.12,'triangle'));}else if(review.kind==='Blunder'){tone(fx,190,t+.08,.22,.15,'triangle');tone(fx,145,t+.19,.3,.11,'triangle');}else if(review.kind==='Great'||move.san.includes('+'))[490,735].forEach((f,i)=>tone(fx,f,t+.08+i*.09,.19,.10));else if(review.kind==='Mistake'||review.kind==='Inaccuracy')tone(fx,review.kind==='Mistake'?270:390,t+.09,.18,.08,'triangle');else if(review.kind==='Best')tone(fx,660,t+.08,.12,.055);}}
 if(narration){const s=audio.createBufferSource();s.buffer=narration;s.connect(voice);s.start(t+.28);}}
 return {startMusic,play};
}
let modelPromise;
export async function prepareNarration(audio,game,reviews,signal,onPhase,indices=null){
 try{
  onPhase('Loading optional local narration model (first use downloads model files)');
  if(!modelPromise)modelPromise=import('kokoro-js').then(({KokoroTTS})=>KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX',{dtype:'q8',device:'wasm'})).catch(e=>{modelPromise=null;throw e;});
  const model=await modelPromise,buffers=[];
  for(let i=0;i<reviews.length;i++){if(signal?.aborted)throw Error('Video cancelled');const r=reviews[i];if(indices&&!indices.has(i)){buffers.push(null);continue;}if(!r.coach.key&&r.kind!=='Brilliant'&&r.kind!=='Great'){buffers.push(null);continue;}onPhase('Generating narration '+(i+1)+' / '+reviews.length);const spoken=(r.coach.text.split(/(?<=[.!?])\s+/).slice(0,2).join(' ')).replace(/\b([a-h])([1-8])\b/g,'$1 $2');const raw=await model.generate(spoken,{voice:'af_heart'});const samples=raw.audio,rate=raw.sampling_rate;if(!samples?.length||!rate)throw Error('Speech model returned no PCM audio');const b=audio.createBuffer(1,samples.length,rate);b.copyToChannel(Float32Array.from(samples),0);buffers.push(b);}
  return buffers;
 }catch(e){throw Error(signal?.aborted?'Video cancelled':'Local narration unavailable: '+e.message+'. Disable narration to export without it.');}
}
