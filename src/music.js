import {FESTIVAL_TRACK,detectDrop,startRecording} from './dj-music.js';
import {composeStems,STEM_NAMES,startAdaptiveMusic,adaptiveCurves} from './adaptive-music.js';
// Original procedural arrangements: synthesized oscillators and seeded noise only.
// No samples, recordings, copied melodies or network requests.
export const MUSIC_PRESETS={
 festival:{label:'Festival EDM · recorded build + drop',bpm:140,recorded:true},
 adaptive:{label:'Adaptive Cinematic · layered score',bpm:112,root:45,pattern:'adaptive'},
 ambient:{label:'Original Ambient',bpm:80,root:45,mode:'minor',drums:.08,bass:.10,lead:.12,pattern:'ambient'},
 phonk:{label:'Dark Phonk',bpm:140,root:41,mode:'minor',drums:.38,bass:.27,lead:.17,pattern:'phonk'},
 epic:{label:'Epic Battle',bpm:120,root:38,mode:'minor',drums:.30,bass:.17,lead:.18,pattern:'epic'},
 suspense:{label:'Suspense',bpm:90,root:40,mode:'minor',drums:.12,bass:.18,lead:.11,pattern:'suspense'},
 trap:{label:'Trap Beat',bpm:145,root:42,mode:'minor',drums:.32,bass:.28,lead:.10,pattern:'trap'},
 cyber:{label:'Cyberpunk',bpm:130,root:45,mode:'minor',drums:.29,bass:.24,lead:.15,pattern:'cyber'},
 funk:{label:'Brazilian Funk-inspired',bpm:150,root:43,mode:'minor',drums:.38,bass:.25,lead:.08,pattern:'funk'},
 piano:{label:'Emotional Cinematic',bpm:80,root:48,mode:'minor',drums:.04,bass:.09,lead:.21,pattern:'piano'}
};
export const CINEMATIC_AUDIO_DEFAULTS={sfx:true,sfxVolume:80,music:true,musicVolume:40,musicPreset:'festival',adaptiveMusic:true,dropSync:true,dropSeconds:0,bassBoost:3,beatSync:true,syncMode:'adaptive',bassDrop:true,voice:false,voiceVolume:100,uploadFile:null,uploadBpm:120,beatOffset:0};
export function musicBeatGrid(o={}){
 if(o.music===false||!o.beatSync||!(Number(o.musicVolume??40)>0))return null;
 const bpm=['upload','stems'].includes(o.musicPreset)?Number(o.uploadBpm):MUSIC_PRESETS[o.musicPreset||'ambient']?.bpm;
 return Number.isFinite(bpm)&&bpm>=50&&bpm<=220?{bpm,offset:o.musicPreset==='upload'?Math.max(0,Math.min(10000,Number(o.beatOffset)||0)):0}:null;
}
export function alignLanding(start,timing,duration,grid,event){
 if(!grid||!timing)return {timing,duration};
 const beat=60000/grid.bpm,step=event==='setup'?beat/2:beat,landing=start+timing.landing,offset=grid.offset%step;
 const next=offset+Math.ceil((landing-offset-1e-7)/step)*step,extra=Math.max(0,next-landing);
 return {timing:{...timing,hold:timing.hold+extra,landing:timing.landing+extra},duration:duration+extra};
}
// Adaptive: land on a nearby beat by varying travel, never by adding idle waiting.
export function adaptiveLanding(start,timing,duration,grid,event){
 if(!grid||!timing||event==='setup'||event==='attack')return {timing,duration,synced:false};
 const major=['mate','sacrifice','fork','great','promotion','blunder'].includes(event),beat=60000/grid.bpm;
 const hold=timing.hold,ideal=timing.travel,min=Math.max(major?260:150,ideal*.73),max=Math.min(duration-hold-Math.max(100,timing.readHold||0),ideal*(major?1.48:1.40));
 if(max<min)return {timing,duration,synced:false};
 const first=start+hold+min,last=start+hold+max,offset=grid.offset||0;
 // Prefer strong beats for climactic moves, but never stretch a move just to force one.
 const steps=major?[beat*2,beat]:[beat];let target=null;
 for(const interval of steps){const lo=Math.ceil((first-offset-1e-7)/interval),hi=Math.floor((last-offset+1e-7)/interval);if(lo<=hi){const n=Math.max(lo,Math.min(hi,Math.round((start+timing.landing-offset)/interval)));target=offset+n*interval;break;}}
 if(target===null)return {timing,duration,synced:false};const travel=target-start-hold;return {timing:{...timing,travel,landing:hold+travel},duration,synced:true};
}
const TAU=Math.PI*2, freq=n=>440*2**((n-69)/12),clip=x=>Math.max(-1,Math.min(1,x));
export function synthesizeMusic(preset='phonk',rate=22050){
 if(preset==='festival')throw Error('Festival EDM uses a recorded track. Use prepareMusic.');
 if(preset==='adaptive'){const x=composeStems(rate),data=new Float32Array(x.stems.melody.length);for(const a of Object.values(x.stems))for(let i=0;i<data.length;i++)data[i]+=a[i];return {samples:data,rate,bpm:x.bpm,duration:x.duration};}
 const p=MUSIC_PRESETS[preset]||MUSIC_PRESETS.phonk,beat=60/p.bpm,seconds=beat*32,N=Math.round(seconds*rate),data=new Float32Array(N);
 let seed=173927;const noise=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296*2-1;};
 function add(at,duration,fn){const start=Math.round(at*rate),n=Math.min(N,Math.ceil(duration*rate));for(let i=0;i<n;i++){const t=i/rate,edge=Math.min(1,t/.004,Math.max(0,(duration-t)/.012));data[(start+i)%N]+=fn(t)*edge;}}
 const tone=(at,d,f,amp,shape='sine')=>add(at,d,t=>{const s=Math.sin(TAU*f*t),env=Math.exp(-t/(d*.52));return amp*env*(shape==='bell'?s*.65+Math.sin(TAU*f*1.49*t)*.24+Math.sin(TAU*f*2.02*t)*.11:shape==='bass'?Math.tanh(2.2*(s+.22*Math.sin(TAU*f*2*t))):shape==='piano'?s*.75+Math.sin(TAU*f*2*t)*.17+Math.sin(TAU*f*3*t)*.08:s);});
 const kick=at=>add(at,.24,t=>p.drums*Math.sin(TAU*(49*t+65*.033*(1-Math.exp(-t/.033))))*Math.exp(-t*15));
 const snare=at=>add(at,.17,t=>p.drums*.50*(noise()*.8+Math.sin(TAU*174*t)*.2)*Math.exp(-t*24));
 const hat=(at,amp=1)=>add(at,.065,t=>p.drums*.23*amp*noise()*Math.exp(-t*64));
 const roots=[0,0,3,0,5,3,-2,0];
 const melodies={phonk:[0,7,3,10,0,12,5,3],epic:[0,3,7,10,7,3,5,0],suspense:[0,1,7,3,0,6,3,1],trap:[0,3,7,0,10,7,3,5],cyber:[0,7,12,3,5,12,7,10],funk:[0,5,3,7,0,3,10,5],piano:[0,7,3,12,10,7,5,3],ambient:[0,3,7,10,7,5,3,0]};
 for(let bar=0;bar<8;bar++){
  const root=p.root+roots[bar],at=bar*4*beat;
  for(let b=0;b<4;b++){
   const t=at+b*beat;
   if(p.pattern==='phonk'||p.pattern==='cyber'||p.pattern==='funk'||b%2===0)kick(t);
   if(b===1||b===3)snare(t);
   if(p.pattern==='trap'||p.pattern==='phonk'||p.pattern==='cyber'||p.pattern==='funk'){hat(t,.85);hat(t+beat/2,.65);if((bar+b)%3===0)hat(t+beat*.75,.5);}
   else if(b%2===0)hat(t,.5);
   if(p.pattern==='funk'&&b===2)kick(t+beat*.5);
   if(p.pattern==='trap'&&b===2)kick(t+beat*.75);
   tone(t,beat*.85,freq(root-12+(b===3&&bar%2?7:0)),p.bass,'bass');
   if(p.pattern==='phonk'||p.pattern==='cyber'||p.pattern==='trap'||p.pattern==='funk'){
    for(let sub=0;sub<2;sub++){const k=(bar*3+b*2+sub)%8;tone(t+sub*beat/2,beat*.40,freq(root+12+melodies[p.pattern][k]),p.lead*(sub?.72:1),p.pattern==='phonk'?'bell':'piano');}
   }else{
    tone(t,beat*.9,freq(root+12+melodies[p.pattern][(bar+b)%8]),p.lead,p.pattern==='piano'?'piano':'sine');
    if(b===0)for(const interval of [0,3,7])tone(t,beat*3.85,freq(root+interval),p.lead*.30,'sine');
   }
  }
 }
 let peak=0;for(const x of data)peak=Math.max(peak,Math.abs(x));const gain=Math.min(1,.88/Math.max(.001,peak));for(let i=0;i<N;i++)data[i]=clip(data[i]*gain);
 return {samples:data,rate,bpm:p.bpm,duration:N/rate};
}
const musicCache=new Map();
export async function prepareMusic(audio,o={}){
 if(o.music===false||!(Number(o.musicVolume??40)>0))return null;
 if(o.musicPreset==='festival'){
  if(!musicCache.has('festival-recording'))musicCache.set('festival-recording',(async()=>{const response=await fetch((import.meta.env?.BASE_URL||'/')+FESTIVAL_TRACK.url);if(!response.ok)throw Error('Recorded EDM could not load. Refresh and retry.');return audio.decodeAudioData(await response.arrayBuffer());})().catch(e=>{musicCache.delete('festival-recording');throw e;}));
  return {recording:await musicCache.get('festival-recording'),bpm:FESTIVAL_TRACK.bpm,drop:FESTIVAL_TRACK.drop,loopEnd:FESTIVAL_TRACK.loopEnd};
 }
 if(o.musicPreset==='adaptive'){
  if(!musicCache.has('adaptive-stems'))musicCache.set('adaptive-stems',composeStems());
  const x=musicCache.get('adaptive-stems');return {bpm:x.bpm,stems:Object.fromEntries(STEM_NAMES.map(k=>{const b=audio.createBuffer(1,x.stems[k].length,x.rate);b.copyToChannel(x.stems[k],0);return [k,b];}))};
 }
 if(o.musicPreset==='stems'){
  const files=o.stemFiles||{};if(STEM_NAMES.some(k=>!files[k]))throw Error('Choose all four aligned stems: melody, bass, drums and tension.');
  if(STEM_NAMES.reduce((n,k)=>n+files[k].size,0)>60*1024*1024)throw Error('Music stems must total 60 MB or smaller.');
  const stems={};for(const k of STEM_NAMES){try{stems[k]=await audio.decodeAudioData(await files[k].arrayBuffer());}catch{throw Error('Could not decode the '+k+' stem. Try MP3 or WAV.');}if(!Number.isFinite(stems[k].duration)||stems[k].duration<1||stems[k].duration>120)throw Error('Stem loops must be between 1 and 120 seconds.');}
  const durations=Object.values(stems).map(b=>b.duration);if(Math.min(...durations)<1||Math.max(...durations)>120)throw Error('Stem loops must be between 1 and 120 seconds.');
  if(Math.max(...durations)-Math.min(...durations)>.05)throw Error('Stems must have matching durations and the same musical start point.');
  return {stems,bpm:Math.max(50,Math.min(220,Number(o.uploadBpm)||112))};
 }
 if(o.musicPreset==='upload'){
  if(!o.uploadFile)throw Error('Select a local music file first.');
  if(o.uploadFile.size>30*1024*1024)throw Error('Music file must be 30 MB or smaller.');
  let buffer;try{buffer=await audio.decodeAudioData(await o.uploadFile.arrayBuffer());}catch{throw Error('Could not decode this audio file. Try MP3, WAV, M4A or OGG.');}
  if(buffer.duration>600||buffer.duration<.25)throw Error('Choose a music track between 0.25 seconds and 10 minutes.');
  {const drop=o.dropSync===false?0:Number(o.dropSeconds)>0?Number(o.dropSeconds):detectDrop(buffer,Number(o.uploadBpm)||140);if(drop>=buffer.duration-.1)throw Error('Drop position must be before the end of the track.');return {recording:buffer,bpm:Number(o.uploadBpm)||140,drop,loopEnd:buffer.duration};}
 }
 const key=o.musicPreset||'ambient';if(!musicCache.has(key)){if(musicCache.size>=4)musicCache.delete(musicCache.keys().next().value);musicCache.set(key,synthesizeMusic(key));}const {samples,rate}=musicCache.get(key);const buffer=audio.createBuffer(1,samples.length,rate);buffer.copyToChannel(samples,0);return buffer;
}
export function startMusicBuffer(audio,dest,buffer,o={},when=audio.currentTime,total=Infinity){
 if(!buffer)return null;
 if(buffer.recording){const plan=o.musicPlan||{points:[{time:0,level:.65}],accents:[],voices:[],total:Number.isFinite(total)?total:30};return startRecording(audio,dest,buffer,o,when,total,adaptiveCurves(plan,o.adaptiveMusic!==false).duck);}
 if(buffer.stems)return startAdaptiveMusic(audio,dest,buffer,o,when,total);
 const src=audio.createBufferSource(),envelope=audio.createGain();src.buffer=buffer;src.loop=true;
 const grid=musicBeatGrid(o);
 if(o.musicPreset==='upload'&&grid){const b=60/grid.bpm,offset=grid.offset/1000,end=offset+Math.floor((buffer.duration-offset)/b)*b;if(end-offset>=b*2){src.loopStart=offset;src.loopEnd=end;}}
 if(o.musicPlan&&Number.isFinite(total)){const curves=adaptiveCurves(o.musicPlan,o.adaptiveMusic!==false);const values=curves.duck;for(let i=0;i<values.length;i++)values[i]*=o.adaptiveMusic===false?1:.4+.6*curves.drums[i];envelope.gain.setValueCurveAtTime(values,when,total);}
 else {envelope.gain.setValueAtTime(.001,when);envelope.gain.linearRampToValueAtTime(1,when+.08);
 if(Number.isFinite(total)){const end=when+total;envelope.gain.setValueAtTime(1,Math.max(when+.08,end-.32));envelope.gain.linearRampToValueAtTime(.001,end);}
 }
 src.connect(envelope).connect(dest);src.start(when);if(Number.isFinite(total))src.stop(when+total+.02);return src;
}
