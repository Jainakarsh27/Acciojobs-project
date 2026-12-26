export function summarize(balls){
 const bat=new Map(),bowl=new Map(),overs=new Map();
 let runs=0,wickets=0,legal=0,extras=0,fours=0,sixes=0;
 for(const b of balls){
  runs+=b.runs;wickets+=b.wicket;legal+=b.legal;extras+=b.legal?0:b.runs;
  const a=bat.get(b.batter)||{name:b.batter,runs:0,balls:0,fours:0,sixes:0,out:false};
  if(b.legal){a.runs+=b.runs;a.balls++;if(b.runs===4)a.fours++;if(b.runs===6)a.sixes++}
  if(b.wicket)a.out=true;
  bat.set(b.batter,a);
  const z=bowl.get(b.bowler)||{name:b.bowler,balls:0,runs:0,wickets:0};
  z.balls+=b.legal;z.runs+=b.runs;z.wickets+=b.wicket;bowl.set(b.bowler,z);
  const o=overs.get(b.overNo)||{over:b.overNo,runs:0,wickets:0,legal:0,total:0};
  o.runs+=b.runs;o.wickets+=b.wicket;o.legal+=b.legal;o.total=runs;overs.set(b.overNo,o);
  if(b.legal&&b.runs===4)fours++;if(b.legal&&b.runs===6)sixes++;
 }
 return {runs,wickets,legal,extras,fours,sixes,rate:legal?runs*6/legal:0,
  batting:[...bat.values()].map(a=>({...a, strikeRate:a.balls?a.runs*100/a.balls:0})),
  bowling:[...bowl.values()].map(z=>({...z, economy:z.balls?z.runs*6/z.balls:0})),
  overs:[...overs.values()]};
}
