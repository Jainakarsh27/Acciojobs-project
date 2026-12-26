import { createHash } from 'node:crypto';
import { EventEmitter } from 'node:events';
export const WebSocket={OPEN:1};
function frame(data,opcode=1){
 const payload=Buffer.isBuffer(data)?data:Buffer.from(data);
 let header;
 if(payload.length<126)header=Buffer.from([128|opcode,payload.length]);
 else if(payload.length<65536){header=Buffer.alloc(4);header[0]=128|opcode;header[1]=126;header.writeUInt16BE(payload.length,2)}
 else{header=Buffer.alloc(10);header[0]=128|opcode;header[1]=127;header.writeBigUInt64BE(BigInt(payload.length),2)}
 return Buffer.concat([header,payload]);
}
class Peer{
 constructor(socket){this.socket=socket;this.readyState=1;this.buffer=Buffer.alloc(0);
  socket.on('error',()=>{this.readyState=3});socket.on('close',()=>{this.readyState=3});
  socket.on('data',chunk=>{
   this.buffer=Buffer.concat([this.buffer,chunk]);
   while(this.buffer.length>=2){
    const b=this.buffer,op=b[0]&15,masked=b[1]&128;let len=b[1]&127,offset=2;
    if(len===126){if(b.length<4)return;len=b.readUInt16BE(2);offset=4}
    if(len===127){if(b.length<10)return;len=Number(b.readBigUInt64BE(2));offset=10}
    if(len>65536){socket.destroy();return}
    if(b.length<offset+(masked?4:0)+len)return;
    const mask=masked?b.subarray(offset,offset+4):null;offset+=masked?4:0;
    const data=Buffer.from(b.subarray(offset,offset+len));if(mask)for(let i=0;i<len;i++)data[i]^=mask[i%4];
    this.buffer=b.subarray(offset+len);
    if(op===8){socket.end(frame(Buffer.alloc(0),8));return}
    if(op===9)socket.write(frame(data,10));
   }
  });
 }
 send(data){if(this.readyState===1&&!this.socket.destroyed){if(this.socket.writableLength>1048576){this.socket.destroy();return}this.socket.write(frame(data))}}
}
export class WebSocketServer extends EventEmitter{
 constructor(){super();this.clients=new Set()}
 handleUpgrade(req,socket,head,callback){
  const key=req.headers['sec-websocket-key'];if(!key){socket.destroy();return}
  const accept=createHash('sha1').update(key+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+accept+'\r\n\r\n');
  const peer=new Peer(socket);this.clients.add(peer);socket.on('close',()=>this.clients.delete(peer));
  if(head.length)socket.emit('data',head);callback(peer);
 }
}
