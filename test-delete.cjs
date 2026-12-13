const {session}=require('./test.cjs');
const {createJamServer}=require('./storage-server.cjs');
const {IDBFactory}=require('fake-indexeddb');
const {once}=require('node:events');
const {randomUUID}=require('node:crypto');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
let checks=0;
function check(value,message){assert.ok(value,message);checks++;console.log('  PASS '+message)}
async function until(fn){for(let i=0;i<200;i++){if(await fn())return;await new Promise(r=>setTimeout(r,10))}throw new Error('Deletion did not finish')}
async function newPresentation(s,title){await s.click('[data-action="create"]');s.doc.querySelector('#new-title').value=title;s.doc.querySelector('#create-form').dispatchEvent(new s.w.Event('submit',{bubbles:true,cancelable:true}));await until(()=>s.api.current()?.title===title&&s.api.state.view==='studio');return s.api.current().id}
async function offlineChecks(){let s,reloaded;try{
 s=await session();const {api,doc,w}=s;api.openLesson('nursery');await s.click('[data-action="duplicate"]');await api.saveNow();const id=api.current().id;
 check(doc.querySelector('.studio-actions [data-action="delete-lesson"]')?.textContent.includes('Delete presentation'),'Editor exposes a labeled Delete presentation button');
 check(doc.querySelector('[aria-label="Delete current slide"]')?.textContent.includes('Delete slide'),'Selected slide has a labeled Delete slide button');
 check(doc.querySelectorAll('.slide-thumb-wrap [data-action="delete-slide"]').length===api.current().slides.length,'Every thumbnail has an individual delete control');
 const firstSlide=api.slide().id,count=api.current().slides.length;
 await s.click('[aria-label="Delete current slide"]');check(doc.querySelector('.deletion-slide-preview')&&api.current().slides.length===count,'Slide deletion first previews the slide and requests confirmation');
 await s.click('[data-action="close-modal"]');check(api.slide().id===firstSlide&&api.current().slides.length===count,'Cancel keeps the selected slide');
 api.state.slide=1;api.render();const selected=api.slide().id,remove=api.current().slides[2].id;
 await s.click('.slide-thumb-wrap [data-action="delete-slide"][data-index="2"]');await s.click('[data-action="confirm-delete-slide"]');
 check(!api.current().slides.some(page=>page.id===remove)&&api.slide().id===selected,'Deleting a different thumbnail preserves the current editing slide');
 api.undo();check(api.current().slides.some(page=>page.id===remove),'Undo restores the deleted slide');api.undo(true);check(!api.current().slides.some(page=>page.id===remove),'Redo reapplies slide deletion');
 await api.saveNow();reloaded=await session(s.factory);check(!reloaded.api.lessons.find(l=>l.id===id).slides.some(page=>page.id===remove),'Slide deletion persists after reopening JAM');reloaded.dom.window.close();reloaded=null;
 await s.click('[data-action="home"]');const card=doc.querySelector('.card-delete-button[data-id="'+id+'"]');check(card&&card.textContent.includes('Delete presentation'),'Saved presentation cards expose a direct Delete presentation button');
 await s.click('.card-delete-button[data-id="'+id+'"]');check(doc.querySelector('.deletion-summary').textContent.includes(api.lessons.find(l=>l.id===id).title),'Presentation confirmation identifies the exact presentation');
 await s.click('[data-action="close-modal"]');check(api.lessons.some(l=>l.id===id),'Cancel keeps the presentation');
 api.openLesson(id);const input=doc.querySelector('#lesson-title');input.value='Pending autosave presentation';input.dispatchEvent(new w.Event('input',{bubbles:true}));
 await s.click('.studio-actions [data-action="delete-lesson"]');await s.click('[data-action="confirm-delete-lesson"]');await until(()=>!api.lessons.some(l=>l.id===id));
 check(api.state.view==='dashboard'&&api.current()===undefined,'Deleting the open presentation safely returns to My lessons');
 check(!(await api.readAll()).some(l=>l.id===id),'Confirmed presentation is removed from IndexedDB');
 await new Promise(r=>setTimeout(r,450));await api.saveNow();check(!(await api.readAll()).some(l=>l.id===id),'Pending autosave cannot recreate a deleted presentation');
 const settings=JSON.parse(w.localStorage.getItem('jam-settings'));check(settings.last!==id,'Continue editing no longer points to the deleted presentation');
 api.undo();check(!api.lessons.some(l=>l.id===id),'An old editor undo cannot resurrect the deleted presentation');
 reloaded=await session(s.factory,null,settings);check(!reloaded.api.lessons.some(l=>l.id===id),'Presentation stays deleted after a fresh app session');reloaded.dom.window.close();reloaded=null;
 const one=await newPresentation(s,'One-slide presentation');const oldSlide=api.slide().id;await s.click('[aria-label="Delete current slide"]');check(doc.querySelector('.modal').textContent.includes('last slide'),'Final-slide confirmation explains its blank replacement');await s.click('[data-action="confirm-delete-slide"]');check(api.current().slides.length===1&&api.slide().id!==oldSlide&&api.slide().elements.length===0,'Deleting the final slide leaves a new editable blank slide');
 api.undo();check(api.slide().id===oldSlide&&api.slide().elements.length>0,'Undo restores the original final slide');
 // A file saving in the background must not revive the presentation after deletion.
 let started=false,release;const gate=new Promise(resolve=>release=resolve),put=api.mediaStore.put.bind(api.mediaStore);api.mediaStore.put=async(...args)=>{started=true;await gate;return put(...args)};
 api.pickMedia('video','add:video');const uploading=api.handleMedia(new w.File([new Uint8Array([1,2,3])],'pending-video.mp4',{type:'video/mp4'}));await until(()=>started);
 await s.click('.studio-actions [data-action="delete-lesson"]');await s.click('[data-action="confirm-delete-lesson"]');await until(()=>!api.lessons.some(l=>l.id===one));release();await uploading;
 check(!(await api.readAll()).some(l=>l.id===one),'Finishing an earlier media upload cannot recreate a deleted presentation');
 check(api.lessons.filter(l=>l.sample).length===6,'Deleting personal presentations preserves ready-to-teach samples');
 }finally{s?.dom.window.close();reloaded?.dom.window.close()}}
