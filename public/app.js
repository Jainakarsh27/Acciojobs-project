import {summarize} from './insights.js';
const $=id=>document.getElementById(id);
let token=localStorage.getItem('krikbuzz-token')||'',user=null,balls=[],lastSeq=0,socket,choice='',target=null,signup=false,retry=1000;
let coverage='feed',feedLimit=6,filter='all',selectedInnings=null,followed=localStorage.getItem('krikbuzz-follow')==='1',toastTimer;
let renderPending=false;
let websocketOrigin=null;
let previewMode=false,pollTimer=null;
const headers=()=>({'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})});
async function api(path,body){
 const r=await fetch('/api'+path,{method:body===undefined?'GET':'POST',headers:headers(),...(body===undefined?{}:{body:JSON.stringify(body)})});
 let data;
 try{data=await r.json()}catch{throw Error('The match service returned an unexpected response. Please try again.')}
 if(!r.ok)throw Error(data.error||'Request failed');return data;
}
const base='/matches/demo';
function message(id,text){$(id).textContent=text}
function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n}
function renderScore(){
 const last=balls.at(-1);if(!last)return;
 const current=balls.filter(b=>b.innings===last.innings);
 const legal=current.reduce((n,b)=>n+b.legal,0),runs=current.reduce((n,b)=>n+b.runs,0),wickets=current.reduce((n,b)=>n+b.wicket,0);
 message('score',runs+'/'+wickets);message('overs',Math.floor(legal/6)+'.'+legal%6+' overs');
 message('rate',legal?(runs*6/legal).toFixed(2):'0.00');message('batting',last.innings%2?'India':'Australia');
 message('last',last.wicket?'W':!last.legal?'Wd':String(last.runs));
 const currentOver=Math.floor(legal/6);
 const next=currentOver+(current.some(b=>b.overNo===currentOver)?1:0);
 const nextInnings=next>=20||wickets>=10?last.innings+1:last.innings;
 const t={innings:nextInnings,over:nextInnings!==last.innings?0:next};
 if(!target||target.innings!==t.innings||target.over!==t.over){choice='';target=t;renderBuckets()}
 message('prediction-target','Innings '+target.innings+' · Over '+(target.over+1)+' · Predict total runs.');
 renderInsights(current);
}
function renderInsights(current){
 const s=summarize(current),last=current.at(-1);
 message('metric-rate',s.rate.toFixed(2));
 message('metric-proj',s.legal?String(Math.round(s.rate*20)):'—');
 message('metric-wickets',String(Math.max(0,10-s.wickets)));
 message('metric-boundaries',String(s.fours+s.sixes));
 message('boundary-detail',s.fours+' fours · '+s.sixes+' sixes');
 message('tracker-over','Over '+(last.overNo+1));
 const tracker=$('tracker-balls');tracker.replaceChildren();
 const deliveries=current.filter(b=>b.overNo===last.overNo);
 for(const b of deliveries.slice(-6)){
  const chip=el('span','tracker-chip '+(b.wicket?'out':!b.legal?'wide':b.runs>=4?'boundary':''),b.wicket?'W':!b.legal?'Wd':String(b.runs));
  tracker.append(chip);
 }
 for(let i=deliveries.length;i<6;i++)tracker.append(el('span','tracker-chip pending','·'));
 if(coverage==='scorecard')renderSelectedScorecard();
 if(coverage==='analysis')renderCharts(s);
}
function makeTable(headers,rows){
 const wrap=el('div','table-wrap'),table=el('table','stats-table'),head=el('thead'),tr=el('tr');
 headers.forEach(h=>tr.append(el('th','',h)));head.append(tr);table.append(head);
 const body=el('tbody');rows.forEach(row=>{const r=el('tr');row.forEach(v=>r.append(el('td','',String(v))));body.append(r)});table.append(body);wrap.append(table);return wrap;
}
function renderScorecard(s){
 const box=$('scorecard-content');box.replaceChildren();
 box.append(el('h3','section-title','Batting'),makeTable(['Batter','R','B','4s','6s','SR'],s.batting.map(b=>[b.name+(b.out?'':' *'),b.runs,b.balls,b.fours,b.sixes,b.strikeRate.toFixed(1)])));
 box.append(el('p','table-note','* Still batting · Extras '+s.extras));
 box.append(el('h3','section-title','Bowling'),makeTable(['Bowler','O','R','W','Econ'],s.bowling.map(b=>[b.name,Math.floor(b.balls/6)+'.'+b.balls%6,b.runs,b.wickets,b.economy.toFixed(2)])));
}
function renderSelectedScorecard(){
 if(!balls.length)return;
 const current=balls.at(-1).innings,select=$('innings-select');
 const available=[...new Set(balls.map(b=>b.innings))].reverse().slice(0,5).filter(n=>{
  const s=summarize(balls.filter(b=>b.innings===n));return n===current||s.legal>=120||s.wickets>=10;
 });
 if(selectedInnings===null||!available.includes(selectedInnings))selectedInnings=current;
 select.replaceChildren();
 for(const n of available){const o=el('option','',n+' · '+(n%2?'India':'Australia'));o.value=n;o.selected=n===selectedInnings;select.append(o)}
 renderScorecard(summarize(balls.filter(b=>b.innings===selectedInnings)));
}
$('innings-select').onchange=()=>{selectedInnings=Number($('innings-select').value);renderSelectedScorecard()};
function renderCharts(s){
 const count=Number($('chart-range').value),data=s.overs.slice(-count),chart=$('run-chart'),barsBox=$('over-chart');
 chart.replaceChildren();barsBox.replaceChildren();if(!data.length)return;
 const max=Math.max(20,...data.map(d=>d.total)),top=Math.ceil(max/20)*20;
 const w=600,h=205,left=42,right=14,base=174,plotH=145,plotW=w-left-right;
 const points=data.map((d,i)=>[left+(i+1)*plotW/data.length,base-d.total/top*plotH]);
 const initial=data[0].total-data[0].runs;
 points.unshift([left,base-initial/top*plotH]);
 const line=points.map(([x,y])=>x.toFixed(1)+','+y.toFixed(1)).join(' ');
 const grid=Array.from({length:5},(_,i)=>{const y=base-i*plotH/4;return '<line x1="'+left+'" y1="'+y+'" x2="586" y2="'+y+'" stroke="currentColor" opacity=".15"/><text x="34" y="'+(y+4)+'" text-anchor="end">'+Math.round(top*i/4)+'</text>'}).join('');
 const labels=data.filter((_,i)=>i===0||i===data.length-1||(i+1)%5===0).map(d=>{const i=data.indexOf(d);return '<text x="'+(left+(i+1)*plotW/data.length)+'" y="198" text-anchor="middle">'+(d.over+1)+'</text>'}).join('');
 chart.innerHTML='<svg viewBox="0 0 600 205" role="img" aria-label="Cumulative runs by over"><defs><linearGradient id="chart-fill" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#36a481" stop-opacity=".38"/><stop offset="1" stop-color="#36a481" stop-opacity=".02"/></linearGradient></defs>'+grid+'<polygon points="'+left+','+base+' '+line+' 586,'+base+'" fill="url(#chart-fill)"/><polyline points="'+line+'" fill="none" stroke="#2b9978" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>'+labels+'</svg>';
 const maxOver=Math.max(12,...data.map(d=>d.runs));
 data.forEach(d=>{const col=el('div','over-bar-col');const bar=el('span','over-bar'+(d.wickets?' has-wicket':''));bar.style.height=Math.max(3,d.runs/maxOver*92)+'px';bar.title='Over '+(d.over+1)+': '+d.runs+' runs';col.append(bar,el('small','',String(d.over+1)));barsBox.append(col)});
}
function selectCoverage(view,focus=false){
 coverage=view;
 for(const tab of document.querySelectorAll('[data-view]')){
  const active=tab.dataset.view===view;tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;
  $('view-'+tab.dataset.view).hidden=!active;if(active&&focus)tab.focus();
 }
 if(balls.length)renderInsights(balls.filter(b=>b.innings===balls.at(-1).innings));
}
document.querySelectorAll('[data-view]').forEach((tab,i,all)=>{
 tab.onclick=()=>selectCoverage(tab.dataset.view);
 tab.onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){
  e.preventDefault();const n=e.key==='Home'?0:e.key==='End'?all.length-1:(i+(e.key==='ArrowRight'?1:-1)+all.length)%all.length;selectCoverage(all[n].dataset.view,true)
 }};
});
$('chart-range').onchange=()=>{if(balls.length)renderCharts(summarize(balls.filter(b=>b.innings===balls.at(-1).innings)))};
$('more-feed').onclick=()=>{feedLimit=feedLimit===6?30:6;renderFeed()};
document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{
 filter=b.dataset.filter;feedLimit=6;
 document.querySelectorAll('[data-filter]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));renderFeed();
});
function updateFollow(){
 $('follow').setAttribute('aria-pressed',String(followed));message('follow',followed?'★ Following':'☆ Follow match');
}
$('follow').onclick=()=>{followed=!followed;localStorage.setItem('krikbuzz-follow',followed?'1':'0');updateFollow()};
function applyTheme(dark){document.documentElement.dataset.theme=dark?'dark':'light';$('theme-toggle').setAttribute('aria-label',dark?'Switch to light theme':'Switch to dark theme')}
applyTheme(localStorage.getItem('krikbuzz-theme')==='dark');
$('theme-toggle').onclick=()=>{const dark=document.documentElement.dataset.theme!=='dark';localStorage.setItem('krikbuzz-theme',dark?'dark':'light');applyTheme(dark)};
updateFollow();
function wicketAlert(b){
 if(!followed||!b.wicket)return;
 message('wicket-toast','WICKET! '+b.batter+' is out. '+b.bowler+' takes the wicket.');
 $('wicket-toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('wicket-toast').hidden=true,5500);
}
function renderFeed(){
 const feed=$('feed');feed.replaceChildren();
 const visible=balls.filter(b=>filter==='all'||(filter==='wicket'?b.wicket:b.legal&&[4,6].includes(b.runs)));
 if(!visible.length){feed.append(el('p','empty','No matching deliveries yet.'));$('more-feed').hidden=true;return}
 for(const b of visible.slice(-feedLimit).reverse()){
  const row=el('div','delivery'),num=el('span','ball-number',(b.overNo+1)+'.'+(balls.filter(x=>x.innings===b.innings&&x.overNo===b.overNo&&x.seq<=b.seq).reduce((n,x)=>n+x.legal,0)||0));
  const label=b.wicket?'W':!b.legal?'Wd':String(b.runs);
  const chip=el('span','ball-chip '+(b.wicket?'wicket':b.runs===6?'six':b.runs===4?'boundary':''),label);
  const text=el('div','commentary',b.commentary);text.append(el('small','',b.bowler+' to '+b.batter+' · Innings '+b.innings));
  row.append(num,chip,text);feed.append(row);
 }
 $('more-feed').hidden=visible.length<=6;message('more-feed',feedLimit===6?'Show more deliveries ↓':'Show fewer deliveries ↑');
}
function acceptBall(b){
 if(b.seq<=lastSeq)return;
 balls.push(b);lastSeq=b.seq;
 wicketAlert(b);
 if(!renderPending){renderPending=true;requestAnimationFrame(()=>{
  renderPending=false;const latest=balls.at(-1);
  balls=balls.filter(x=>x.innings>=latest.innings-4);
  renderScore();renderFeed();
  try{const current=balls.filter(x=>x.innings===latest.innings),previous=balls.filter(x=>x.innings!==latest.innings).slice(-30);localStorage.setItem('krikbuzz-scorecard',JSON.stringify(previous.concat(current)))}catch{}
 })}
}
function connect(){
 if(previewMode){
  message('connection','● Preview feed');
  if(!pollTimer)pollTimer=setInterval(async()=>{
   try{
    const data=await api(base+'/balls?since='+lastSeq);
    data.balls.forEach(acceptBall);message('connection','● Preview feed');
   }catch{message('connection','○ Reconnecting')}
  },3000);
  return;
 }
 const origin=websocketOrigin?websocketOrigin.replace(/^http/,'ws'):(location.protocol==='https:'?'wss:':'ws:')+'//'+location.host;
 socket=new WebSocket(origin+'/ws?matchId=demo&since='+lastSeq);
 socket.onopen=()=>{retry=1000;message('connection','● Connected');};
 socket.onmessage=e=>{
  const m=JSON.parse(e.data);
  if(m.type==='ball'){acceptBall(m);void loadRanks()}
  if(m.type==='chat')addChat(m.message);
  if(m.type==='commentary'){const b=balls.find(x=>x.seq===m.seq);if(b){b.commentary=m.commentary;renderFeed()}}
 };
 socket.onclose=()=>{message('connection','○ Reconnecting');setTimeout(connect,retry);retry=Math.min(15000,retry*2)};
 socket.onerror=()=>socket.close();
}
function renderBuckets(){
 const box=$('buckets');box.replaceChildren();
 for(const bucket of ['0-5','6-10','11+']){
  const b=el('button','bucket',bucket);b.type='button';b.setAttribute('aria-pressed',String(choice===bucket));
  b.onclick=()=>{choice=bucket;renderBuckets()};box.append(b);
 }
 $('predict').disabled=!choice||!target;
}
async function loadRanks(){
 try{
  const {leaderboard}=await api(base+'/leaderboard');const r=$('ranks');r.replaceChildren();
  if(!leaderboard.length){r.textContent='No predictions yet. Make the first pick.';return}
  leaderboard.forEach((p,i)=>{const row=el('div','rank-row');row.append(el('span','',String(i+1).padStart(2,'0')+'  '+p.name),el('b','',p.points+' pts'));r.append(row)});
 }catch{message('ranks','Rankings are temporarily unavailable.')}
}
let chatIds=new Set();
function addChat(m){
 if(chatIds.has(m.id))return;chatIds.add(m.id);
 const box=$('chat-messages');if(box.querySelector('.empty'))box.replaceChildren();
 const row=el('div','chat-item');row.append(el('b','',m.name+' · '),document.createTextNode(m.text));box.append(row);box.scrollTop=box.scrollHeight;
}
function updateAccount(){
 const b=$('account');b.replaceChildren();
 if(!user){
  const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');icon.setAttribute('class','line-icon');icon.setAttribute('aria-hidden','true');
  const use=document.createElementNS('http://www.w3.org/2000/svg','use');use.setAttribute('href','#person');icon.append(use);b.append(icon);
 }
 b.append(document.createTextNode(user?user.name+' · Sign out':'Sign in'));
}
function openAuth(){
 $('auth-error').textContent='';
 $('auth-preview-note').hidden=!previewMode;
 for(const label of $('auth-form').querySelectorAll('label'))label.hidden=previewMode||(label.id==='name-label'&&!signup);
 $('auth-submit').hidden=previewMode;$('toggle-auth').hidden=previewMode;
 message('auth-title',previewMode?'Preview mode':signup?'Create account':'Sign in');
 $('auth-dialog').showModal();
}
$('account').onclick=()=>{if(user){token='';user=null;localStorage.removeItem('krikbuzz-token');updateAccount()}else openAuth()};
$('close-auth').onclick=()=>$('auth-dialog').close();
$('toggle-auth').onclick=()=>{
 signup=!signup;$('name-label').hidden=!signup;$('name').required=signup;
 message('auth-title',signup?'Create account':'Sign in');message('auth-submit',signup?'Create account':'Sign in');
 message('toggle-auth',signup?'Already a fan? Sign in':'New here? Create an account');
 $('password').autocomplete=signup?'new-password':'current-password';message('auth-error','');
};
$('auth-form').onsubmit=async e=>{
 e.preventDefault();if(previewMode)return;try{
  const result=await api('/auth/'+(signup?'signup':'login'),{email:$('email').value,password:$('password').value,name:$('name').value});
  token=result.token;user=result.user;localStorage.setItem('krikbuzz-token',token);updateAccount();$('auth-dialog').close();$('auth-form').reset();message('auth-error','');
 }catch(err){message('auth-error',err.message)}
};
$('predict').onclick=async()=>{
 if(previewMode||!token){openAuth();return}
 try{await api(base+'/predictions',{...target,bucket:choice});message('prediction-message','Prediction saved. Good luck!');choice='';renderBuckets();void loadRanks()}
 catch(e){message('prediction-message',e.message)}
};
async function ask(q){
 if(!q.trim())return;const answer=$('answer');answer.hidden=false;answer.textContent='Checking the scorecard…';
 try{answer.textContent=(await api(base+'/ask',{question:q})).answer}catch(e){answer.textContent=e.message}
}
$('ask-form').onsubmit=e=>{e.preventDefault();void ask($('question').value)};
document.querySelectorAll('[data-question]').forEach(b=>b.onclick=()=>{ $('question').value=b.dataset.question;void ask(b.dataset.question)});
$('chat-form').onsubmit=async e=>{
 e.preventDefault();if(previewMode||!token){openAuth();return}
 try{const {message:m}=await api(base+'/chat',{text:$('chat-text').value});addChat(m);$('chat-text').value='';message('chat-status','')}
 catch(err){message('chat-status',err.message)}
};
async function init(){
 renderBuckets();updateAccount();
 try{
  const config=await api('/config');
  if(!config.configured){
   $('global-error').hidden=false;
   message('global-error','Deployment setup is incomplete. Connect the match backend using BACKEND_URL in Vercel, then redeploy.');
   message('connection','○ Setup required');return;
  }
  websocketOrigin=config.websocketOrigin;
  previewMode=config.mode==='preview';
  if(previewMode){
   $('global-error').hidden=false;$('global-error').setAttribute('role','status');
   message('global-error','Simulated preview · Scores update every 3 seconds. Connect BACKEND_URL in Vercel to enable accounts, predictions and shared chat.');
   message('live-badge','PREVIEW');
  }
 }catch{/* A local offline scorecard may still be available. */}
 if(token&&!previewMode){try{user=(await api('/auth/me')).user}catch{if(navigator.onLine){token='';localStorage.removeItem('krikbuzz-token')}}}
 updateAccount();
 try{
  const data=await api(base+'/snapshot');balls=data.balls;lastSeq=data.seq||0;renderScore();renderFeed();connect();
 }catch(e){
  try{balls=JSON.parse(localStorage.getItem('krikbuzz-scorecard')||'[]');lastSeq=balls.at(-1)?.seq||0;renderScore();renderFeed()}catch{}
  $('global-error').hidden=false;message('global-error','Connection unavailable. Showing the last saved scorecard when available.');setTimeout(connect,3000)
 }
 void loadRanks();
 try{const {messages}=await api(base+'/chat');messages.forEach(addChat)}catch{}
}
// Save the display name alongside the session after successful authentication.
window.addEventListener('online',()=>{if(!previewMode)$('global-error').hidden=true});
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
void init();
