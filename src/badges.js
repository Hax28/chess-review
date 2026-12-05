// Original SVG classification artwork shared by React and canvas. No remote icon assets.
import {CLASSES} from './review.js';
export const ICON_PRESETS={studio:'Studio Prism (recommended)',classic:'Classic circles',minimal:'Minimal outline',shield:'Shield',square:'Rounded square'};
export const SYMBOLS={double:'Double exclamation',exclamation:'Exclamation',star:'Star',check:'Check',doublecheck:'Double check',target:'Missed target',book:'Open book',question:'Question mark',mixed:'Question + exclamation',doubleq:'Double question',cross:'Cross',diamond:'Diamond',bolt:'Lightning'};
const defaults={Brilliant:'double',Great:'exclamation',Best:'star',Excellent:'doublecheck',Good:'check',Book:'book',Inaccuracy:'mixed',Mistake:'question',Blunder:'doubleq',Miss:'target'};
const shapes={
 double:'<path d="M18 12v15M30 12v15"/><circle cx="18" cy="34" r="2" fill="currentColor" stroke="none"/><circle cx="30" cy="34" r="2" fill="currentColor" stroke="none"/>',
 exclamation:'<path d="M24 10v19"/><circle cx="24" cy="35" r="2" fill="currentColor"/>',
 star:'<path d="m24 9 4.5 9.5 10.5 1.3-7.7 7.4 2 10.8-9.3-5.1-9.3 5.1 2-10.8-7.7-7.4 10.5-1.3Z" fill="currentColor" stroke-width="1"/>',
 check:'<path d="m12 24 8 8 16-17"/>',
 doublecheck:'<path d="m8 24 8 8 17-18M24 30l5 5 12-13"/>',
 target:'<circle cx="24" cy="24" r="12"/><path d="M24 7v5m0 24v5M7 24h5m24 0h5M14 34l20-20"/>',
 book:'<path d="M24 15c-5-5-11-5-15-4v24c6-1 10 0 15 4 5-4 9-5 15-4V11c-4-1-10-1-15 4v24"/>',
 question:'<path d="M16 16a8 8 0 1 1 13 6c-4 3-5 4-5 8"/><circle cx="24" cy="36" r="2" fill="currentColor"/>',
 mixed:'<path d="M8 17a6 6 0 1 1 9 5c-3 2-3 4-3 6M33 11v18"/><circle cx="14" cy="35" r="1.8" fill="currentColor"/><circle cx="33" cy="35" r="1.8" fill="currentColor"/>',
 doubleq:'<path d="M10 18c0-7 11-7 11 0 0 4-5 5-5 10M27 18c0-7 11-7 11 0 0 4-5 5-5 10"/><circle cx="16" cy="34" r="1.8" fill="currentColor" stroke="none"/><circle cx="33" cy="34" r="1.8" fill="currentColor" stroke="none"/>',
 cross:'<path d="m13 13 22 22M35 13 13 35"/>',diamond:'<path d="m24 9 15 15-15 15L9 24Z" fill="currentColor" stroke-width="1"/>',bolt:'<path d="m27 7-15 20h11l-2 14 15-21H25Z" fill="currentColor" stroke-width="1"/>'
};
const colors={Brilliant:'#149991',Great:'#3988b9',Best:'#648e38',Excellent:'#83aa56',Good:'#66885a',Book:'#91734f',Inaccuracy:'#ab8318',Mistake:'#c46b22',Blunder:'#c43d44',Miss:'#a94273'};
export function badgeSvg(kind,preset='studio',overrides={}){const c=CLASSES[kind];if(!c)return '';const color=colors[kind]||c.color,shape=shapes[overrides[kind]]||shapes[defaults[kind]]||shapes.check;const outline=preset==='minimal',fg=outline?color:'#fff';const fill=outline?'#18232a':color;const stroke=outline?color:'#ffffffb8';const outer=preset==='studio'?'<path d="M24 2 43 12v24L24 46 5 36V12Z"':preset==='shield'?'<path d="M24 3 44 10v15c0 10-11 17-20 21C15 42 4 35 4 25V10Z"':preset==='square'?'<rect x="3" y="3" width="42" height="42" rx="10"':'<circle cx="24" cy="24" r="21"';return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">'+outer+' fill="'+fill+'" stroke="'+stroke+'" stroke-width="1.2"/><g fill="none" color="'+fg+'" stroke="'+fg+'" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">'+shape+'</g></svg>';}
const urlCache=new Map();export function badgeUrl(kind,preset='studio',overrides={}){const key=JSON.stringify([kind,preset,overrides[kind]||'']);if(!urlCache.has(key)){if(urlCache.size>=512)urlCache.delete(urlCache.keys().next().value);urlCache.set(key,'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(badgeSvg(kind,preset,overrides)));}return urlCache.get(key);}
export async function loadBadgeImages(preset,overrides){const pairs=await Promise.all(Object.keys(CLASSES).map(async k=>{const image=new Image();image.src=badgeUrl(k,preset,overrides);await image.decode();return [k,image];}));return Object.fromEntries(pairs);}
