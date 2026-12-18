// Feedback drives the edit. Recent shots break repetition; rendering stays deterministic.
const treatments={
 hero:['zoom','slow','pop','glow','bass'],lightning:['lightning','slow','glow','bass'],
 ring:['shockwave','glow','bass'],push:['zoom','glow','bass'],spotlight:['glow','bass'],
 trail:['trail'],quiet:['glow'],warning:['flash','glow'],pause:['freeze','flash','arrows'],
 recoil:['shake','flash','arrows'],reveal:['freeze','arrows','glow'],
 finale:['collapse','zoom','shockwave','glow','bass']
};
export function feedbackTreatment(rule,kind,event,history=[],options={},override='auto'){
 const legacy=rule.effects.includes('collapse')?'collapse':rule.effects.includes('shatter')?'shatter':rule.effects.includes('lightning')?'lightning':rule.effects.includes('hop')?'hop':rule.effects.includes('slash')?'slash':rule.active?'classic':'none';
 if(override!=='auto'||options.variation===false||options.effectPreset==='custom'||!rule.active)return {rule,variant:override==='auto'?legacy:override,impactStyle:'legacy'};
 const pool=kind==='Mate'?['finale']:kind==='Brilliant'?['hero','lightning','ring']:kind==='Great'?['push','ring','spotlight']:['Blunder','Miss'].includes(kind)?['recoil','pause','reveal']:['Mistake','Inaccuracy'].includes(kind)?['warning','quiet']:['trail','quiet'];
 const available=pool.filter(k=>treatments[k].some(f=>rule.effects.includes(f)));
 const recent=history.slice(-2).map(e=>e.variant);
 const candidates=available.filter(k=>!recent.includes(k));
 const fallback=available.filter(k=>k!==recent.at(-1));
 const choices=candidates.length?candidates:fallback.length?fallback:available;
 const variant=choices[history.length%Math.max(1,choices.length)]||'quiet';
 const allowed=new Set(treatments[variant]);
 // Always retain truthful tactical geometry, never an unrelated capture celebration.
 if(rule.effects.includes('arrows'))allowed.add('arrows');
 const effects=rule.effects.filter(f=>allowed.has(f));
 const minor=['Inaccuracy','Mistake'].includes(kind),ordinary=!['Brilliant','Great','Blunder','Miss','Mate'].includes(kind);
 const next={...rule,effects,active:effects.length>0,duration:ordinary?Math.min(rule.duration,minor?500:350):rule.duration,zoom:Math.min(rule.zoom,variant==='hero'?125:118),shake:Math.min(rule.shake,minor?2:5)};
 return {rule:next,variant,impactStyle:kind==='Mate'?'finale':['arc','ring','particles'][history.length%3]};
}
