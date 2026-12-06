import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {Readable} from 'node:stream';
import {createZstdDecompress} from 'node:zlib';
import {Chess} from 'chess.js';
const out=resolve('public/academy'),url='https://database.lichess.org/lichess_db_puzzle.csv.zst',TARGET=50000;
await mkdir(out,{recursive:true});
let existing;try{existing=JSON.parse(await readFile(resolve(out,'manifest.json'),'utf8'));}catch{}
if(existing?.count===TARGET&&existing?.schema===1){console.log('Using cached '+TARGET+' academy puzzles');process.exit(0);}
const groups=Array.from({length:5},()=>[]),ids=new Set(),band=r=>r<1000?0:r<1400?1:r<1800?2:r<2200?3:4;
const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),240000);
let src,dec,scanned=0,accepted=0;
function add(line){scanned++;const [id,fen,moves,rating,,popularity,plays,themes]=line.trim().split(',');const r=Number(rating),b=band(r);if(!/^[a-zA-Z0-9]{5}$/.test(id)||!Number.isFinite(r)||r<400||r>3500||Number(popularity)<60||Number(plays)<15||!themes||ids.has(id)||groups[b].length>=10000)return;const lineMoves=moves.split(' ');if(lineMoves.length<2||lineMoves.length%2!==0||lineMoves.some(m=>!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m)))return;
 try{const c=new Chess(fen);for(const m of lineMoves)c.move({from:m.slice(0,2),to:m.slice(2,4),promotion:m[4]});}catch{return;}
 ids.add(id);groups[b].push({id,fen,moves:lineMoves,rating:r,themes:themes.split(' ')});accepted++;
}
try{const response=await fetch(url,{signal:controller.signal});if(!response.ok||!response.body)throw Error('Lichess dataset HTTP '+response.status);src=Readable.fromWeb(response.body);dec=createZstdDecompress();src.on('error',e=>dec.destroy(e));src.pipe(dec);let pending='';for await(const chunk of dec){pending+=chunk.toString('utf8');let i;while((i=pending.indexOf('\n'))>=0){add(pending.slice(0,i));pending=pending.slice(i+1);if(accepted>=TARGET)break;}if(accepted>=TARGET)break;if(scanned>1000000)throw Error('Could not fill all rating bands after one million rows');}if(accepted!==TARGET)throw Error('Incomplete puzzle pack '+accepted+'/'+TARGET);}
finally{clearTimeout(timeout);src?.destroy();dec?.destroy();controller.abort();}
const chunks=[];for(let b=0;b<groups.length;b++){groups[b].sort((a,b)=>a.rating-b.rating);for(let i=0;i<groups[b].length;i+=250){const rows=groups[b].slice(i,i+250),file='puzzles-'+b+'-'+(i/250)+'.json';await writeFile(resolve(out,file),JSON.stringify(rows));chunks.push({file,count:rows.length,min:rows[0].rating,max:rows.at(-1).rating,themes:[...new Set(rows.flatMap(p=>p.themes))]});}}
await writeFile(resolve(out,'manifest.json'),JSON.stringify({schema:1,count:accepted,source:url,license:'CC0',chunks}));console.log('Prepared '+accepted+' validated Lichess puzzles across '+chunks.length+' lazy-loaded chunks.');
