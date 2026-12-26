import { readFileSync, existsSync, statSync } from 'node:fs';
import { resolve, extname, sep } from 'node:path';

const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.json':'application/json','.png':'image/png','.webmanifest':'application/manifest+json'};
function sendFile(res,path){
 if(!existsSync(path)||!statSync(path).isFile()){res.writeHead(404);res.end();return}
 res.setHeader('Content-Type',mime[extname(path)]||'application/octet-stream');res.end(readFileSync(path));
}
export default function express(){
 const routes=[], middleware=[];
 const app=async(req,res)=>{
  const url=new URL(req.url,'http://localhost');req.query=Object.fromEntries(url.searchParams);req.params={};
  res.status=n=>{res.statusCode=n;return res};
  res.json=o=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(o))};
  res.sendFile=p=>sendFile(res,p);
  try{
   const route=routes.find(r=>r.method===req.method&&r.regex.test(url.pathname));
   if(route){const m=url.pathname.match(route.regex);route.keys.forEach((k,i)=>req.params[k]=decodeURIComponent(m[i+1]));}
   const stack=[...middleware.filter(m=>!m.error).map(m=>m.fn),...(route?.handlers||[])];
   let i=0;
   const next=async()=>{if(res.writableEnded)return;const fn=stack[i++];if(fn)return await fn(req,res,next);res.status(404).json({error:'Not found'})};
   await next();
  }catch(err){console.error(err);if(!res.writableEnded)res.status(400).json({error:'Invalid request'})}
 };
 for(const method of ['get','post'])app[method]=(path,...handlers)=>{
  const keys=[];const regex=new RegExp('^'+path.replace(/:([a-zA-Z]+)/g,(_,k)=>{keys.push(k);return '([^/]+)'})+'/?$');
  routes.push({method:method.toUpperCase(),regex,keys,handlers});
 };
 app.use=fn=>middleware.push({fn,error:fn.length===4});
 return app;
}
express.json=()=>async(req,res,next)=>{
 if(req.method==='POST'){
  let body='';for await(const chunk of req){body+=chunk;if(body.length>16384)return res.status(413).json({error:'Request too large'})}
  req.body=body?JSON.parse(body):{};
 }
 return next();
};
express.static=root=>(req,res,next)=>{
 if(req.method!=='GET')return next();
 const base=resolve(root),path=resolve(base,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
 if(path.startsWith(base+sep)&&existsSync(path)&&statSync(path).isFile())return sendFile(res,path);
 return next();
};
