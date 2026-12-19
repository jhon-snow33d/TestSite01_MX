import http from 'node:http';
import {readFile} from 'node:fs/promises';
const base=new URL('./public/',import.meta.url);
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8'};
const routes=new Set(['index.html','app.mjs','chess.mjs','style.css','media.css','sculptures.css','scene.css','atelier.css','three-scene.mjs','atelier-materials.mjs','atelier-pieces.mjs','knight-mesh.mjs','vendor/three.core.js','vendor/three.module.js']);
const port=Number(process.env.PORT||3000),host=process.env.HOST||'0.0.0.0';
const server=http.createServer(async(req,res)=>{
 const head=req.method==='HEAD';const send=(code,kind,data)=>{res.writeHead(code,{'Content-Type':kind,'X-Content-Type-Options':'nosniff','Content-Length':Buffer.byteLength(data),'Cache-Control':'no-cache'});res.end(head?undefined:data)};
 if(!['GET','HEAD'].includes(req.method)){res.setHeader('Allow','GET, HEAD');return send(405,'text/plain','Method not allowed')}
 let path;try{path=new URL(req.url,'http://localhost').pathname}catch{return send(400,'text/plain','Bad request')};
 if(path==='/healthz')return send(200,'text/plain','ok');
 let file=path==='/'?'index.html':path.slice(1);if(!routes.has(file))return send(404,'text/plain','Not found');
 try{let data=await readFile(new URL(file,base));send(200,types[file.slice(file.lastIndexOf('.'))],data)}catch{send(404,'text/plain','Not found')}
});
server.listen(port,host,()=>console.log('Nocturne listening on '+host+':'+port));process.on('SIGTERM',()=>server.close());
