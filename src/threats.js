import {Chess} from 'chess.js';
export const THREAT_COLORS={opponent:'#ef5350',opportunity:'#e6ad35',brilliant:'#25cad6',recommended:'#39c58b'};
const values={p:1,n:3,b:3,r:5,q:9,k:100},names={p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'};
const other=c=>c==='w'?'b':'w',pieces=c=>c.board().flat().filter(Boolean);
const square=(x,y)=>String.fromCharCode(97+x)+(y+1),inside=(x,y)=>x>=0&&x<8&&y>=0&&y<8;
const xy=s=>[s.charCodeAt(0)-97,+s[1]-1];
function pinLines(c,side){
 const out=[],enemy=other(side),king=pieces(c).find(p=>p.color===enemy&&p.type==='k');if(!king)return out;
 const [kx,ky]=xy(king.square);
 for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
  let pinned=null;
  for(let x=kx+dx,y=ky+dy;inside(x,y);x+=dx,y+=dy){
   const s=square(x,y),p=c.get(s);if(!p)continue;
   if(!pinned&&p.color===enemy){pinned={...p,square:s};continue;}
   if(pinned&&p.color===side&&(p.type==='q'||p.type===(dx&&dy?'b':'r')))out.push({from:s,to:pinned.square,king:king.square,kind:'pin',score:12+values[pinned.type],label:names[p.type]+' pins '+names[pinned.type]+' to king'});
   break;
  }
 }
 return out;
}
// Shared geometric line motifs. A rear target is conditional, not directly attacked.
export function slidingMotifs(c,side){
 if(typeof c==='string')c=new Chess(c);
 const out=[],enemy=other(side),absolutePins=new Map(pinLines(c,enemy).map(p=>[p.to,p]));
 for(const a of pieces(c).filter(p=>p.color===side&&'brq'.includes(p.type))){
  const [sx,sy]=xy(a.square),pin=absolutePins.get(a.square);
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
   if(a.type==='b'&&!(dx&&dy)||a.type==='r'&&dx&&dy)continue;
   if(pin){const [kx,ky]=xy(pin.king);if((sx-kx)*dy!==(sy-ky)*dx)continue;}
   let front=null;
   for(let x=sx+dx,y=sy+dy;inside(x,y);x+=dx,y+=dy){
    const sq=square(x,y),p=c.get(sq);if(!p)continue;if(p.color!==enemy)break;
    if(!front){front={...p,square:sq};continue;}
    const kind=p.type==='k'&&front.type!=='k'?'pin':values[front.type]>values[p.type]&&values[p.type]>=3?'skewer':values[front.type]<values[p.type]&&front.type!=='k'&&values[p.type]>=5?'pin':null;
    if(kind)out.push({kind,from:a.square,to:front.square,behind:sq,endSquare:sq,primaryTarget:front.square,secondaryTarget:sq,score:40+values[p.type]+Math.min(15,values[front.type]),label:names[a.type]+(kind==='pin'?' pins ':' skewers ')+names[front.type]+' to '+names[p.type]});
    break;
   }
  }
 }
 return out;
}
export const arrowEndpoint=a=>a.behind||a.endSquare||a.to;
export const tacticSquares=a=>[...new Set([a.from||a.startSquare,a.to||a.endSquare,a.behind].filter(Boolean))];
// Actual checks have priority over speculative tactics; mate ends all further threats.
export function kingAttackArrows(fen){
 const c=typeof fen==='string'?new Chess(fen):fen;
 if(!c.isCheck())return [];
 const king=pieces(c).find(p=>p.type==='k'&&p.color===c.turn());if(!king)return [];
 const mate=c.isCheckmate();
 return c.attackers(king.square,other(c.turn())).map(from=>({from,to:king.square,startSquare:from,endSquare:king.square,kind:'check',mate,score:1000,role:'check',color:'#ef4444',label:mate?'Checkmate':'Check'}));
}
export function isBackRankMate(fen){
 const c=typeof fen==='string'?new Chess(fen):fen;if(!c.isCheckmate())return false;
 const a=kingAttackArrows(c),king=a[0]?.to;if(!king||king[1]!== (c.turn()==='w'?'1':'8'))return false;
 if(!a.some(x=>x.from[1]===king[1]&&['r','q'].includes(c.get(x.from)?.type)))return false;
 const [kx,ky]=xy(king),dy=c.turn()==='w'?1:-1;
 return [-1,0,1].filter(dx=>inside(kx+dx,ky+dy)).every(dx=>c.get(square(kx+dx,ky+dy))?.color===c.turn());
}
// Geometric attack candidates, not an engine proof of a winning tactic.
// For the side to move, require legal captures (except king check indicators).
export function positionThreats(fen,side,previousFen=null){
 const c=new Chess(fen),before=previousFen?new Chess(previousFen):null,enemy=other(side),all=pieces(c),legal=c.turn()===side?new Set(c.moves({verbose:true}).filter(m=>m.captured).map(m=>m.from+m.to)):null;
 if(c.isGameOver())return c.isCheckmate()&&side===other(c.turn())?kingAttackArrows(c):[];
 const motifs=slidingMotifs(c,side),pinMap=new Map(pinLines(c,enemy).map(p=>[p.to,p]));
 const legalGeometry=(from,to)=>{const pin=pinMap.get(from);if(!pin)return true;const [x,y]=xy(from),[a,b]=xy(pin.king),[u,v]=xy(to);return (x-a)*(v-b)===(y-b)*(u-a);};
 const result=[];
 for(const p of all.filter(p=>p.color===enemy)){
  for(const from of c.attackers(p.square,side)){
   const a=c.get(from);if(!a||!legalGeometry(from,p.square))continue;
   if(p.type==='k'){if(c.turn()!==enemy||!c.isCheck())continue;result.push({from,to:p.square,kind:'check',score:100,label:names[a.type]+' checks king'});continue;}
   if(legal&&!legal.has(from+p.square))continue;
   const defended=c.isAttacked(p.square,enemy),gain=values[p.type]-values[a.type];
   if((defended&&gain<=0)||(!defended&&values[p.type]<3))continue;
   const discovered=before&&before.get(from)?.color===side&&before.get(from)?.type===a.type&&before.get(p.square)?.color===enemy&&!before.attackers(p.square,side).includes(from)&&['r','b','q'].includes(a.type);
   result.push({from,to:p.square,kind:discovered?'discovered':'attack',score:values[p.type]*2+Math.max(0,gain)+(defended?0:3)+(discovered?6:0),label:names[a.type]+' attacks '+names[p.type]+(defended?' (defended)':' (undefended)')});
  }
 }
 const bySource=new Map();for(const a of result){if(!bySource.has(a.from))bySource.set(a.from,[]);bySource.get(a.from).push(a);}
 for(const group of bySource.values())if(group.length>=2&&group.filter(a=>a.kind==='check'||values[c.get(a.to)?.type]>=3).length>=2)for(const a of group){a.score+=9;if(a.kind!=='check')a.kind='fork';}
 const unique=new Map();for(const a of [...result,...motifs].sort((a,b)=>b.score-a.score||a.from.localeCompare(b.from)||a.to.localeCompare(b.to))){const key=a.from+a.to+(a.kind==='check'?'check':'');if(!unique.has(key))unique.set(key,a);}
 return [...unique.values()];
}
export function threatArrows(fen,{perspective,previousFen=null,opponent=true,opportunities=true,brilliantSide=null,limit=4}={}){
 const c=new Chess(fen),side=perspective||c.turn(),annotate=(a,role)=>({...a,role,startSquare:a.from,endSquare:arrowEndpoint(a),color:a.kind==='check'?'#ef4444':THREAT_COLORS[role]});
 const checks=kingAttackArrows(c).map(a=>annotate(a,side===c.turn()?'opponent':'opportunity'));
 if(c.isCheckmate())return checks;if(c.isGameOver())return [];
 const red=opponent?positionThreats(fen,other(side),previousFen).map(a=>annotate(a,brilliantSide===other(side)?'brilliant':'opponent')):[];
 const gold=opportunities?positionThreats(fen,side,previousFen).map(a=>annotate(a,brilliantSide===side?'brilliant':'opportunity')):[];
 // Keep both perspectives visible while respecting the global arrow cap.
 const cap=Math.max(checks.length,1,Math.min(8,limit)),out=[...checks];
 const r=red.filter(a=>a.kind!=='check'),g=gold.filter(a=>a.kind!=='check');
 if(r.length&&g.length&&cap-out.length>=2){out.push(r.shift(),g.shift());}
 return out.concat([...r,...g].sort((a,b)=>b.score-a.score)).slice(0,cap);
}
export function previewThreatMove(fen,token){
 const c=new Chess(fen);try{const m=c.move({from:token.slice(0,2),to:token.slice(2,4),promotion:token[4]});return {fen:c.fen(),move:m,arrows:threatArrows(c.fen(),{perspective:m.color,previousFen:fen})};}catch{return null;}
}
export function threatLine(fen,pv=[]){
 const c=new Chess(fen),out=[];
 for(const token of pv.slice(0,12)){try{const m=c.move({from:token.slice(0,2),to:token.slice(2,4),promotion:token[4]});out.push({fen:c.fen(),move:m,token});}catch{break;}}
 return out;
}

