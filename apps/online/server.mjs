import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ArenaStore, failure } from './store.mjs';

const root=resolve(fileURLToPath(new URL('../../dist-arena/',import.meta.url)));
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.wav':'audio/wav','.txt':'text/plain; charset=utf-8'};
const headers={
 'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY',
 'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; media-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; worker-src 'none'",
 'Cache-Control':'no-store','Permissions-Policy':'camera=(), microphone=(), geolocation=()'
};
function send(res,status,body,extra={}){
 const data=Buffer.from(JSON.stringify(body));res.writeHead(status,{...headers,'Content-Type':'application/json; charset=utf-8','Content-Length':data.length,...extra});res.end(data);
}
async function readJson(req){
 if(!/^application\/json(?:\s*;.*)?$/i.test(req.headers['content-type']??''))throw Object.assign(Error('json_required'),{status:415});
 if(Number(req.headers['content-length']??0)>8192)throw Object.assign(Error('body_too_large'),{status:413});
 let size=0;const parts=[];
 for await(const chunk of req){size+=chunk.length;if(size>8192)throw Object.assign(Error('body_too_large'),{status:413});parts.push(chunk)}
 try{return JSON.parse(Buffer.concat(parts).toString('utf8'))}catch{throw Object.assign(Error('invalid_json'),{status:400})}
}
export function arenaServer(store,{dist=root,sweepMs=250}={}){
 let sweeping=false;
 const server=createServer({requestTimeout:10000,headersTimeout:5000,maxHeaderSize:8192},async(req,res)=>{
  try{
   const host=req.headers.host??'',port=server.address()?.port;
   if(!['127.0.0.1:'+port,'localhost:'+port].includes(host))return send(res,403,{error:'host_denied'});
   const origin=req.headers.origin;
   if(origin&&origin!=='http://'+host)return send(res,403,{error:'origin_denied'});
   if(req.headers['sec-fetch-site']==='cross-site')return send(res,403,{error:'origin_denied'});
   const url=new URL(req.url??'/','http://'+host),path=url.pathname;
   if(path.startsWith('/api/')){
    if(url.search)return send(res,400,{error:'query_not_allowed'});
    const account=store.auth(req.headers.authorization);if(!account)return send(res,401,{error:'authentication_required'});
    const method=req.method;let result;
    if(method==='GET'&&path==='/api/p09/me')result=store.me(account);
    else if(method==='POST'&&path==='/api/p09/matches')result=store.create(account,await readJson(req));
    else if(method==='POST'&&path==='/api/p09/join')result=store.join(account,await readJson(req));
    else{
     const route=/^\/api\/p09\/matches\/([a-f0-9]{32})(?:\/(command|report|appeal))?$/.exec(path);
     if(!route)result=failure(404,'route_unavailable');
     else if(method==='GET'&&!route[2])result=store.read(account,route[1]);
     else if(method==='POST'&&route[2])result=store[route[2]](account,route[1],await readJson(req));
     else result=failure(405,'method_not_allowed');
    }
    return send(res,result.status,result.body);
   }
   if(req.method!=='GET'&&req.method!=='HEAD')return send(res,405,{error:'method_not_allowed'});
   // Only the isolated arena shell and its built assets. No training, engine, worker, or source access.
   const rel=path==='/'?'index.html':path.slice(1);
   if(rel!=='index.html'&&rel!=='art/fonts/LICENSE.txt'&&!/^(assets\/[A-Za-z0-9_.-]+\.(js|css)|art\/(pieces|fonts|app)\/[A-Za-z0-9_.-]+\.(svg|woff2|png))$/.test(rel))return send(res,404,{error:'not_found'});
   const file=resolve(dist,rel);
   try{
    const info=await stat(file);if(!info.isFile())throw Error('not_file');
    const data=await readFile(file);res.writeHead(200,{...headers,'Content-Type':mime[extname(file)]??'application/octet-stream','Content-Length':data.length});res.end(req.method==='HEAD'?undefined:data);
   }catch{return send(res,404,{error:'not_found'})}
  }catch(e){
   if(res.headersSent){res.destroy();return}
   const status=e.status??(e.message==='server_clock_regression'?503:500);
   send(res,status,{error:status===500?'server_error':status===503?'server_clock_unavailable':e.message});
  }
 });
 const timer=setInterval(()=>{if(sweeping)return;sweeping=true;try{store.sweep()}catch(e){console.error('Arena clock sweep failed:',e.message)}finally{sweeping=false}},sweepMs);timer.unref();
 server.on('close',()=>clearInterval(timer));return server;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 process.umask(0o077);
 const store=new ArenaStore(process.env.ARENA_DB??'.local-online/arena.sqlite');
 const port=Number(process.env.ARENA_PORT??8788);
 if(!Number.isInteger(port)||port<1||port>65535)throw Error('invalid_port');
 const server=arenaServer(store);server.listen(port,'127.0.0.1',()=>console.log('Arena reference server: http://127.0.0.1:'+port));
 for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>server.close(()=>{store.close();process.exit(0)}));
}
