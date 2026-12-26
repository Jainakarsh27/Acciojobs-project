import {previewSeq,previewRange,previewSnapshot,previewScore,previewAnswer} from './preview.js';
export function previewApi(req,res){
 const url=new URL(req.url,'https://preview.invalid'),path=url.pathname,now=Date.now();
 res.setHeader('Cache-Control','no-store');
 if(req.method==='GET'){
  if(path==='/api/health')return res.status(200).json({status:'ok',mode:'preview'});
  if(path==='/api/matches/demo/snapshot')return res.status(200).json(previewSnapshot(now));
  if(path==='/api/matches/demo/balls'){
   const since=Number(url.searchParams.get('since')||0),seq=previewSeq(now);
   if(!Number.isSafeInteger(since)||since<0)return res.status(400).json({error:'Invalid sequence'});
   const start=since===0?Math.max(1,(Math.floor((seq-1)/120)-4)*120+1):since+1;
   return res.status(200).json({balls:previewRange(start,Math.min(seq,start+1199))});
  }
  if(path==='/api/matches/demo/scorecard')return res.status(200).json(previewScore(now));
  if(path==='/api/matches/demo/leaderboard')return res.status(200).json({leaderboard:[]});
  if(path==='/api/matches/demo/chat')return res.status(200).json({messages:[]});
  if(path==='/api/matches'){
   const s=previewScore(now);
   return res.status(200).json({matches:[{id:'demo',title:'India vs Australia',venue:'Melbourne Cricket Ground',format:'T20',status:'live',battingTeam:s.battingTeam,innings:s.innings,runs:s.runs,wickets:s.wickets,overs:Math.floor(s.legal/6)+'.'+s.legal%6,runRate:+s.rate.toFixed(2),seq:s.seq}]});
  }
 }
 if(req.method==='POST'&&path==='/api/matches/demo/ask'){
  const question=String(req.body?.question||'').trim();
  if(!question||question.length>400)return res.status(400).json({error:'Enter a question'});
  return res.status(200).json({answer:previewAnswer(question,now)});
 }
 return res.status(503).json({error:'This feature requires the connected match backend. Set BACKEND_URL in Vercel.'});
}
