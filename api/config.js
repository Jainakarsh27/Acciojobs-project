export function backendOrigin(){
 try{
  const url=new URL(process.env.BACKEND_URL||'');
  if(!['http:','https:'].includes(url.protocol))return null;
  return url.origin;
 }catch{return null}
}
export default function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 const origin=backendOrigin();
 res.status(200).json({configured:true,mode:origin?'live':'preview',websocketOrigin:origin});
}