// Suggested teaching horizons, not a measurement of human calculation ability.
// Depth is Stockfish's search setting, plies are the playback limit after the trial move.
export function previewLevel(elo=1500){const n=Math.max(300,Math.min(3200,Number(elo)||1500));return n<1000?{plies:4,depth:12}:n<1600?{plies:6,depth:14}:n<2200?{plies:8,depth:16}:{plies:12,depth:18};}
export function continuationOptions(fen,lines=[],maxPlies=8){
 const seen=new Set(),out=[];
 for(const line of [...lines].sort((a,b)=>(a.rank??99)-(b.rank??99))){
  const steps=threatLine(fen,line.pv||[]).slice(0,maxPlies);if(!steps.length||seen.has(steps[0].token))continue;
  seen.add(steps[0].token);out.push({steps,score:line.score,depth:line.depth,rank:out.length+1});if(out.length===3)break;
 }
 return out;
}

// Mirror visible arrow endpoints with square highlights. Check takes priority.
export function boardHighlights(fen,{last=null,arrows=[],showArrows=true,showLast=true}={}){
 const c=new Chess(fen),styles={};
 const mark=(sq,color,alpha='88')=>{if(/^[a-h][1-8]$/.test(sq||'')&&/^#[0-9a-f]{6}$/i.test(color||''))styles[sq]={backgroundColor:color+alpha,boxShadow:'inset 0 0 0 3px '+color};};
 if(showLast&&last){mark(last.from,'#e4c557','88');mark(last.to,'#e4c557','99');}
 if(showArrows&&!c.isGameOver())for(const a of arrows){mark(a.from||a.startSquare,a.color,'55');mark(a.to||a.endSquare,a.color,'99');if(a.behind)mark(a.behind,a.color,'88');}
 if(c.isCheck()){const king=pieces(c).find(p=>p.type==='k'&&p.color===c.turn());if(king){for(const from of c.attackers(king.square,other(c.turn())))mark(from,'#ef4444','77');mark(king.square,'#ef4444','cc');}}
 return styles;
}
