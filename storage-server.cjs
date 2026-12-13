const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const {randomBytes,timingSafeEqual}=require('node:crypto');
const {DatabaseSync}=require('node:sqlite');

function createJamServer({directory=path.join(__dirname,'.jam-storage'),port=4173}={}){
 fs.mkdirSync(directory,{recursive:true});
 fs.writeFileSync(path.join(directory,'.htaccess'),'Require all denied\n');
 const configFile=path.join(directory,'connection.json');
 let config;if(fs.existsSync(configFile))config=JSON.parse(fs.readFileSync(configFile,'utf8'));else{config={key:randomBytes(32).toString('base64url')};fs.writeFileSync(configFile,JSON.stringify(config),{mode:0o600})}
 const db=new DatabaseSync(path.join(directory,'lessons.sqlite'));
 db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS lessons (id TEXT PRIMARY KEY, document TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 1)');
 const rows=db.prepare('SELECT id,document,revision FROM lessons'),find=db.prepare('SELECT document,revision FROM lessons WHERE id = ?'),put=db.prepare('INSERT INTO lessons(id,document,revision) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET document=excluded.document,revision=excluded.revision'),remove=db.prepare('DELETE FROM lessons WHERE id = ?');
 const allowedOrigins=new Set(['http://localhost','http://127.0.0.1',`http://localhost:${port}`,`http://127.0.0.1:${port}`,'https://jam-rainbow-classroom-d7f3.galinjhonlemon.chatgpt.site',...(process.env.JAM_ALLOWED_ORIGINS||'').split(',').map(s=>s.trim()).filter(Boolean)]);
 const assets=new Map([['/','index.html'],['/index.html','index.html'],['/styles.css','styles.css'],['/rainbow.css','rainbow.css'],['/app.js','app.js'],['/data.js','data.js'],['/decorations.js','decorations.js'],['/laptop-storage.js','laptop-storage.js'],['/offline.js','offline.js'],['/media-store.js','media-store.js'],['/offline.css','offline.css'],['/sw.js','sw.js'],['/manifest.webmanifest','manifest.webmanifest'],['/jam-icon.svg','jam-icon.svg']]);
 const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
 function json(res,status,value){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(value))}
 function localSetup(req){return ['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress)&&/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(req.headers.host||'')&&!req.headers['x-forwarded-for']&&!req.headers.forwarded&&!req.headers['cf-connecting-ip']}
 function authorized(req){const supplied=String(req.headers.authorization||'').replace(/^Bearer /,'');const expected=Buffer.from(config.key),actual=Buffer.from(supplied);return actual.length===expected.length&&timingSafeEqual(actual,expected)}
 function validateLesson(l,id){if(!l||l.id!==id||typeof l.title!=='string'||l.title.length>200||!Array.isArray(l.slides)||!l.slides.length||l.slides.length>150)throw new Error('Invalid lesson document.');for(const s of l.slides){if(!Array.isArray(s.elements)||s.elements.length>100)throw new Error('Invalid slide items.');for(const e of s.elements){if(!['text','image','audio','video','shape'].includes(e.kind))throw new Error('Unsupported slide item.');if(['image','audio','video'].includes(e.kind)&&!(typeof e.src==='string'&&/^data:(image|audio|video)\/[a-z0-9.+-]+[;,]/i.test(e.src)))throw new Error('Media must be embedded in the lesson.')}}}
 async function readBody(req){let size=0;const chunks=[];for await(const chunk of req){size+=chunk.length;if(size>210*1024*1024){const error=new Error('This lesson is too large. Export or split it into smaller lessons.');error.status=413;throw error}chunks.push(chunk)}try{return JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{throw new Error('Invalid JSON document.')}}
 const server=http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
  const origin=req.headers.origin;if(origin){let sameHost=false;try{const u=new URL(origin);sameHost=['https:','http:'].includes(u.protocol)&&u.host===req.headers.host}catch{}if(!sameHost&&!allowedOrigins.has(origin)){json(res,403,{error:'This JAM site is not allowed to use your laptop storage.'});return}res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin');res.setHeader('Access-Control-Allow-Methods','GET, PUT, DELETE, OPTIONS');res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type, If-Match, ngrok-skip-browser-warning');}
  if(req.method==='OPTIONS'){res.writeHead(204);res.end();return}
  let pathname;try{pathname=new URL(req.url,'http://localhost').pathname}catch{json(res,400,{error:'Invalid URL'});return}
  if(pathname==='/setup'){
   if(req.method!=='GET'||!localSetup(req)){json(res,403,{error:'Open setup directly on the laptop at http://127.0.0.1:'+port+'/setup'});return}
   res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'");res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>JAM laptop storage setup</title><style>body{font:16px/1.7 system-ui;background:#eef7f3;color:#284a40;max-width:640px;margin:8vh auto;padding:25px}main{background:white;border-radius:20px;padding:32px;border-top:7px solid #d0b4e8}h1{line-height:1.2}code{display:block;overflow-wrap:anywhere;background:#edf4ed;padding:15px;border-radius:9px;user-select:all}a{color:#327b69}li{margin:14px 0}</style><main><h1>JAM · Your laptop is the storage.</h1><p>This setup page is available only directly on this laptop.</p><ol><li>Open <a href="/">JAM</a>, choose <strong>Storage</strong>, and use <code>http://127.0.0.1:${port}</code>on this laptop.</li><li>Pair using this private key:<code>${config.key}</code></li><li>On another device, use your laptop’s HTTPS tunnel address and the same key. Keep this laptop, JAM server, and tunnel running.</li></ol><p>Lessons and uploaded media are stored in <strong>.jam-storage/lessons.sqlite</strong> on this laptop. Back up this folder after stopping JAM. Keep the pairing key private.</p></main>`);return;
  }
  if(pathname.startsWith('/api/')){
   if(!authorized(req)){json(res,401,{error:'Pair this device using the private key shown on the laptop setup page.'});return}
   try{
    if(pathname==='/api/info'&&req.method==='GET'){json(res,200,{service:'jam-laptop-storage',storage:'laptop',lessons:rows.all().length});return}
    if(pathname==='/api/lessons'&&req.method==='GET'){json(res,200,{lessons:rows.all().map(r=>({...JSON.parse(r.document),_storageRevision:r.revision}))});return}
    const match=pathname.match(/^\/api\/lessons\/([a-zA-Z0-9_-]{1,100})$/);if(!match){json(res,404,{error:'Not found'});return}const id=match[1];
    if(req.method==='PUT'){
     const document=await readBody(req);validateLesson(document,id);
     const existing=find.get(id);if(String(existing?.revision||0)!==req.headers['if-match']){json(res,409,{error:'This lesson changed on another device. Export your current version as a backup, then reload before editing again.'});return}
     const revision=(existing?.revision||0)+1;delete document._storageRevision;put.run(id,JSON.stringify(document),revision);json(res,200,{saved:true,revision});return;
    }
    if(req.method==='DELETE'){const existing=find.get(id);if(!existing){json(res,404,{error:'Lesson not found'});return}if(String(existing.revision)!==req.headers['if-match']){json(res,409,{error:'This lesson changed on another device. Reload before deleting it.'});return}remove.run(id);json(res,200,{deleted:true});return}
    json(res,405,{error:'Method not allowed'});
   }catch(error){json(res,error.status||400,{error:error.message||'Could not save the lesson.'})}return;
  }
  const asset=assets.get(pathname);if(!asset||!['GET','HEAD'].includes(req.method)){json(res,404,{error:'Not found'});return}
  fs.readFile(path.join(__dirname,asset),(error,data)=>{if(error){json(res,500,{error:'App file unavailable'});return}res.writeHead(200,{'Content-Type':types[path.extname(asset)]});res.end(req.method==='HEAD'?undefined:data)});
 });
 server.on('close',()=>db.close());return {server,directory};
}
if(require.main===module){const port=Number(process.env.PORT||4173);const {server}=createJamServer({port});server.listen(port,'127.0.0.1',()=>{console.log(`JAM: http://127.0.0.1:${port}\nLaptop pairing setup: http://127.0.0.1:${port}/setup\nFiles stay in .jam-storage on this laptop. Keep this process open.`)})}
module.exports={createJamServer};
