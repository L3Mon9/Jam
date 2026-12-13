const {session}=require('./test.cjs');
const {createJamServer}=require('./storage-server.cjs');
const {IDBFactory}=require('fake-indexeddb');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {randomUUID}=require('node:crypto');
const assert=require('node:assert/strict');
const {once}=require('node:events');
let checks=0;
function check(value,message){assert.ok(value,message);checks++;console.log('  PASS '+message)}
async function workerChecks(){
 const scope='https://jam.example/Presentation/',handlers={},stores=new Map();let online=true;
 const cache=()=>({items:new Map(),async addAll(files){for(const file of files){const url=new URL(file,scope),name=file==='./'?'index.html':file.replace('./','');this.items.set(url.pathname,new Response(fs.readFileSync(path.join(__dirname,'dist',name))))}},async put(key,response){this.items.set(new URL(key,scope).pathname,response.clone())},async match(key){return this.items.get(new URL(key,scope).pathname)?.clone()}});
 stores.set('other-app-cache',cache());stores.set('jam-offline-shell-obsolete',cache());
 const context=vm.createContext({URL,Response,AbortController,setTimeout,clearTimeout,self:{registration:{scope},location:{origin:'https://jam.example'},clients:{async claim(){}},async skipWaiting(){},addEventListener(name,fn){handlers[name]=fn}},caches:{async open(name){if(!stores.has(name))stores.set(name,cache());return stores.get(name)},async keys(){return [...stores.keys()]},async delete(name){return stores.delete(name)}},fetch:async request=>{if(!online)throw new TypeError('Offline');const url=new URL(typeof request==='string'?request:request.url);const name=url.pathname.split('/').at(-1)||'index.html';return new Response(fs.readFileSync(path.join(__dirname,'dist',name)))}});
 vm.runInContext(fs.readFileSync('sw.js','utf8'),context,{filename:'sw.js'});
 let installing;handlers.install({waitUntil(promise){installing=promise}});await installing;
 check(stores.get('jam-offline-shell-v6').items.size===13,'Service worker installs every app-shell asset');
 let activating;handlers.activate({waitUntil(promise){activating=promise}});await activating;
 check(!stores.has('jam-offline-shell-obsolete')&&stores.has('other-app-cache'),'Cache updates preserve unrelated applications');
 online=false;
 for(const file of ['','index.html','app.js','data.js','decorations.js','offline.js','media-store.js','laptop-storage.js','styles.css','rainbow.css','offline.css','manifest.webmanifest','jam-icon.svg']){
  let response;handlers.fetch({request:{method:'GET',url:scope+file,mode:file===''?'navigate':'cors'},respondWith(promise){response=promise}});const result=await response;check(result.status===200&&(await result.text()).length>0,'Offline cache serves '+(file||'the saved app URL'));
 }
 for(const file of ['api/lessons','api/info','setup','.jam-storage/connection.json']){let intercepted=false;handlers.fetch({request:{method:'GET',url:scope+file},respondWith(){intercepted=true}});check(!intercepted,'Service worker never caches '+file)}
 let intercepted=false;handlers.fetch({request:{method:'GET',url:'https://another.example/app.js'},respondWith(){intercepted=true}});check(!intercepted,'External requests stay outside the offline cache');
 handlers.fetch({request:{method:'PUT',url:scope+'app.js'},respondWith(){intercepted=true}});check(!intercepted,'Write requests are never cached');
}
async function storageChecks(){
 const directory=path.join(__dirname,'test-output','offline-migration-'+randomUUID());const {server}=createJamServer({directory,port:0});server.listen(0,'127.0.0.1');await once(server,'listening');const endpoint='http://127.0.0.1:'+server.address().port;const {key}=JSON.parse(fs.readFileSync(path.join(directory,'connection.json'),'utf8'));let s;
 try{
  s=await session(new IDBFactory(),{endpoint,key});s.api.openLesson('nursery');await s.click('[data-action="duplicate"]');await s.api.saveNow();const title=s.api.current().title;
  await s.click('[data-action="home"]');await s.click('[data-action="storage-settings"]');
  check(s.doc.querySelector('.offline-storage-card')&&s.doc.querySelector('#offline-copy').checked,'Storage panel offers offline mode with lesson migration enabled');
  await s.click('[data-action="offline-storage"]');for(let i=0;i<100&&s.doc.querySelector('.modal');i++)await new Promise(resolve=>setTimeout(resolve,20));check(!s.doc.querySelector('.modal'),'Offline-storage switch completes before reopening the app');await s.api.saveNow();
  check(s.w.localStorage.getItem('jam-storage-mode')==='offline'&&!s.w.localStorage.getItem('jam-laptop-connection'),'Switching offline removes the active laptop dependency');
  check(s.api.lessons.some(l=>l.title===title),'Switching offline preserves a copy of the loaded laptop lesson');
  const docs=await s.api.readAll();check(docs.some(l=>l.title===title),'Migrated laptop lessons are persisted in device IndexedDB');
  const remote=await(await fetch(endpoint+'/api/lessons',{headers:{Authorization:'Bearer '+key}})).json();check(remote.lessons.some(l=>l.title===title),'Offline migration preserves the original laptop copy');
  const factory=s.factory;s.dom.window.close();s=await session(factory);check(s.api.lessons.some(l=>l.title===title),'Offline library survives reopening without a laptop connection');
 }finally{s?.dom.window.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve))}
 // A stale historical connection must not silently opt a new build into laptop mode.
 const context=vm.createContext({localStorage:{getItem:key=>key==='jam-laptop-connection'?JSON.stringify({endpoint:'https://old.example',key:'old-key'}):null},Map});vm.runInContext(fs.readFileSync('laptop-storage.js','utf8').replaceAll('export ','')+';globalThis.storage=new LaptopStorage()',context);check(!context.storage.connected,'Offline device storage is the default even with an old pairing record');
}
async function run(){
 const output=fs.readdirSync('dist');check(output.length===13,'Vercel output contains only the 13 intended frontend files');check(!output.some(name=>/sqlite|connection|server|test|\.env/.test(name)),'Vercel output excludes databases, credentials, backend, and tests');const config=JSON.parse(fs.readFileSync('vercel.json','utf8'));check(config.outputDirectory==='dist'&&config.buildCommand==='npm run build','Vercel configuration deploys the isolated frontend build');await workerChecks();await storageChecks();console.log(`\n${checks} offline-storage and deployment checks passed. Real-browser offline launch remains unverified.`);
}
run().catch(error=>{console.error(error);process.exitCode=1});
