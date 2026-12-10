import test from 'node:test';
import assert from 'node:assert/strict';
import {Chess} from 'chess.js';
import {importLines,branches,positionAt,profileBook,chooseBook,snapshot,outcome} from '../src/study-core.js';
import {parseGame} from '../src/game.js';

test('recursive PGN retains every sibling and nested variation',()=>{
 const lines=importLines('1.e4 (1.d4 d5 (1...Nf6) 2.c4) e5 (1...c5) 2.Nf3 *');
 assert.equal(lines.length,4);
 assert.deepEqual([...branches(lines,['e4']).keys()].sort(),['c5','e5']);
 assert.deepEqual([...branches(lines,['d4']).keys()].sort(),['Nf6','d5']);
 for(const l of lines)assert.equal(positionAt(l.moves).history().length,l.moves.length);
 assert.throws(()=>importLines('1.e4 (1.d4'));
});
test('rival uses only actual opening replies from the selected side',()=>{
 const g={white:'One',black:'Two',pgn:'[BlackElo "1800"]',moves:['e4','e5','Nf3','Nc6']};
 const book=profileBook([g],'two','b'),c=new Chess();
 assert.equal(book.rating,1800);assert.equal(chooseBook(book.map,c.fen()),null);
 c.move('e4');assert.equal(chooseBook(book.map,c.fen()),'e7e5');
});
test('personal puzzles retain original FEN and engine line; unfinished games are excluded from scores',()=>{
 const pgn='[White "One"]\n[Black "Two"]\n\n1. f3 e5 *',g=parseGame(pgn);
 const before={best:'e2e4',score:{type:'cp',value:22},lines:[{pv:['e2e4','e7e5']}]};
 const r=snapshot(g,pgn,[{kind:'Mistake',accuracy:65}],[before],new Map());
 assert.equal(r.moments[0].fen,g.moves[0].before);assert.equal(r.moments[0].best,'e2e4');assert.equal(outcome(r,'w'),'Unfinished');
});
