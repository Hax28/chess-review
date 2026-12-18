// Free beta: local settings only; no account or payment requirement.
export const CREATOR_THEMES={
 mono:{label:'Monochrome',light:'#edf0f1',dark:'#73777b',background:'#161b20',edge:'#050709',accent:'#37ffed'},
 wood:{label:'Classic Wood',light:'#efd9b5',dark:'#946640',background:'#3a2a20',edge:'#17110e',accent:'#f6cc88'},
 neon:{label:'Neon Cyberpunk',light:'#9db5ca',dark:'#283c62',background:'#231341',edge:'#080b18',accent:'#c475ff'},
 gold:{label:'Black & Gold',light:'#e9d4a0',dark:'#705c38',background:'#252018',edge:'#080808',accent:'#ffd46b'},
 green:{label:'Tournament Green',light:'#e3e8d7',dark:'#688878',background:'#152e27',edge:'#071611',accent:'#8ee9b4'}
};
export const EFFECTS={auto:'Auto (smart)',classic:'Slide',hop:'Bounce',slash:'Energy slash',rail:'Rail streak',lightning:'Lightning',shatter:'Capture shatter',orbit:'Orbit',shockwave:'Shockwave',dissolve:'Dissolve',none:'Minimal'};
export const CREATOR_DEFAULTS={theme:'mono',light:'#edf0f1',dark:'#73777b',background:'#161b20',accent:'#37ffed',customColors:false,accentOverride:false,camera:'auto',zoom:100,trail:'auto',showBadges:true,showEval:true,showNames:true,showProgress:true,showBrand:true,showSAN:true,captionSize:37,headlineSize:66,captionPosition:'bottom',introMs:1800,outroMs:2000,cutMs:600,transition:'fade',bitrate:'standard',effect:'auto'};
const clamp=(n,a,b,d)=>Number.isFinite(Number(n))?Math.max(a,Math.min(b,Number(n))):d;
const color=(s,f)=>typeof s==='string'&&/^#[0-9a-f]{6}$/i.test(s)?s:f;
const choice=(s,valid,d)=>valid.includes(s)?s:d;
export function normalizeCreator(input={}){
 const x={...CREATOR_DEFAULTS,...input},theme=Object.hasOwn(CREATOR_THEMES,x.theme)?x.theme:'mono',p=CREATOR_THEMES[theme],custom=!!x.customColors;
 return {...CREATOR_DEFAULTS,theme,customColors:custom,accentOverride:!!x.accentOverride,light:custom?color(x.light,p.light):p.light,dark:custom?color(x.dark,p.dark):p.dark,background:custom?color(x.background,p.background):p.background,accent:custom?color(x.accent,p.accent):p.accent,edge:p.edge,camera:choice(x.camera,['auto','static','zoom','orbit','follow'],'auto'),zoom:clamp(x.zoom,0,150,100),trail:choice(x.trail,['auto','none','ghost','neon'],'auto'),showBadges:!!x.showBadges,showEval:!!x.showEval,showNames:!!x.showNames,showProgress:!!x.showProgress,showBrand:!!x.showBrand,showSAN:!!x.showSAN,captionSize:clamp(x.captionSize,26,56,37),headlineSize:clamp(x.headlineSize,36,90,66),captionPosition:choice(x.captionPosition,['bottom','top'],'bottom'),introMs:clamp(x.introMs,0,5000,1800),outroMs:clamp(x.outroMs,0,5000,2000),cutMs:clamp(x.cutMs,0,1500,600),transition:choice(x.transition,['fade','flash','none'],'fade'),bitrate:choice(x.bitrate,['low','standard','high'],'standard'),effect:choice(x.effect,Object.keys(EFFECTS),'auto')};
}
export function normalizeMoveEdit(edit={}){
 return {durationMs:edit.durationMs==null?null:clamp(edit.durationMs,200,8000,800),freezeMs:clamp(edit.freezeMs,0,5000,0),effect:choice(edit.effect,Object.keys(EFFECTS),'auto'),caption:typeof edit.caption==='string'?edit.caption.slice(0,160):'',mute:!!edit.mute};
}
export const moveKey=m=>m.before+' '+m.from+m.to+(m.promotion||'');
export function moveEdit(options,move){return normalizeMoveEdit(options?.moveEdits?.[moveKey(move)]);}
export function creatorPreset(options,audio,pieceSet){
 const visual={};for(const k of ['orientation','framing','speed','pieceSpeed','learningHold','actionEffects','effectPreset','effectRules','intensity','preset','variation','threatArrows','fps','resolution','smoothMotion','captions','watermark'])if(options[k]!==undefined)visual[k]=options[k];
 const sound={};for(const k of ['sfx','sfxVolume','music','musicVolume','musicPreset','adaptiveMusic','dropSync','dropSeconds','bassBoost','beatSync','syncMode','bassDrop','voice','voiceVolume','uploadBpm','beatOffset'])if(audio[k]!==undefined)sound[k]=audio[k];
 if(['upload','stems'].includes(sound.musicPreset)){sound.musicPreset='adaptive';sound.music=false;}
 return {version:1,creator:normalizeCreator(options.creator),visual,audio:sound,pieceSet:pieceSet==='chessnut'?'chessnut':'classic'};
}
export function readCreatorPresets(){try{const x=JSON.parse(localStorage.getItem('chess-creator-presets-v1')||'[]');return Array.isArray(x)?x.filter(p=>p&&typeof p.name==='string'&&p.data?.version===1).slice(0,20):[];}catch{return [];}}
export function videoBitrate(resolution,fps,quality='standard'){const base=resolution===720?(fps===60?4500000:3000000):(fps===60?10000000:6000000);return Math.round(base*({low:.65,standard:1,high:1.5}[quality]||1));}