async function remoteChecks(){let first,second,latest;const directory=path.join(__dirname,'test-output','delete-'+randomUUID()),{server}=createJamServer({directory,port:0});server.listen(0,'127.0.0.1');await once(server,'listening');const endpoint='http://127.0.0.1:'+server.address().port,{key}=JSON.parse(fs.readFileSync(path.join(directory,'connection.json'),'utf8'));
 try{
  first=await session(new IDBFactory(),{endpoint,key});first.api.openLesson('nursery');await first.click('[data-action="duplicate"]');await first.api.saveNow();const id=first.api.current().id;
  second=await session(new IDBFactory(),{endpoint,key});second.api.openLesson(id);second.api.change(()=>second.api.current().title='Updated on another device');await second.api.saveNow();
  await first.click('.studio-actions [data-action="delete-lesson"]');await first.click('[data-action="confirm-delete-lesson"]');await until(()=>first.doc.querySelector('#delete-error')?.textContent.length>0);
  check(first.doc.querySelector('#delete-error').textContent.includes('changed on another device'),'Laptop deletion conflict gives clear feedback');
  check(first.api.lessons.some(l=>l.id===id)&&!first.doc.querySelector('[data-action="confirm-delete-lesson"]').disabled,'Failed deletion preserves the presentation and allows retry');
  latest=await session(new IDBFactory(),{endpoint,key});latest.api.openLesson(id);let deleting=false,release;const gate=new Promise(resolve=>release=resolve);latest.w.fetch=async(url,options)=>{if(options?.method==='DELETE'){deleting=true;await gate}return fetch(url,options)};
  await latest.click('.studio-actions [data-action="delete-lesson"]');await latest.click('[data-action="confirm-delete-lesson"]');await until(()=>deleting);
  check([...latest.doc.querySelectorAll('.modal button')].every(button=>button.disabled),'Confirming deletion locks the dialog against duplicate or misleading cancel actions');
  latest.doc.body.dispatchEvent(new latest.w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));check(latest.doc.querySelector('.modal[aria-busy="true"]'),'Escape cannot dismiss a deletion that is already in progress');release();await until(()=>latest.api.state.view==='dashboard');
  check(!(await latest.api.readAll()).some(l=>l.id===id),'Current-version presentation deletes from the laptop API');
 }finally{first?.dom.window.close();second?.dom.window.close();latest?.dom.window.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve))}}
async function run(){await offlineChecks();await remoteChecks();console.log(`\n${checks} presentation/slide deletion checks passed. No existing user presentations were touched.`)}
run().catch(error=>{console.error(error);process.exitCode=1});
