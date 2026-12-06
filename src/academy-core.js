import {Chess} from 'chess.js';
export const initialProgress=()=>({schema:1,rating:800,xp:0,attempts:0,solved:0,streak:0,bestStreak:0,history:{},lessons:{}});
export const levelFor=xp=>Math.floor(Math.max(0,xp)/100)+1;
export const rankFor=level=>['Pawn','Knight','Bishop','Rook','Queen','King','Master tier','Legend tier'][Math.min(7,Math.floor((level-1)/10))];
export const token=m=>m.from+m.to+(m.promotion||'');
export const applyToken=(c,m)=>c.move({from:m.slice(0,2),to:m.slice(2,4),promotion:m[4]});
export function startPuzzle(p){const c=new Chess(p.fen);applyToken(c,p.moves[0]);return {fen:c.fen(),side:c.turn(),step:1,done:false,last:p.moves[0]};}
export function tryPuzzle(p,state,move,{deferReply=false}={}){if(state.done||state.pendingReply)return {ok:false,state};const c=new Chess(state.fen);let m;try{m=c.move(move);}catch{return {ok:false,illegal:true,state};}const u=token(m);if(u!==p.moves[state.step]&&(p.lesson||!c.isCheckmate()))return {ok:false,state};let step=state.step+1,last=u;if(c.isCheckmate()||step>=p.moves.length)return {ok:true,state:{...state,fen:c.fen(),step,done:true,last,previousFen:state.fen,san:m.san,pendingReply:false}};if(deferReply)return {ok:true,state:{...state,fen:c.fen(),step,done:false,last,previousFen:state.fen,san:m.san,pendingReply:true}};last=p.moves[step];applyToken(c,last);step++;return {ok:true,state:{...state,fen:c.fen(),step,done:step>=p.moves.length,last}};}
export function resultProgress(progress,p,{success,assisted=false,rated=true,now=Date.now()}={}){const old=progress.history[p.id],clean=!!success&&!assisted,first=!old,ratedFirst=rated&&!old?.rated;const expected=1/(1+10**((p.rating-progress.rating)/400));const delta=ratedFirst?Math.round(32*((clean?1:0)-expected)):0;const earned=clean&&!old?.solved?20:0;const streak=first?(clean?progress.streak+1:0):progress.streak;const record={solved:!!old?.solved||clean,rated:!!old?.rated||rated,missed:!!old?.missed||!clean,at:now,attempts:(old?.attempts||0)+1};return {...progress,rating:Math.max(100,Math.min(3500,progress.rating+delta)),xp:progress.xp+earned,attempts:progress.attempts+(first?1:0),solved:progress.solved+(clean&&!old?.solved?1:0),streak,bestStreak:Math.max(progress.bestStreak,streak),history:{...progress.history,[p.id]:record}};}
export const THEMES=[['all','All tactics'],['mateIn1','Mate in one'],['mateIn2','Mate in two'],['fork','Fork'],['pin','Pin'],['skewer','Skewer'],['discoveredAttack','Discovered attack'],['sacrifice','Sacrifice'],['defensiveMove','Defense'],['middlegame','Middlegame tactics'],['endgame','Endgame tactics'],['pawnEndgame','Pawn endgame'],['rookEndgame','Rook endgame'],['queenEndgame','Queen endgame'],['promotion','Promotion']];
export function rankedChunks(manifest,target,theme,random=Math.random){return manifest.chunks.filter(c=>theme==='all'||c.themes.includes(theme)).map(c=>({c,score:Math.max(c.min-target,target-c.max,0)+random()*100})).sort((a,b)=>a.score-b.score).map(x=>x.c);}
export const OPENING_LESSONS=[
 {id:'italian',title:'Italian Game',side:'w',san:['e4','e5','Nf3','Nc6','Bc4','Bc5','c3','Nf6','d3'],notes:['Claim central space.','Develop a knight with pressure on e5.','Develop the bishop toward f7.','Prepare a central pawn break.','Support the center and prepare castling.']},
 {id:'london',title:'London System',side:'w',san:['d4','d5','Nf3','Nf6','Bf4','e6','e3','Bd6','Bd3'],notes:['Control the center.','Develop and support d4.','Bring the bishop outside the pawn chain.','Build a solid center.','Develop and prepare to castle.']},
 {id:'ruy',title:'Ruy Lopez',side:'w',san:['e4','e5','Nf3','Nc6','Bb5','a6','Ba4','Nf6','O-O'],notes:['Claim the center.','Attack e5.','Pressure the knight defending e5.','Keep the bishop active.','Safeguard the king.']},
 {id:'caro',title:'Caro-Kann Defense',side:'b',san:['e4','c6','d4','d5','Nc3','dxe4','Nxe4','Bf5'],notes:['Prepare d5.','Challenge the center.','Resolve the central tension.','Develop the bishop before e6.']},
 {id:'sicilian',title:'Sicilian Defense',side:'b',san:['e4','c5','Nf3','d6','d4','cxd4','Nxd4','Nf6','Nc3','a6'],notes:['Fight for d4 asymmetrically.','Support the center.','Exchange the c-pawn for the central d-pawn.','Attack e4 and develop.','Prepare queenside counterplay.']},
 {id:'french',title:'French Defense',side:'b',san:['e4','e6','d4','d5','Nc3','Nf6','Bg5','Be7'],notes:['Prepare a supported d5.','Challenge White’s center.','Develop with pressure on e4.','Break the pin and prepare to castle.']}
];
export function openingPuzzle(lesson){const c=new Chess(),moves=lesson.san.map(s=>token(c.move(s)));return {id:'lesson-'+lesson.id,fen:new Chess().fen(),moves:lesson.side==='w'?['',...moves]:moves,rating:800,themes:['opening'],lesson};}
export function startOpening(p){if(p.lesson.side==='b')return startPuzzle(p);return {fen:p.fen,side:'w',step:1,done:false,last:''};}

