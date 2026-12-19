import test from 'node:test';
import assert from 'node:assert/strict';
import {Chess} from './public/chess.mjs';
test('initial legal positions / perft',()=>{const c=new Chess();assert.equal(c.moves().length,20);assert.equal(c.perft(3),8902)});
test('castling',()=>{let c=new Chess('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');c.move('O-O');assert.equal(c.get('f1').type,'r');assert.equal(c.get('g1').type,'k')});
test('en passant',()=>{let c=new Chess();for(let m of ['e4','a6','e5','d5','exd6'])c.move(m);assert.equal(c.get('d5'),undefined);assert.equal(c.get('d6').type,'p')});
test('promotion and undo',()=>{let c=new Chess('4k3/P7/8/8/8/8/8/4K3 w - - 0 1');c.move({from:'a7',to:'a8',promotion:'n'});assert.equal(c.get('a8').type,'n');c.undo();assert.equal(c.get('a7').type,'p')});
test('mate, stalemate, material, repetition',()=>{let c=new Chess();for(let m of ['f3','e5','g4','Qh4#'])c.move(m);assert(c.isCheckmate());assert(new Chess('k7/8/1QK5/8/8/8/8/8 b - - 0 1').isStalemate());assert(new Chess('k7/8/2K5/8/8/8/8/8 w - - 0 1').isInsufficientMaterial());c.reset();for(let m of ['Nf3','Nf6','Ng1','Ng8','Nf3','Nf6','Ng1','Ng8'])c.move(m);assert(c.isThreefoldRepetition())});
