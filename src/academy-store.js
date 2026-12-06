const DB='chess-training-academy',STORE='records';let opening;
function db(){if(!opening)opening=new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);}).catch(e=>{opening=null;throw e;});return opening;}
async function transaction(mode,work){const d=await db();return new Promise((resolve,reject)=>{const t=d.transaction(STORE,mode),r=work(t.objectStore(STORE));t.oncomplete=()=>resolve(r.result);t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error||Error('Local database aborted'));});}
export const readLocal=key=>transaction('readonly',s=>s.get(key));
export const writeLocal=(key,value)=>transaction('readwrite',s=>s.put(value,key));
export async function loadPack(file){if(!/^puzzles-\d+-\d+\.json$/.test(file))throw Error('Invalid puzzle pack');const key='pack:'+file;let cached;try{cached=await readLocal(key);}catch{}if(cached?.length)return cached;const r=await fetch(import.meta.env.BASE_URL+'academy/'+file);if(!r.ok)throw Error('Puzzle pack unavailable');const data=await r.json();try{await writeLocal(key,data);}catch{}return data;}