// Single-ply state transitions keep the player's move visible before the reply.
export function animatedStart(p){const c=new Chess(p.fen);if(p.lesson?.side==='w')return {...startOpening(p),pendingReply:false};return {fen:p.fen,side:c.turn()==='w'?'b':'w',step:0,done:false,last:'',pendingReply:true};}
export function advanceReply(p,s){if(!s.pendingReply||s.done)return s;const c=new Chess(s.fen),last=p.moves[s.step],m=applyToken(c,last),step=s.step+1;return {...s,fen:c.fen(),step,last,san:m.san,previousFen:s.fen,pendingReply:false,done:step>=p.moves.length||c.isGameOver()};}
// Original coaching annotations. Further reading: Wikibooks Chess Opening Theory.
export const OPENING_COACH = {
  "italian": {
    "plan": "Develop quickly, castle, then prepare d4. This quiet Italian line is not a forced attack.",
    "mistake": "Avoid premature sacrifices on f7 without calculating the defenders and king's escapes.",
    "notes": [
      "e4 claims space, controls d5 and f5, and opens lines for the queen and bishop.",
      "e5 contests the center and controls d4 and f4.",
      "Nf3 develops, attacks e5 and prepares castling.",
      "Nc6 develops and defends e5.",
      "Bc4 targets f7, defended only by the king here, and clears f1 for castling.",
      "Bc5 develops toward f2 and clears the castling path.",
      "c3 prepares a later d4 advance but occupies the natural c3 square of the knight.",
      "Nf6 develops and attacks e4; White must account for that threat.",
      "d3 reinforces e4 and opens the c1 bishop's diagonal. Castle next if safe."
    ]
  },
  "london": {
    "plan": "Develop the bishop outside the pawn chain, support d4, castle, then consider c3, Nbd2 and a later e4 break.",
    "mistake": "Do not play the setup mechanically: watch for early ...c5, ...Qb6 and pressure on b2.",
    "notes": [
      "d4 controls e5 and c5, and opens the c1 bishop.",
      "d5 contests e4 and c4 and establishes a central pawn.",
      "Nf3 develops, defends d4 and controls e5.",
      "Nf6 controls e4 and d5 and prepares development.",
      "Bf4 activates the bishop before e3 blocks its diagonal. It controls e5.",
      "e6 reinforces d5 and opens the f8 bishop, but restricts the c8 bishop.",
      "e3 supports d4 and opens the f1 bishop; the f4 bishop is already outside the pawn chain.",
      "Bd6 challenges White's f4 bishop and develops toward the center.",
      "Bd3 eyes h7 and prepares castling. Be aware that Black can exchange on f4."
    ]
  },
  "ruy": {
    "plan": "Castle, support e4 with Re1 if needed, and build toward a central d4 advance.",
    "mistake": "Do not assume Bxc6 followed by Nxe5 wins a pawn for free; Black may have tactical counterplay.",
    "notes": [
      "e4 claims central space and opens lines for the bishop and queen.",
      "e5 contests White's center and controls d4.",
      "Nf3 attacks e5 and clears g1 for castling.",
      "Nc6 defends e5 and develops toward the center.",
      "Bb5 pressures the knight defending e5. It is not an absolute pin.",
      "a6 asks White to exchange or retreat and gains queenside space.",
      "Ba4 preserves the bishop and its pressure on c6.",
      "Nf6 develops and attacks e4.",
      "O-O secures the king and activates the rook. Re1 may support e4 later."
    ]
  },
  "caro": {
    "plan": "Challenge the center with ...d5, develop the c8 bishop before ...e6, then develop toward castling.",
    "mistake": "After White plays Ng3, check safe retreat squares for the bishop on f5.",
    "notes": [
      "e4 takes space and controls d5 and f5.",
      "c6 prepares a supported ...d5, aiming for a durable central structure.",
      "d4 establishes a two-pawn center and opens the c1 bishop.",
      "d5 challenges e4 directly.",
      "Nc3 develops and defends e4.",
      "dxe4 removes White's e4 pawn and resolves the central tension.",
      "Nxe4 recaptures and centralizes the knight, which controls c5, d6, f6 and g5.",
      "Bf5 develops the light-squared bishop before ...e6 closes the diagonal. It attacks the e4 knight."
    ]
  },
  "sicilian": {
    "plan": "In this Najdorf setup, seek queenside counterplay while watching White's development. Choose ...e5 or ...e6 according to White's setup.",
    "mistake": "Avoid a premature queenside pawn storm if your king is unsafe.",
    "notes": [
      "e4 claims space and opens lines for development.",
      "c5 contests d4 from the flank and creates an asymmetric position.",
      "Nf3 develops and prepares d4.",
      "d6 controls e5 and opens the c8 bishop's diagonal.",
      "d4 challenges Black's c5 pawn and aims to open the center.",
      "cxd4 trades a flank pawn for White's central d-pawn and opens Black's c-file.",
      "Nxd4 recaptures and centralizes the knight.",
      "Nf6 develops and attacks e4.",
      "Nc3 develops the other knight and defends e4.",
      "a6 discourages Nb5 and Bb5 and prepares possible ...b5 expansion. This is the Najdorf move order."
    ]
  },
  "french": {
    "plan": "Attack White's pawn center with ...c5 and sometimes ...f6. Develop carefully and find a role for the light-squared bishop.",
    "mistake": "Avoid passive moves that ignore the center and leave the c8 bishop trapped behind e6.",
    "notes": [
      "e4 takes central space and opens the f1 bishop.",
      "e6 prepares ...d5 and opens the f8 bishop but restricts the c8 bishop.",
      "d4 builds a broad pawn center and opens the c1 bishop.",
      "d5 attacks e4 and challenges the center.",
      "Nc3 develops and protects e4.",
      "Nf6 develops and adds pressure on e4.",
      "Bg5 pins the f6 knight to the queen, making a knight move potentially costly.",
      "Be7 interposes the bishop between the knight and queen, easing the pin and preparing castling."
    ]
  }
};
export const OPENING_THEORY_URL='https://en.wikibooks.org/wiki/Chess_Opening_Theory';
export function lessonFrames(lesson){const c=new Chess(),coach=OPENING_COACH[lesson.id],frames=[{fen:c.fen(),last:'',san:'',note:coach?.plan||'Study the position. Use Next move to see each move and its purpose.',side:lesson.side}];let ours=0;for(const [i,san] of lesson.san.entries()){const before=c.fen(),m=c.move(san),own=m.color===lesson.side;const fallback=own?lesson.notes[ours++]:'The opponent develops or contests the center.';frames.push({fen:c.fen(),previousFen:before,last:token(m),san:m.san,side:lesson.side,color:m.color,note:coach?.notes[i]||fallback});}return frames;}
