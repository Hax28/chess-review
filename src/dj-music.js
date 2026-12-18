// Recorded CC0 EDM, with phrase playback rather than a synthesized replacement.
export const FESTIVAL_TRACK={title:'Espelhar — Fupi',bpm:140,drop:32*60/140,loopEnd:96*60/140,url:'music/espelhar-festival.mp3',source:'https://opengameart.org/content/espelhar-loud-melodic-edm'};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function dropAnchor(schedule,game,reviews,total=Infinity){
 let best=null;
 for(const s of schedule){const r=reviews[s.index]||{},m=game.moves[s.index]||{},time=(s.start+(s.timing?.landing??80))/1000;
  if(time>=total||s.edit?.mute||['Blunder','Miss','Mistake','Inaccuracy'].includes(r.kind)&&!(m.san||'').includes('#'))continue;
  const rank=(m.san||'').includes('#')?9:({Brilliant:10,Great:7,Best:4,Excellent:3,Good:2,Book:1}[r.kind]||1);
  if(!best||rank>best.rank||rank===best.rank&&time>best.time)best={time,index:s.index,rank};
 }
 return best;
}
// A suggested energy transition, not a claim to understand every song's structure.
export function detectDrop(buffer,bpm=140){
 const data=buffer.getChannelData(0),rate=buffer.sampleRate,hop=Math.max(1,Math.floor(rate/8000)),step=.1,energy=[];
 for(let t=0;t<Math.min(buffer.duration,150);t+=step){let sum=0,n=0;for(let i=Math.floor(t*rate);i<Math.min(data.length,(t+step)*rate);i+=hop){sum+=data[i]*data[i];n++;}energy.push(sum/Math.max(1,n));}
 let best=0,at=Math.min(8,buffer.duration/3);
 for(let i=20;i<energy.length-15;i++){const pre=energy.slice(i-10,i).reduce((a,b)=>a+b,0)/10,post=energy.slice(i,i+10).reduce((a,b)=>a+b,0)/10;const strength=Math.max(0,post-pre)*Math.sqrt(post/(pre+.0001));if(strength>best){best=strength;at=i*step;}}
 return clamp(at,.25,Math.max(.25,buffer.duration-.25));
}
export function recordingSections(duration,drop,loopEnd,hero,total,sync=true){
 if(!sync||hero==null||drop<=0||drop>=duration)return [{at:0,offset:0,until:total,loopStart:0,loopEnd:duration,phase:'song'}];
 const target=clamp(hero,0,total),end=clamp(loopEnd||duration,drop+.01,duration),sections=[];
 if(target>0)sections.push({at:0,offset:(drop-target%drop)%drop,until:target,loopStart:0,loopEnd:drop,phase:'build'});
 if(target<total)sections.push({at:target,offset:drop,until:total,loopStart:drop,loopEnd:end,phase:'drop'});
 return sections;
}
export function startRecording(audio,dest,prepared,o,when,total,duckCurve){
 const duration=Number.isFinite(total)?total:30,master=audio.createGain(),filter=audio.createBiquadFilter(),limiter=audio.createDynamicsCompressor();
 filter.type='lowshelf';filter.frequency.value=110;filter.gain.value=clamp(Number(o.bassBoost)||0,0,6);
 master.gain.setValueCurveAtTime(duckCurve,when,duration);master.connect(filter).connect(limiter).connect(dest);
 const sections=recordingSections(prepared.recording.duration,prepared.drop,prepared.loopEnd,o.musicPlan?.heroTime,duration,o.dropSync!==false),sources=[];
 for(const section of sections){const source=audio.createBufferSource(),gain=audio.createGain();source.buffer=prepared.recording;source.loop=true;source.loopStart=section.loopStart;source.loopEnd=section.loopEnd;source.connect(gain).connect(master);const end=when+section.until,begin=when+section.at;gain.gain.setValueAtTime(0,begin);gain.gain.linearRampToValueAtTime(1,Math.min(end,begin+.008));gain.gain.setValueAtTime(1,Math.max(begin+.008,end-.008));gain.gain.linearRampToValueAtTime(0,end);source.start(begin,section.offset);source.stop(end);sources.push(source);}
 const controller={onended:null,stop(){sources.forEach(s=>{try{s.stop();}catch{}});}};
 sources.at(-1).onended=()=>{sources.forEach(s=>s.disconnect());master.disconnect();filter.disconnect();limiter.disconnect();controller.onended?.();};return controller;
}
