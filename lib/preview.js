import {summarize} from '../public/insights.js';
const epoch=Date.parse('2026-12-21T00:00:00Z');
const india=['R. Sharma','S. Gill','V. Kohli','S. Yadav','H. Pandya'];
const australia=['T. Head','M. Marsh','M. Labuschagne','G. Maxwell','T. David'];
const bowlIndia=['J. Bumrah','M. Siraj','K. Yadav','R. Jadeja','A. Patel'];
const bowlAus=['M. Starc','P. Cummins','A. Zampa','J. Hazlewood','G. Maxwell'];
const pattern=[1,0,4,1,2,0,1,4,0,1,6,1,0,2,1,4,1,0,2,1,0,4,1,1,2,0,1,6,1,0];
const dismissals=[30,61,92,115];
export function previewSeq(now=Date.now()){return Math.max(1,Math.floor((now-epoch)/3000))}
export function previewBall(seq){
 const index=seq-1,innings=Math.floor(index/120)+1,ball=index%120,overNo=Math.floor(ball/6);
 const wicket=dismissals.includes(ball)?1:0;
 const batter=(innings%2?india:australia)[dismissals.filter(n=>n<ball).length];
 const bowler=(innings%2?bowlAus:bowlIndia)[overNo%5];
 const runs=wicket?0:pattern[index%pattern.length];
 const result=wicket?'WICKET':runs===4?'FOUR':runs===6?'SIX':runs===0?'Dot ball':runs+' run'+(runs===1?'':'s');
 return {seq,matchId:'demo',innings,overNo,legal:1,runs,wicket,batter,bowler,
  commentary:wicket?bowler+' removes '+batter+'. A breakthrough!':bowler+' to '+batter+'. '+result+'.',created:epoch+seq*3000};
}
export function previewRange(start,end){
 return Array.from({length:Math.max(0,end-start+1)},(_,i)=>previewBall(start+i));
}
export function previewSnapshot(now=Date.now()){
 const seq=previewSeq(now),innings=Math.floor((seq-1)/120)+1;
 return {seq,balls:previewRange(Math.max(1,(innings-5)*120+1),seq)};
}
export function previewScore(now=Date.now()){
 const seq=previewSeq(now),innings=Math.floor((seq-1)/120)+1;
 return {seq,innings,battingTeam:innings%2?'India':'Australia',...summarize(previewRange((innings-1)*120+1,seq))};
}
export function previewAnswer(question,now=Date.now()){
 const s=previewScore(now),q=question.toLowerCase();
 if(/top scorer|highest scor|most runs|leading batter/.test(q)){
  const top=[...s.batting].sort((a,b)=>b.runs-a.runs)[0];
  if(top)return top.name+' leads the current innings with '+top.runs+' runs.';
 }
 if(/run rate|run-rate/.test(q))return 'The current run rate is '+s.rate.toFixed(2)+' runs per over.';
 if(/wicket|how many out/.test(q))return 'The batting side has lost '+s.wickets+' wickets in this innings.';
 if(/current score|what.*score|how many runs/.test(q))return 'The current score is '+s.runs+'/'+s.wickets+' after '+Math.floor(s.legal/6)+'.'+s.legal%6+' overs.';
 return 'I can answer questions about the current score, wickets, run rate and top scorer.';
}
