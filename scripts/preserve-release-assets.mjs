import {mkdir, writeFile} from 'node:fs/promises';
import {resolve, join} from 'node:path';
import {pathToFileURL} from 'node:url';

// Keep the previous release's complete JS/CSS graph for tabs open during deploy.
// Only follow assets reachable from its entry point; older releases expire.
export function assetLinks(text, from, site) {
 const root=new URL('assets/',site),links=new Set();
 for(const match of text.matchAll(/["'`]([^"'`\s]+\.(?:js|css))["'`]/g)) {
  const raw=match[1];
  const url=new URL(raw,raw.startsWith('assets/')?site:from);
  if(url.origin===root.origin&&url.pathname.startsWith(root.pathname)&&/^[-\w.]+\.(js|css)$/.test(url.pathname.slice(root.pathname.length)))links.add(url.href);
 }
 return [...links];
}

export async function preserveRelease(siteUrl, destination, request=fetch) {
 const site=new URL(siteUrl.endsWith('/')?siteUrl:siteUrl+'/');
 const get=url=>request(url,{cache:'no-store',signal:AbortSignal.timeout(45000)});
 const index=await get(site.href);
 if(index.status===404)return 0; // First deployment.
 if(!index.ok)throw Error('Cannot read deployed release: '+index.status);
 const queue=assetLinks(await index.text(),site,site),seen=new Set(),assets=[];
 let bytes=0;
 for(let i=0;i<queue.length;i++) {
  const url=queue[i];if(seen.has(url))continue;seen.add(url);
  if(seen.size>100)throw Error('Previous release exceeds asset count limit');
  const response=await get(url);
  if(!response.ok)throw Error('Cannot preserve deployed asset: '+response.status+' '+url);
  const text=await response.text();
  if(/^\s*(?:<!doctype html|<html)/i.test(text))throw Error('Expected JS/CSS asset: '+url);
  bytes+=Buffer.byteLength(text);if(bytes>50*1024*1024)throw Error('Previous release exceeds 50 MB');
  assets.push([new URL(url).pathname.split('/').pop(),text]);
  queue.push(...assetLinks(text,url,site));
 }
 const out=join(destination,'assets');await mkdir(out,{recursive:true});
 for(const [name,text] of assets) {
  // The new build always wins when an unchanged asset has the same filename.
  try{await writeFile(join(out,name),text,{flag:'wx'});}catch(e){if(e.code!=='EEXIST')throw e;}
 }
 return assets.length;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
 const [site,destination='dist']=process.argv.slice(2);
 if(!site)throw Error('Usage: preserve-release-assets.mjs <deployed-site-url> [dist]');
 console.log('Preserved '+await preserveRelease(site,destination)+' previous-release assets for open tabs.');
}
