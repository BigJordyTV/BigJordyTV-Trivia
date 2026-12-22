import {createServer} from 'node:http';
import {createDB} from './sqlite-adapter.mjs';
import worker from '../dist/server/index.js';
const DB=createDB();
const port=Number(process.env.PORT||process.argv.find(a=>/^\d+$/.test(a))||3000);
createServer(async(req,res)=>{
 try{const chunks=[];for await(const c of req)chunks.push(c);const body=Buffer.concat(chunks);const request=new Request('http://'+req.headers.host+req.url,{method:req.method,headers:req.headers,...(['GET','HEAD'].includes(req.method)?{}:{body})});
 const r=await worker.fetch(request,{DB});res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()))}
 catch(e){res.writeHead(500);res.end('Preview error');console.error(e)}
}).listen(port,'0.0.0.0',()=>console.log('Trivia dev preview listening on '+port));
