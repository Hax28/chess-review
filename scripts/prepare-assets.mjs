import {mkdir, readdir, copyFile, writeFile, access} from 'node:fs/promises';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {Chess} from 'chess.js';
const root=dirname(dirname(fileURLToPath(import.meta.url)));
const out=join(root,'public','engine'); await mkdir(out,{recursive:true});
const pkg=join(root,'node_modules','stockfish');
async function find(dir,name){for(const f of await readdir(dir,{withFileTypes:true})){const p=join(dir,f.name);if(f.isFile()&&f.name===name)return p;if(f.isDirectory()){const found=await find(p,name);if(found)return found;}}}
for(const name of ['stockfish-18-lite-single.js','stockfish-18-lite-single.wasm']){const file=await find(pkg,name);if(!file)throw new Error(`Missing Stockfish asset ${name}`);await copyFile(file,join(out,name));}
for(const name of ['COPYING','LICENSE','license.txt','README.md']){const file=await find(pkg,name);if(file)await copyFile(file,join(out,name));}
const target=join(root,'public','openings.json');
try{await access(target);console.log('Using existing opening database.');}catch{
 const rows=[]; const revision='master';
 for(const volume of 'abcde'){
  const url=`https://raw.githubusercontent.com/lichess-org/chess-openings/${revision}/${volume}.tsv`;
  const res=await fetch(url,{signal:AbortSignal.timeout(45000)});if(!res.ok)throw new Error(`Opening data download failed: ${res.status} ${url}. Retry npm run assets.`);
  for(const line of (await res.text()).trim().split(/\r?\n/).slice(1)){const [eco,name,pgn]=line.split('\t');if(!eco||!name||!pgn)continue;try{const c=new Chess();c.loadPgn(pgn);const history=c.history({verbose:true});rows.push({eco,name,fen:c.fen().split(' ').slice(0,4).join(' '),ply:history.length});}catch(e){throw new Error(`Invalid opening dataset row ${eco} ${name}: ${e.message}`);}}
 }
 if(rows.length<3000)throw new Error('Incomplete Lichess dataset');
 await writeFile(target,JSON.stringify(rows));console.log(`Prepared ${rows.length} opening positions.`);
}
await writeFile(join(root,'public','THIRD-PARTY.txt'),`Stockfish 18 lite-single: GPL-3.0; corresponding source and build instructions: https://github.com/nmrugg/stockfish.js (npm stockfish 18.0.8). Upstream: https://github.com/official-stockfish/Stockfish\nLichess chess-openings: CC0 1.0, https://github.com/lichess-org/chess-openings\nOther dependency licenses are in their npm packages.\n`);
console.log('Browser assets ready.');
