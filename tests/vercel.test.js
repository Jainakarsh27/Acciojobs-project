import test from 'node:test';
import assert from 'node:assert/strict';
import config from '../api/config.js';
import proxy from '../api/[...path].js';
import router from '../api/router.js';
function response(){
 return {code:200,headers:{},status(n){this.code=n;return this},setHeader(k,v){this.headers[k]=v},json(v){this.body=v;return this},end(v){this.body=v;return this}};
}
test('Vercel serves a clearly marked score preview without a backend',async()=>{
 const previous=process.env.BACKEND_URL;delete process.env.BACKEND_URL;
 try{
  const c=response();config({},c);assert.equal(c.body.mode,'preview');
  const r=response();await proxy({method:'GET',url:'/api/health',headers:{}},r);assert.equal(r.code,200);assert.equal(r.body.mode,'preview');
  const snapshot=response();await proxy({method:'GET',url:'/api/matches/demo/snapshot',headers:{}},snapshot);
  assert.ok(snapshot.body.balls.length>0);assert.equal(snapshot.body.balls.at(-1).seq,snapshot.body.seq);
  const login=response();await proxy({method:'POST',url:'/api/auth/login',headers:{}},login);assert.equal(login.code,503);
 }finally{if(previous===undefined)delete process.env.BACKEND_URL;else process.env.BACKEND_URL=previous}
});
test('rewritten nested routes retain the original API path and query',async()=>{
 const previous=process.env.BACKEND_URL;delete process.env.BACKEND_URL;
 try{
  const r=response();await router({method:'GET',url:'/api/router?route=matches%2Fdemo%2Fsnapshot',query:{route:'matches/demo/snapshot'},headers:{}},r);
  assert.equal(r.code,200);assert.ok(r.body.balls.length);
  const c=response();await router({method:'GET',url:'/api/router?route=config',query:{route:'config'},headers:{}},c);
  assert.equal(c.body.mode,'preview');
 }finally{if(previous===undefined)delete process.env.BACKEND_URL;else process.env.BACKEND_URL=previous}
});
test('Vercel forwards API requests and response status',async()=>{
 const previous=process.env.BACKEND_URL,original=globalThis.fetch;
 process.env.BACKEND_URL='https://backend.example';
 globalThis.fetch=async(url,options)=>{
  assert.equal(url,'https://backend.example/api/matches/demo/ask');
  assert.equal(options.method,'POST');assert.equal(options.headers.Authorization,'Bearer test');
  assert.deepEqual(JSON.parse(options.body),{question:'Who is top scorer?'});
  return new Response(JSON.stringify({answer:'Scorecard answer'}),{status:200,headers:{'content-type':'application/json'}});
 };
 try{
  const c=response();config({},c);assert.equal(c.body.websocketOrigin,'https://backend.example');
  const r=response();await proxy({method:'POST',url:'/api/matches/demo/ask',headers:{authorization:'Bearer test'},body:{question:'Who is top scorer?'}},r);
  assert.equal(r.code,200);assert.equal(JSON.parse(r.body.toString()).answer,'Scorecard answer');
 }finally{globalThis.fetch=original;if(previous===undefined)delete process.env.BACKEND_URL;else process.env.BACKEND_URL=previous}
});
