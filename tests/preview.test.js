import test from 'node:test';
import assert from 'node:assert/strict';
import {previewSeq,previewBall,previewSnapshot,previewScore,previewAnswer} from '../lib/preview.js';
test('preview is consistent across time, scorecards and answers',()=>{
 const now=Date.parse('2026-12-26T12:00:00Z'),seq=previewSeq(now);
 assert.equal(previewSeq(now+3000),seq+1);
 const snapshot=previewSnapshot(now),score=previewScore(now);
 assert.deepEqual(snapshot.balls.at(-1),previewBall(seq));
 assert.equal(snapshot.balls.at(-1).seq,seq);
 const current=snapshot.balls.filter(b=>b.innings===score.innings);
 assert.equal(current.reduce((n,b)=>n+b.runs,0),score.runs);
 assert.match(previewAnswer('What is the current score?',now),new RegExp(score.runs+'/'+score.wickets));
});
