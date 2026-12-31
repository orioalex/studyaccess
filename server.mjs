import {createServer} from 'node:http';import {readFile} from 'node:fs/promises';import {fileURLToPath} from 'node:url';import {extname} from 'node:path';
const allowed=new Set(['index.html','styles.css','agent-manifest.json','study_access.network.json','links.json','core.mjs','runtime.mjs','app.mjs','site-actions.mjs']);
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.json':'application/json','.mjs':'text/javascript'};
const port=Number(process.env.PORT||8087);
createServer(async(req,res)=>{
 const name=new URL(req.url,'http://localhost').pathname.replace(/^\//,'')||'index.html';
 if(req.method!=='GET'||!allowed.has(name)){res.writeHead(404);res.end('Not found');return;}
 try{
  const data=await readFile(new URL(name,import.meta.url));
  res.writeHead(200,{'Content-Type':mime[extname(name)],'X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self' https://openrouter.ai; base-uri 'none'; object-src 'none'; form-action 'none'; frame-ancestors 'none'",'Cache-Control':'no-store',...(name.endsWith('.json')?{'Access-Control-Allow-Origin':'*'}:{})});res.end(data);
 }catch{res.writeHead(500);res.end('Read error');}
}).listen(port,'127.0.0.1',()=>console.log('StudyAccess listening on http://127.0.0.1:'+port));
