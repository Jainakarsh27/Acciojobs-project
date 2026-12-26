import {backendOrigin} from './config.js';
export default async function handler(req,res){
 const origin=backendOrigin();
 if(!origin)return res.status(503).json({error:'Backend is not configured. Set BACKEND_URL in Vercel.'});
 try{
  const url=new URL(req.url,'https://frontend.invalid');
  const headers={'Content-Type':'application/json'};
  if(req.headers.authorization)headers.Authorization=req.headers.authorization;
  const options={method:req.method,headers,signal:AbortSignal.timeout(15000)};
  if(!['GET','HEAD'].includes(req.method))options.body=typeof req.body==='string'?req.body:JSON.stringify(req.body||{});
  const response=await fetch(origin+url.pathname+url.search,options);
  res.status(response.status);
  res.setHeader('Content-Type',response.headers.get('content-type')||'application/json');
  res.setHeader('Cache-Control','no-store');
  res.end(Buffer.from(await response.arrayBuffer()));
 }catch{
  res.status(502).json({error:'The match backend is temporarily unavailable.'});
 }
}
