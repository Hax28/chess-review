import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {assetLinks,preserveRelease} from '../scripts/preserve-release-assets.mjs';

const site='https://example.test/chess-review/';
test('preserve old lazy video imports and dependencies without replacing new build files',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'chess-assets-'));
 try{
  await mkdir(join(dir,'assets'));
  await writeFile(join(dir,'assets/shared-same.js'),'new build');
  const files={
   [site]:'<script src="/chess-review/assets/index-old.js"></script>',
   [site+'assets/index-old.js']:'import("./video-old.js"); const deps=["assets/shared-same.js","assets/old-style.css"];',
   [site+'assets/video-old.js']:'import("./precision-old.js");',
   [site+'assets/precision-old.js']:'import "./shared-same.js"; export const encode=()=>true;',
   [site+'assets/shared-same.js']:'old shared',
   [site+'assets/old-style.css']:'.board{color:red}'
  };
  const requested=[];
  const count=await preserveRelease(site,dir,async url=>{requested.push(url);return new Response(files[url]??'missing',{status:url in files?200:404});});
  assert.equal(count,5);
  assert.equal(await readFile(join(dir,'assets/precision-old.js'),'utf8'),files[site+'assets/precision-old.js']);
  assert.equal(await readFile(join(dir,'assets/shared-same.js'),'utf8'),'new build');
  assert.equal(requested.filter(u=>u.endsWith('shared-same.js')).length,1);
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('ignore external, traversal, and non-asset URLs',()=>{
 assert.deepEqual(assetLinks('"https://evil.test/assets/x.js" "../outside.js" "./nested/x.js" "./valid-a.js"',site+'assets/index.js',site),[site+'assets/valid-a.js']);
});
test('fail deployment if a referenced previous module cannot be preserved',async()=>{
 await assert.rejects(preserveRelease(site,'unused',async url=>url===site?new Response('<script src="assets/missing.js"></script>'):new Response('missing',{status:404})),/Cannot preserve deployed asset: 404/);
});
test('allow the first deployment when no previous site exists',async()=>{
 assert.equal(await preserveRelease(site,'unused',async()=>new Response('missing',{status:404})),0);
});
