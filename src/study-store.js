let opening;
function database(){
 if(!opening)opening=new Promise((resolve,reject)=>{
  const request=indexedDB.open('chess-review-study',1);
  request.onupgradeneeded=()=>request.result.createObjectStore('games',{keyPath:'id'});
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>{opening=null;reject(request.error);};
 });
 return opening;
}
export async function readHistory(){
 const db=await database();
 return new Promise((resolve,reject)=>{const r=db.transaction('games').objectStore('games').getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
}
export async function writeHistory(rows){
 const db=await database();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('games','readwrite'),store=tx.objectStore('games');
  for(const row of rows){
   const request=store.get(row.id);request.onsuccess=()=>{
    const existing=request.result;
    if(!existing||row.reviewed>=existing.reviewed)store.put({...existing,...row});
   };
  }
  tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||Error('Saving was interrupted.'));
 });
}
