const {createJamServer}=require('./storage-server.cjs');
const {session}=require('./test.cjs');
const {IDBFactory}=require('fake-indexeddb');
const {randomUUID}=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {once}=require('node:events');
const vm=require('node:vm');
const http=require('node:http');
function rawStatus(url,headers){return new Promise((resolve,reject)=>{http.get(url,{headers},res=>{res.resume();resolve(res.statusCode)}).on('error',reject)})}
let checks=0;
function check(value,message){assert.ok(value,message);checks++;console.log('  PASS '+message)}
async function start(directory){const instance=createJamServer({directory,port:0});instance.server.listen(0,'127.0.0.1');await once(instance.server,'listening');return {...instance,endpoint:'http://127.0.0.1:'+instance.server.address().port}}
async function stop(server){server.closeAllConnections();await new Promise(resolve=>server.close(resolve))}
async function run(){
 const directory=path.join(__dirname,'test-output','storage-'+randomUUID());let instance;let first,second;
 try{
  instance=await start(directory);const base=instance.endpoint;
  const setup=await fetch(base+'/setup');const html=await setup.text();const key=html.match(/Pair using this private key:<code>([\w-]+)<\/code>/)[1];
  const headers={Authorization:'Bearer '+key};
  check(setup.status===200&&key.length>=40,'Pairing key is available directly on the laptop only');
  check((await fetch(base+'/api/lessons')).status===401,'Unpaired devices cannot read lessons or media');
  check((await fetch(base+'/api/lessons',{method:'PUT',body:'{}'})).status===401,'Unpaired devices cannot write lessons');
  check((await rawStatus(base+'/setup',{Host:'outside.ngrok-free.app'}))===403,'Public tunnel host cannot open the private setup page');
  check((await fetch(base+'/setup',{headers:{'X-Forwarded-For':'203.0.113.11'}})).status===403,'Forwarded setup requests cannot obtain the pairing key');
  check((await fetch(base+'/api/info',{headers:{...headers,Origin:'https://unrelated.example'}})).status===403,'Unrelated website origins cannot use the API');
  check((await fetch(base+'/api/info',{headers:{...headers,Origin:'https://jam-rainbow-classroom-d7f3.galinjhonlemon.chatgpt.site'}})).headers.get('Access-Control-Allow-Origin')==='https://jam-rainbow-classroom-d7f3.galinjhonlemon.chatgpt.site','Configured online JAM frontend can use laptop storage');
  for(const asset of ['/.jam-storage/connection.json','/.jam-storage/lessons.sqlite','/server.cjs','/storage-server.cjs','/.git/config'])check((await fetch(base+asset)).status===404,'Server does not serve '+asset);
  first=await session(new IDBFactory(),{endpoint:base,key});
  check(first.api.lessons.length===6,'Connected app seeds six mini-lessons onto the laptop');
  const all=await(await fetch(base+'/api/lessons',{headers})).json();
  check(all.lessons.length===6,'Sample lessons are stored in the real laptop API');
  const browserRows=await new Promise((resolve,reject)=>{const r=first.factory.open('jam-classroom');r.onsuccess=()=>{const db=r.result,read=db.transaction('lessons').objectStore('lessons').getAll();read.onsuccess=()=>{resolve(read.result);db.close()};read.onerror=reject}});
  check(browserRows.length===0,'Laptop mode does not write lessons or media to browser IndexedDB');
  first.api.openLesson('nursery');
  await first.click('[data-action="duplicate"]');await first.api.saveNow();
  const id=first.api.current().id;
  first.api.pickMedia('video','add:video');await first.api.handleMedia(new first.w.File([new Uint8Array([0,0,0,24,102,116,121,112])],'laptop-video.mp4',{type:'video/mp4'}));
  const remote=await(await fetch(base+'/api/lessons',{headers})).json();
  check(remote.lessons.find(l=>l.id===id).slides[0].elements.some(e=>e.kind==='video'&&e.src.startsWith('data:video/mp4')),'Uploaded video bytes are saved in the laptop database');
  second=await session(new IDBFactory(),{endpoint:base,key});
  check(second.api.lessons.some(l=>l.id===id),'Another device reads the same saved lesson from the laptop');
  second.api.openLesson(id);first.api.change(()=>first.api.current().title='Updated from device one');await first.api.saveNow();
  const stale=second.api.current();const response=await fetch(base+'/api/lessons/'+id,{method:'PUT',headers:{...headers,'Content-Type':'application/json','If-Match':String(stale._storageRevision)},body:JSON.stringify({...stale,title:'Stale device overwrite'})});
  check(response.status===409,'Stale edits cannot overwrite a newer lesson from another device');
  const invalid=await fetch(base+'/api/lessons/invalid',{method:'PUT',headers:{...headers,'Content-Type':'application/json','If-Match':'0'},body:JSON.stringify({id:'invalid',title:'bad',slides:[{elements:[{kind:'image',src:'https://remote.example/private.png'}]}]})});
  check(invalid.status===400,'Server validates lesson media rather than trusting the browser');
  const deleted=await fetch(base+'/api/lessons/'+id,{method:'DELETE',headers:{...headers,'If-Match':'0'}});check(deleted.status===409,'Stale delete requests cannot remove another device’s changes');
  first.dom.window.close();first=null;second.dom.window.close();second=null;
  await stop(instance.server);instance=await start(directory);
  const reopened=await(await fetch(instance.endpoint+'/api/lessons',{headers})).json();
  check(reopened.lessons.find(l=>l.id===id)?.title==='Updated from device one','Lessons and uploaded media survive a laptop server restart');
  check(fs.statSync(path.join(directory,'lessons.sqlite')).size>0,'Database lives on the laptop filesystem');
  const latest=reopened.lessons.find(l=>l.id===id)._storageRevision;
  check((await fetch(instance.endpoint+'/api/lessons/'+id,{method:'DELETE',headers:{...headers,'If-Match':String(latest)}})).status===200,'Paired device can delete a lesson using its current revision');
  // Client endpoint validation and understandable offline failures.
  const context=vm.createContext({localStorage:{getItem:()=>null},URL,Map,AbortController,setTimeout,clearTimeout,fetch:async()=>{throw new TypeError('offline')}});
  vm.runInContext(fs.readFileSync('laptop-storage.js','utf8').replaceAll('export ','')+';globalThis.client=new LaptopStorage()',context);
  assert.throws(()=>context.client.normalize('http://public.example'));checks++;
  assert.throws(()=>context.client.normalize('https://user:password@example.com'));checks++;
  context.client.config={endpoint:'https://laptop.example',key:'test'};await assert.rejects(context.client.all(),/Cannot reach your laptop/);checks++;
  console.log(`\n${checks} laptop-storage checks passed. No public tunnel was opened by these tests.`);
 }finally{first?.dom.window.close();second?.dom.window.close();if(instance?.server.listening)await stop(instance.server)}
}
run().catch(error=>{console.error(error);process.exitCode=1});
