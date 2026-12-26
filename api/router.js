import config from './config.js';
import proxy from './[...path].js';
export default async function handler(req,res){
 const incoming=new URL(req.url,'https://frontend.invalid');
 const route=String(req.query?.route||incoming.searchParams.get('route')||'').replace(/^\/+|\/+$/g,'');
 if(route==='config')return config(req,res);
 if(!route)return res.status(404).json({error:'API route not found'});
 incoming.searchParams.delete('route');
 for(const [key,value] of Object.entries(req.query||{})){
  if(key!=='route'&&!incoming.searchParams.has(key)&&typeof value==='string')incoming.searchParams.set(key,value);
 }
 const url='/api/'+route+(incoming.searchParams.size?'?'+incoming.searchParams.toString():'');
 return proxy({method:req.method,url,headers:req.headers,body:req.body},res);
}
