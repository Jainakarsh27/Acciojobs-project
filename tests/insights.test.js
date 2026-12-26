import test from 'node:test';
import assert from 'node:assert/strict';
import {summarize} from '../public/insights.js';
test('scorecard aggregates legal balls, extras, boundaries and over totals',()=>{
 const s=summarize([
  {batter:'A',bowler:'B',overNo:0,legal:1,runs:4,wicket:0},
  {batter:'A',bowler:'B',overNo:0,legal:0,runs:1,wicket:0},
  {batter:'A',bowler:'B',overNo:0,legal:1,runs:6,wicket:0},
  {batter:'A',bowler:'B',overNo:0,legal:1,runs:0,wicket:1}
 ]);
 assert.equal(s.runs,11);assert.equal(s.legal,3);assert.equal(s.extras,1);
 assert.equal(s.wickets,1);assert.equal(s.fours,1);assert.equal(s.sixes,1);
 assert.equal(s.batting[0].runs,10);assert.equal(s.batting[0].out,true);
 assert.equal(s.bowling[0].runs,11);assert.equal(s.overs[0].total,11);
});
