import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {resolve,relative,extname} from 'node:path';
import {openStore,ApiError,MAX_BOX} from './store.mjs';
const MIME={'.webmanifest':'application/manifest+json','.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.woff2':'font/woff2','.wav':'audio/wav','.wasm':'application/wasm','.png':'image/png','.webp':'image/webp','.txt':'text/plain; charset=utf-8'};
const reply=(res,status,data)=>res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}).end(JSON.stringify(data));
async function json(req){if(req.headers['content-type']!=='application/json')throw new ApiError(415,'content_type');if(Number(req.headers['content-length'])>MAX_BOX+2048)throw new ApiError(413,'body_size');let n=0;const chunks=[];for await(const c of req){n+=c.length;if(n>MAX_BOX+2048)throw new ApiError(413,'body_size');chunks.push(c)}try{return JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{throw new ApiError(400,'invalid_json')}}
/** Local reference API. Bind loopback only; use a reviewed HTTPS reverse proxy for multi-device use. */
export function makeServer(store,root=resolve('dist-web')){
 const server=createServer(async(req,res)=>{
  try{
   const path=new URL(req.url??'/','http://localhost').pathname;
   if(path.startsWith('/api/')){
    const m=/^\/api\/p08\/accounts\/([a-f0-9]{32})$/.exec(path);if(!m){reply(res,404,{error:'not_found'});return}
    const origin=req.headers.origin;if(origin){try{if(new URL(origin).host!==req.headers.host)throw Error()}catch{throw new ApiError(403,'origin')}}
    const token=/^Bearer ([a-f0-9]{64})$/.exec(req.headers.authorization??'')?.[1]??'';
    const id=m[1];if(req.method==='GET'){reply(res,200,store.get(id,token));return}
    // Reject invalid credentials before consuming large request bodies.
    store.get(id,token);
    if(req.method==='PUT'){reply(res,200,store.put(id,token,await json(req)));return}
    if(req.method==='DELETE'){reply(res,200,store.erase(id,token,await json(req)));return}
    reply(res,405,{error:'method'});return
   }
   if(req.method!=='GET'&&req.method!=='HEAD'){reply(res,405,{error:'method'});return}
   const file=resolve(root,'.'+(path==='/'?'/index.html':path));if(relative(root,file).startsWith('..'))throw new ApiError(403,'path');
   if(!(await stat(file)).isFile())throw new ApiError(404,'not_found');
   res.writeHead(200,{'Content-Type':MIME[extname(file)]??'application/octet-stream','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self'; worker-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"});
   res.end(req.method==='HEAD'?undefined:await readFile(file));
  }catch(e){if(!res.headersSent)reply(res,e instanceof ApiError?e.status:e?.code==='ENOENT'?404:500,{error:e instanceof ApiError?e.message:'request_failed'});else res.destroy()}
 });server.requestTimeout=35000;server.headersTimeout=10000;server.maxHeadersCount=60;return server;
}
if(import.meta.url===new URL(process.argv[1],'file:').href){
 const store=openStore(process.env.ATELIER_SYNC_DB??'.local-sync/atelier.sqlite');
 const port=Number(process.env.PORT??8787);if(!Number.isInteger(port)||port<1||port>65535)throw Error('invalid_port');
 const server=makeServer(store);server.listen(port,'127.0.0.1',()=>console.log('Atelier sync reference: http://127.0.0.1:'+port));const close=()=>server.close(()=>{store.close();process.exit(0)});process.on('SIGINT',close);process.on('SIGTERM',close)
}
