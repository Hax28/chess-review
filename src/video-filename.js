// Local-device timestamps and filesystem-safe titles; repeated downloads in the
// same second get a suffix. Browsers also resolve existing-file collisions.
export function safeVideoTitle(title){
 return Array.from(String(title||'').normalize('NFKC').trim().replace(/[<>:"/\\|?*\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,'-').replace(/-+/g,'-').replace(/^[. -]+|[. -]+$/g,'')).slice(0,100).join('').replace(/[. -]+$/g,'')||'Chess-Review';
}
export function videoFilename(title,ext,date=new Date(),serial=1){
 const pad=n=>String(n).padStart(2,'0');
 const stamp=date.getFullYear()+'-'+pad(date.getMonth()+1)+'-'+pad(date.getDate())+'_'+pad(date.getHours())+'-'+pad(date.getMinutes())+'-'+pad(date.getSeconds());
 return safeVideoTitle(title)+'_'+stamp+(serial>1?'_'+pad(serial):'')+'.'+(ext==='mp4'?'mp4':'webm');
}
export function makeDownloadNamer(){
 let stamp='',counts=new Map();
 return (title,ext,date=new Date())=>{const time=videoFilename('',ext,date).slice('Chess-Review'.length+1,-(ext==='mp4'?4:5));if(time!==stamp){stamp=time;counts=new Map();}const base=videoFilename(title,ext,date),n=(counts.get(base)||0)+1;counts.set(base,n);return videoFilename(title,ext,date,n);};
}
export const nextVideoFilename=makeDownloadNamer();
