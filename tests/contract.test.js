import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
const port=39876,base='http://127.0.0.1:'+port;
const child=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:String(port),DB_PATH:':memory:',NO_SIMULATOR:'1',ADMIN_EMAIL:'admin@example.test',ADMIN_PASSWORD:'admin-password'},stdio:['ignore','pipe','pipe']});
let output='';child.stdout.on('data',d=>output+=d);child.stderr.on('data',d=>output+=d);
async function request(path,body,token){
 const r=await fetch(base+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})});
 return {status:r.status,data:await r.json()};
}
test('match contract, permissions, predictions, chat and ordered fan-out',async()=>{
 try{
  let ready=false;for(let i=0;i<80;i++){try{await request('/api/health');ready=true;break}catch{await new Promise(r=>setTimeout(r,100))}}
  assert.ok(ready,output);
  assert.deepEqual((await request('/api/health')).data,{status:'ok'});
  assert.equal((await request('/api/config')).data.configured,true);
  const match=(await request('/api/matches')).data.matches[0];assert.equal(match.id,'demo');
  const balls=(await request('/api/matches/demo/balls')).data.balls;assert.ok(balls.length>=60);
  const snapshot=(await request('/api/matches/demo/snapshot')).data;
  assert.equal(snapshot.seq,balls.at(-1).seq);assert.equal(snapshot.balls.at(-1).seq,snapshot.seq);
  const scorecard=(await request('/api/matches/demo/scorecard')).data;
  assert.equal(scorecard.runs,match.runs);assert.equal(scorecard.wickets,match.wickets);
  assert.equal(scorecard.batting.reduce((n,b)=>n+b.runs,0)+scorecard.extras,scorecard.runs);
  assert.equal(scorecard.overs.reduce((n,o)=>n+o.runs,0),scorecard.runs);
  assert.deepEqual((await request('/api/matches/demo/balls?since='+balls.at(-1).seq)).data.balls,[]);
  const fan=await request('/api/auth/signup',{name:'Test Fan',email:'fan@example.test',password:'fan-password'});assert.equal(fan.data.user.role,'fan');
  assert.equal((await request('/api/auth/login',{email:'fan@example.test',password:'wrong'})).status,401);
  assert.equal((await request('/api/matches/demo/simulate',{},fan.data.token)).status,403);
  const admin=await request('/api/auth/signup',{name:'Admin',email:'admin@example.test',password:'admin-password'});assert.equal(admin.data.user.role,'admin');
  const legal=balls.filter(b=>b.innings===match.innings).reduce((n,b)=>n+b.legal,0);
  const pick={innings:match.innings,over:Math.ceil(legal/6),bucket:'6-10'};
  assert.equal((await request('/api/matches/demo/predictions',pick,fan.data.token)).status,201);
  assert.equal((await request('/api/matches/demo/predictions',pick,fan.data.token)).status,409);
  assert.equal((await request('/api/matches/demo/chat',{text:'idiot'},fan.data.token)).status,422);
  for(let i=0;i<5;i++)assert.equal((await request('/api/matches/demo/chat',{text:'Great game '+i},fan.data.token)).status,201);
  assert.equal((await request('/api/matches/demo/chat',{text:'Sixth'},fan.data.token)).status,429);
  assert.match((await request('/api/matches/demo/ask',{question:'Who is the top scorer?'})).data.answer,/runs/);
  const clients=Array.from({length:50},()=>new WebSocket('ws://127.0.0.1:'+port+'/ws?matchId=demo&since='+match.seq));
  await Promise.all(clients.map(c=>once(c,'open')));
  const messages=clients.map(c=>once(c,'message'));
  const start=Date.now();
  const simulated=await request('/api/matches/demo/simulate',{},admin.data.token);
  const received=await Promise.all(messages);assert.ok(Date.now()-start<1000);
  for(const [event] of received){const b=JSON.parse(event.data);assert.equal(b.type,'ball');assert.equal(b.seq,simulated.data.ball.seq)}
  clients.forEach(c=>c.close());
  const replay=new WebSocket('ws://127.0.0.1:'+port+'/ws?matchId=demo&since='+match.seq);
  const [event]=await once(replay,'message');assert.equal(JSON.parse(event.data).seq,simulated.data.ball.seq);replay.close();
  // Advance until the predicted over has completed and check its award.
  for(let i=0;i<20;i++){
   const rows=(await request('/api/matches/demo/balls?since='+match.seq)).data.balls;
   const inOver=rows.filter(b=>b.innings===pick.innings&&b.overNo===pick.over);
   if(inOver.reduce((n,b)=>n+b.legal,0)===6){
    const runs=inOver.reduce((n,b)=>n+b.runs,0),actual=runs<=5?0:runs<=10?1:2;
    const expected=Math.abs(actual-1)===0?10:3;
    const ranks=(await request('/api/matches/demo/leaderboard')).data.leaderboard;
    assert.equal(ranks.find(r=>r.name==='Test Fan').points,expected);
    break;
   }
   assert.ok(i<19,'Predicted over did not complete');
   await request('/api/matches/demo/simulate',{},admin.data.token);
  }
 }finally{child.kill()}
});
