import {mkdir, readdir, copyFile, writeFile, access} from 'node:fs/promises';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {Chess} from 'chess.js';
const root=dirname(dirname(fileURLToPath(import.meta.url)));
const out=join(root,'public','engine'); await mkdir(out,{recursive:true});
const pkg=join(root,'node_modules','stockfish');
async function find(dir,name){for(const f of await readdir(dir,{withFileTypes:true})){const p=join(dir,f.name);if(f.isFile()&&f.name===name)return p;if(f.isDirectory()){const found=await find(p,name);if(found)return found;}}}
for(const [version,folder] of [[19,pkg],[18,join(root,'node_modules','stockfish18')]]){
 const bin=join(folder,'bin');
 const files=await readdir(bin);
 for(const build of ['single','lite-single']){
  const base='stockfish-'+version+'-'+build;
  const wasm=files.filter(name=>name.startsWith(base+'.wasm')||name.startsWith(base+'-part')&&name.endsWith('.wasm'));
  if(!wasm.length)throw Error('Missing WASM for '+base);
  for(const name of [base+'.js',...wasm])await copyFile(join(bin,name),join(out,name));
 }
 const license=await find(folder,'Copying.txt');
 if(license)await copyFile(license,join(out,'Stockfish-'+version+'-COPYING.txt'));
}
const target=join(root,'public','openings.json');
try{await access(target);await access(join(root,'public','opening-lines.json'));console.log('Using existing opening database.');}catch{
 const rows=[], lines=[]; const revision='master';
 for(const volume of 'abcde'){
  const url=`https://raw.githubusercontent.com/lichess-org/chess-openings/${revision}/${volume}.tsv`;
  const res=await fetch(url,{signal:AbortSignal.timeout(45000)});if(!res.ok)throw new Error(`Opening data download failed: ${res.status} ${url}. Retry npm run assets.`);
  for(const line of (await res.text()).trim().split(/\r?\n/).slice(1)){const [eco,name,pgn]=line.split('\t');if(!eco||!name||!pgn)continue;try{const c=new Chess();c.loadPgn(pgn);const history=c.history({verbose:true});lines.push({eco,name,moves:history.map(m=>m.san)});rows.push({eco,name,fen:c.fen().split(' ').slice(0,4).join(' '),ply:history.length});}catch(e){throw new Error(`Invalid opening dataset row ${eco} ${name}: ${e.message}`);}}
 }
 if(rows.length<3000)throw new Error('Incomplete Lichess dataset');
 await writeFile(join(root,'public','opening-lines.json'),JSON.stringify(lines));await writeFile(target,JSON.stringify(rows));console.log(`Prepared ${rows.length} opening positions.`);
}
await writeFile(join(root,'public','THIRD-PARTY.txt'),`Stockfish 18.0.8 (https://github.com/nmrugg/stockfish.js/tree/v18.0.8) and Stockfish 19 lite-single and full single: GPL-3.0; corresponding source and build instructions: https://github.com/nmrugg/stockfish.js/tree/v19.0.1 (npm stockfish 19.0.1). Upstream: https://github.com/official-stockfish/Stockfish\nLichess chess-openings: CC0 1.0, https://github.com/lichess-org/chess-openings\nOther dependency licenses are in their npm packages.\n`);
console.log('Browser assets ready.');

const pieceRevision='52cdc1dda9c0690f1d06e5cef0da690999399288';
const pieceCodes=["wP","wN","wB","wR","wQ","wK","bP","bN","bB","bR","bQ","bK"];
async function downloadPieceAsset(url,destination,svg=false){
 try{await access(destination);return;}catch{}
 const response=await fetch(url,{signal:AbortSignal.timeout(45000)});
 if(!response.ok)throw Error('Piece asset download failed: '+response.status+' '+url);
 const data=await response.text();
 if(svg&&(!data.includes('<svg')||!data.includes('</svg>')||/<script|<foreignObject/i.test(data)))throw Error('Invalid piece SVG: '+url);
 await writeFile(destination,data);
}
for(const [theme,folder] of Object.entries({classic:'cburnett',chessnut:'chessnut'})){
 const dir=join(root,'public','pieces',theme);await mkdir(dir,{recursive:true});
 await Promise.all(pieceCodes.map(code=>downloadPieceAsset('https://raw.githubusercontent.com/lichess-org/lila/'+pieceRevision+'/public/piece/'+folder+'/'+code+'.svg',join(dir,code+'.svg'),true)));
}
await downloadPieceAsset('https://raw.githubusercontent.com/spdx/license-list-data/main/text/GPL-2.0-or-later.txt',join(root,'public','pieces','classic','LICENSE.txt'));
await downloadPieceAsset('https://raw.githubusercontent.com/LexLuengas/chessnut-pieces/master/LICENSE.txt',join(root,'public','pieces','chessnut','LICENSE.txt'));
console.log('Classic and Chessnut piece assets ready.');
