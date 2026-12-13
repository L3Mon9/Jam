const {session}=require('./test.cjs');
const {IDBFactory}=require('fake-indexeddb');
const assert=require('node:assert/strict');
const MB=1024*1024;
let checks=0;
function check(value,message){assert.ok(value,message);checks++;console.log('  PASS '+message)}
async function records(factory){return new Promise((resolve,reject)=>{const r=factory.open('jam-classroom');r.onsuccess=()=>{const db=r.result,q=db.transaction('media').objectStore('media').getAll();q.onsuccess=()=>{resolve(q.result);db.close()};q.onerror=reject};r.onerror=reject})}
async function oldDatabase(){const factory=new IDBFactory();await new Promise((resolve,reject)=>{const r=factory.open('jam-classroom',1);r.onupgradeneeded=()=>r.result.createObjectStore('lessons',{keyPath:'id'});r.onsuccess=()=>{const db=r.result,tx=db.transaction('lessons','readwrite');tx.objectStore('lessons').put({id:'legacy',title:'Existing device lesson',grade:'Nursery',subject:'Math',art:'garden',sample:false,slides:[{id:'one',background:'#fff9ee',elements:[{id:'text',kind:'text',text:'Keep me',x:5,y:5,w:90,h:30,size:30,color:'#243f38'}]}]});tx.oncomplete=()=>{db.close();resolve()};tx.onerror=reject};r.onerror=reject});return factory}
async function run(){
 let s,refreshed,fresh;
 try{
  s=await session(await oldDatabase());const {api,w}=s;
  check(api.lessons.some(l=>l.id==='legacy'),'Database upgrade preserves existing version-1 lessons');
  for(const size of [500,800]){api.validateMediaSize({type:'video/mp4',size:size*MB});check(true,`${size} MB video is accepted by the file-size policy`)}
  assert.throws(()=>api.validateMediaSize({type:'video/mp4',size:800*MB+1}),/800 MB/);checks++;
  assert.throws(()=>api.validateMediaSize({type:'audio/mpeg',size:60*MB+1}),/60 MB/);checks++;
  assert.throws(()=>api.validateMediaSize({type:'image/png',size:12*MB+1}),/12 MB/);checks++;
  console.log('  PASS Video, audio, and image limits reject files above their respective maximums');
  api.openLesson('legacy');let reads=0;const Reader=w.FileReader;w.FileReader=class extends Reader{readAsDataURL(file){if(file.type.startsWith('video/'))reads++;super.readAsDataURL(file)}};
  const bytes=new Uint8Array(8*MB);bytes[0]=27;bytes[bytes.length-1]=93;const video=new w.File([bytes],'binary-video.mp4',{type:'video/mp4'});
  api.pickMedia('video','add:video');await api.handleMedia(video);const initial=api.slide().elements.find(e=>e.kind==='video'),ref=initial.src;
  check(ref.startsWith('jam-media:')&&reads===0,'Video upload stores binary media without FileReader/base64 conversion');
  check(JSON.stringify(api.current()).length<20000,'Lesson metadata stays small after an 8 MB video upload');
  check(api.mediaStore.get(ref).blob.size===video.size,'IndexedDB media record preserves every video byte');
  check(s.doc.querySelector('video').getAttribute('src').startsWith('blob:'),'Video playback uses a temporary object URL');
  const firstId=api.current().id;await api.saveNow();
  refreshed=await session(s.factory);refreshed.api.openLesson(firstId);
  check(refreshed.api.mediaStore.get(ref).blob.size===video.size&&refreshed.doc.querySelector('video').src.startsWith('blob:'),'Refreshing restores stored media and recreates a playback URL');
  await s.click('[data-action="duplicate"]');
  check(api.slide().elements.find(e=>e.kind==='video').src===ref&&(await records(s.factory)).length===1,'Duplicating a lesson shares the video record instead of copying its bytes');
  api.state.selected=api.slide().elements.find(e=>e.kind==='video').id;api.pickMedia('video','replace:'+api.state.selected);await api.handleMedia(new w.File([new Uint8Array([1,2,3])],'replacement.mp4',{type:'video/mp4'}));const replacement=api.selected().src;
  api.undo();check(api.slide().elements.find(e=>e.kind==='video').src===ref,'Undo restores the original media reference');api.undo(true);check(api.slide().elements.find(e=>e.kind==='video').src===replacement,'Redo restores the replacement without cloning video bytes');
  await api.exportLesson(firstId);const archive=s.downloads.at(-1);
  check(archive.size>video.size&&archive.size<video.size+20000,'JAM v2 backup carries raw video without base64 size expansion');
  const slices=[];const guarded={size:archive.size,slice(start,end,type){slices.push(end-start);return archive.slice(start,end,type)},text(){throw new Error('Must not read the whole backup as text')}};
  const parsed=await api.readLessonArchive(guarded);
  check(parsed.data.version===2&&parsed.assets.length===1&&slices[0]===10&&slices[1]<20000,'Archive parser reads only its header and manifest as text');
  check(new Uint8Array(await parsed.assets[0].blob.slice(0,1).arrayBuffer())[0]===27&&new Uint8Array(await parsed.assets[0].blob.slice(-1).arrayBuffer())[0]===93,'Binary archive preserves the first and last video bytes');
  fresh=await session();await fresh.api.importFile(archive);const imported=fresh.api.current().slides[0].elements.find(e=>e.kind==='video');
  check(imported.src!==ref&&fresh.api.mediaStore.get(imported.src).blob.size===video.size,'Fresh-session import restores media using a new asset ID');
  check(JSON.stringify(fresh.api.current()).length<20000,'Import keeps video bytes outside lesson metadata');
  await assert.rejects(api.readLessonArchive(archive.slice(0,archive.size-1)),/invalid|incomplete/i);checks++;
  console.log('  PASS Truncated binary backups are rejected');
  // Check capacity and type rejection before attempting any storage write.
  api.openLesson(firstId);const before=(await records(s.factory)).length;
  Object.defineProperty(w.navigator,'storage',{configurable:true,value:{estimate:async()=>({quota:4*MB,usage:3*MB})}});
  api.pickMedia('video','add:video');await api.handleMedia(video);
  check((await records(s.factory)).length===before&&s.doc.querySelector('#toast').textContent.includes('Not enough'),'Insufficient quota produces feedback before writing a large file');
  Object.defineProperty(w.navigator,'storage',{configurable:true,value:undefined});
  w.HTMLMediaElement.prototype.canPlayType=()=>'';await api.handleMedia(video);
  check((await records(s.factory)).length===before&&s.doc.querySelector('#toast').textContent.includes('format'),'Unsupported playback formats are rejected before saving');
  const legacy={format:'JAM',version:1,lesson:{title:'Old JSON backup',slides:[{elements:[{kind:'video',src:'data:video/mp4;base64,AAAA',alt:'Legacy video',x:5,y:5,w:50,h:40}]}]}};
  await fresh.api.importFile(new Blob([JSON.stringify(legacy)],{type:'application/json'}));check(fresh.api.current().title==='Old JSON backup','Existing JSON lesson backups remain importable');
  console.log(`\n${checks} binary-media checks passed. Size-boundary tests cover 500/800 MB; the byte-persistence fixture is 8 MB. Actual 800 MB browser playback is not tested.`);
 }finally{s?.dom.window.close();refreshed?.dom.window.close();fresh?.dom.window.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1});
