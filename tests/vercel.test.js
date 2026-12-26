import test from 'node:test';
import assert from 'node:assert/strict';
import config from '../api/config.js';
import proxy from '../api/[...path].js';
function response(){
 return {code:200,headers:{},status(n){this.code=n;return this},setHeader(k,v){this.headers[k]=v},json(v){this.body=v;return this},end(v){this.body=v;return this}};
}
test('Vercel reports missing backend configuration',async()=>{
 const previous=process.env.BACKEND_URL;delete process.env.BACKEND_URL;
 try{
  const c=response();config({},c);assert.equal(c.body.configured,false);
  const r=response();await proxy({method:'GET',url:'/api/health',headers:{}},r);assert.equal(r.code,503);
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
