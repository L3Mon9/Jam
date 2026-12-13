const {JSDOM}=require('jsdom');
const {IDBFactory}=require('fake-indexeddb');
const fs=require('fs');
const vm=require('vm');
const assert=require('node:assert/strict');
const {webcrypto}=require('crypto');

const pause=(ms=15)=>new Promise(resolve=>setTimeout(resolve,ms));
let assertions=0;
function check(value,message){assert.ok(value,message);assertions++;console.log(`  PASS ${message}`)}
async function session(factory=new IDBFactory(),connection=null,savedSettings=null){
 const html=fs.readFileSync('index.html','utf8');
 const dom=new JSDOM(html,{url:'http://localhost:4173',runScripts:'outside-only',pretendToBeVisual:true});
 const w=dom.window;
 w.indexedDB=factory;
 if(savedSettings)w.localStorage.setItem('jam-settings',JSON.stringify(savedSettings));
 w.fetch=fetch;w.AbortController=AbortController;
 if(connection){w.localStorage.setItem('jam-laptop-connection',JSON.stringify(connection));w.localStorage.setItem('jam-storage-mode','laptop')}
 w.structuredClone=structuredClone;
 w.Blob=Blob;w.File=File;w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;
 w.FileReader=class{readAsText(blob){blob.text().then(result=>{this.result=result;this.onload?.()}).catch(error=>{this.error=error;this.onerror?.()})}readAsDataURL(blob){blob.arrayBuffer().then(buffer=>{this.result='data:'+blob.type+';base64,'+Buffer.from(buffer).toString('base64');this.onload?.()}).catch(error=>{this.error=error;this.onerror?.()})}};
 Object.defineProperty(w.crypto,'randomUUID',{value:()=>webcrypto.randomUUID()});
 w.matchMedia=()=>({matches:true});
 w.scrollTo=()=>{};
 w.speechSynthesis={cancel(){},speak(u){setTimeout(()=>u.onend?.(),1)}};
 w.SpeechSynthesisUtterance=class{constructor(text){this.text=text}};
 w.Image=class{set src(value){this.value=value;setTimeout(()=>this.onload?.(),1)}};
 w.HTMLMediaElement.prototype.canPlayType=()=> 'probably';
 w.HTMLMediaElement.prototype.pause=function(){};
 w.HTMLAnchorElement.prototype.click=function(){};
 const downloads=[];
 w.URL.createObjectURL=blob=>{downloads.push(blob);return 'blob:test-'+downloads.length};
 w.URL.revokeObjectURL=()=>{};
 const ctx=dom.getInternalVMContext();
 vm.runInContext(fs.readFileSync('data.js','utf8').replaceAll('export ',''),ctx,{filename:'data.js'});
 vm.runInContext(fs.readFileSync('decorations.js','utf8').replaceAll('export ','').replace(/^import .*?;\r?\n/gm,''),ctx,{filename:'decorations.js'});
 vm.runInContext(fs.readFileSync('media-store.js','utf8').replaceAll('export ',''),ctx,{filename:'media-store.js'});
 vm.runInContext(fs.readFileSync('offline.js','utf8').replaceAll('export ',''),ctx,{filename:'offline.js'});
 vm.runInContext(fs.readFileSync('laptop-storage.js','utf8').replaceAll('export ',''),ctx,{filename:'laptop-storage.js'});
 vm.runInContext(fs.readFileSync('app.js','utf8').replace(/^import .*?;\r?\n/gm,'').replace(/boot\(\);\s*$/,'' )+`
 globalThis.testAPI={blankAnswerKey,blankExample,mediaStore,readLessonArchive,createLessonArchive,validateMediaSize,boot,state,get lessons(){return lessons},current,slide,selected,actions,saveNow,openLesson,sanitizeLesson,sanitizeActivity,answer,resetActivity,readAll,render,change,undo,exportLesson,importFile,handleMedia,pickMedia,saveActivity,get names(){return names},get audio(){return audio}};`,ctx,{filename:'app.js'});
 await w.testAPI.boot();
 await pause();
 return {dom,w,api:w.testAPI,downloads,factory,doc:w.document,click:async function(selector){const el=w.document.querySelector(selector);assert.ok(el,`Missing UI element: ${selector}`);el.click();await pause();},readBlob:blob=>new Promise((resolve,reject)=>{const reader=new w.FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsText(blob)})};
}
async function run(){
 console.log('\nJAM classroom journey — DOM + IndexedDB checks\n');
 const s=await session();const {api,doc,w}=s;
 check(doc.querySelectorAll('.lesson-card').length===6,'Dashboard seeds six illustrated mini-lessons');
 check(api.lessons.every(l=>l.slides.length===5&&l.slides.filter(s=>s.activity).length===3),'Every sample has an introduction, three activities, and closing review');
 check(api.lessons.every(l=>l.objective),'Each sample has a learning objective');
 await s.click('[data-action="filter-grade"][data-grade="Nursery"]');
 check(doc.querySelectorAll('.lesson-card').length===1,'Grade filter narrows the lesson library');
 await s.click('.lesson-card [data-action="edit"]');
 check(api.state.view==='studio'&&api.current().id==='nursery','Nursery sample opens in the lesson studio');
 await s.click('[data-action="preview"]');
 check(api.state.view==='present'&&doc.querySelector('.presentation'),'Preview opens an uncluttered classroom view');
 await s.click('[data-action="next-slide"]');
 check(doc.querySelector('[data-action="clue-sound"]'),'Animal question has a replayable sound control');
 let played=[];const originalPlay=api.audio.play;api.audio.play=sound=>played.push(sound);
 await s.click('[data-action="clue-sound"]');await s.click('[data-action="clue-sound"]');
 check(played.join(',')==='cow,cow','Nursery animal clue can be played and replayed');api.audio.play=originalPlay;
 await s.click('[data-action="visual-clue"]');
 check(doc.querySelector('.activity-feedback').textContent.includes('milk'),'Visual animal clue can be revealed');
 await s.click('[data-action="answer"][data-index="1"]');
 check(api.state.feedback.correct===false,'Incorrect answer gives an encouraging retry');
 await s.click('[data-action="try-again"]');await s.click('[data-action="answer"][data-index="0"]');
 check(api.state.feedback.correct&&doc.querySelector('.correct'),'Correct answer reveals an explanation');
 check(!doc.querySelector('#teacher-notes'),'Teacher notes stay out of the classroom view');
 await s.click('[data-action="exit-present"]');await s.click('[data-action="duplicate"]');
 const id=api.current().id;
 check(id!=='nursery'&&!api.current().sample&&api.current().title.includes('my version'),'Sample duplicates as a separate editable lesson');
 const initialImage=api.slide().elements.find(e=>e.kind==='image');api.state.selected=initialImage.id;
 api.render();api.pickMedia('image',`replace:${initialImage.id}`);
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jS9sAAAAASUVORK5CYII=','base64');
 await api.handleMedia(new w.File([png],'classroom-picture.png',{type:'image/png'}));
 check(api.selected().src.startsWith('data:image/png')&&api.selected().alt==='classroom-picture.png','Uploaded picture replaces the selected picture');
 api.pickMedia('video','add:video');
 await api.handleMedia(new w.File([new Uint8Array([0,0,0,24,102,116,121,112,105,115,111,109])],'classroom-video.mp4',{type:'video/mp4'}));
 check(api.slide().elements.some(e=>e.kind==='video'&&e.src.startsWith('jam-media:')),'Video upload is embedded in the lesson');
 await s.click('[data-action="add-activity"]');
 doc.querySelector('#activity-question').value='Which friend says quack?';
 const inputs=doc.querySelectorAll('.choice-text');inputs[0].value='Duck';inputs[1].value='Cat';
 doc.querySelector('#activity-explanation').value='A duck says quack.';
 doc.querySelector('#activity-form').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));
 await pause();
 check(api.slide().activity.question==='Which friend says quack?'&&api.current().slides.length===6,'Teacher creates a new playable activity through the form');
 await api.saveNow();
 const count=api.current().slides.length;
 const persisted=(await api.readAll()).find(l=>l.id===id);
 check(persisted.slides.length===count&&persisted.slides.some(s=>s.elements.some(e=>e.kind==='video')),'IndexedDB saves slides and uploaded video');
 const refreshed=await session(s.factory);
 check(refreshed.api.lessons.some(l=>l.id===id&&l.slides.length===6),'Lesson and media survive a fresh app session (refresh)');
 refreshed.api.openLesson(id,true);
 check(refreshed.doc.querySelector('.presentation')&&refreshed.api.current().slides.some(s=>s.elements.some(e=>e.kind==='video')),'Saved lesson presents with uploaded media after refresh');
 await refreshed.api.exportLesson(id);
 const exportedBlob=refreshed.downloads.at(-1);const {data:exported,assets:exportedAssets}=await refreshed.api.readLessonArchive(exportedBlob);
 check(exported.format==='JAM'&&exported.lesson.slides.length===6,'JAM lesson export includes the complete slide deck');
 check(exported.lesson.slides.some(s=>s.elements.some(e=>e.src?.startsWith('data:image/png'))),'Export embeds uploaded picture bytes');
 check(exportedAssets.some(a=>a.type==='video/mp4'&&a.blob.size===12),'Export embeds uploaded video bytes as a binary attachment');
 check(!('names'in exported)&&!('class'in exported.lesson),'Export has no class list or student names');
 const fresh=await session();
 await fresh.api.importFile(exportedBlob);
 check(fresh.api.current().id!==id&&fresh.api.current().slides.length===6,'Import restores the deck into a fresh storage session with a new ID');
 check(fresh.api.current().slides.some(s=>s.elements.some(e=>e.kind==='video'&&e.alt==='classroom-video.mp4')),'Imported deck retains video bytes and label');
 check(fresh.api.current().slides.some(s=>s.activity?.question==='Which friend says quack?'),'Imported teacher-created activity remains playable');
 await fresh.api.saveNow();
 const freshReload=await session(fresh.factory);
 check(freshReload.api.lessons.some(l=>!l.sample&&l.slides.length===6),'Imported deck is persisted, not just held in memory');
 // Slide operations and history.
 api.state.view='studio';api.state.slide=0;api.render();
 const before=api.current().slides.length;
 await s.click('[data-action="add-slide"]');check(api.current().slides.length===before+1,'Add slide works');
 await s.click('[data-action="duplicate-slide"]');check(api.current().slides.length===before+2,'Duplicate slide works');
 const slideId=api.slide().id;await s.click('[data-action="move-slide-up"]');check(api.slide().id===slideId,'Move-slide button preserves selected slide');
 await s.click('[aria-label="Delete current slide"]');await s.click('[data-action="confirm-delete-slide"]');check(api.current().slides.length===before+1,'Delete slide works');
 await s.click('[data-action="undo"]');check(api.current().slides.length===before+2,'Undo restores deleted slide');
 await s.click('[data-action="redo"]');check(api.current().slides.length===before+1,'Redo reapplies deletion');
 await s.click('[data-action="add-text"]');
 const pos=api.selected().x;doc.dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));
 check(api.selected().x===pos+1,'Keyboard provides a canvas positioning alternative');
 // Play each seeded lesson correctly.
 for(const lesson of api.lessons.filter(l=>l.sample)){
  api.openLesson(lesson.id,true);
  for(let i=1;i<=3;i++){api.state.slide=i;api.resetActivity();const a=api.slide().activity;if(Array.isArray(a.answer))for(const n of a.answer)api.answer(n);else api.answer(a.answer);check(api.state.feedback.correct,`${lesson.grade}: activity ${i} accepts the correct answer`)}
 }
 // Matching & sorting have distinct prompt-driven behavior.
 for(const type of ['matching','sorting']){
  const a={type,question:'Find where it belongs',choices:[{prompt:'Red fruit',text:'Apple'},{prompt:'Yellow fruit',text:'Banana'}],answer:0,feedback:'You found it!',explanation:'Color helps us sort.'};
  api.slide().activity=a;api.resetActivity();api.answer(0);check(api.state.picks.length===1,`${type} advances to its second prompt`);api.answer(1);check(api.state.picks.length===2&&api.state.feedback.correct,`${type} completes every pair`);
 }
 // Input validation and primary actions.
 assert.throws(()=>api.sanitizeActivity({question:'Invalid',choices:[{text:'a'},{text:'b'}],answer:9,type:'quiz'}));assertions++;
 assert.throws(()=>api.sanitizeLesson({title:'Invalid',slides:[{elements:[{kind:'image',src:'https://remote.example/image.png'}]}]}));assertions++;
 console.log('  PASS Invalid answer keys and external media are rejected');
 api.state.view='dashboard';api.state.nav='templates';api.render();
 check(doc.querySelectorAll('.template-card').length===7,'All seven reusable activity templates are available');
 const missing=new Set();
 for(const view of ['dashboard','studio','present']){api.state.view=view;api.render();for(const el of doc.querySelectorAll('[data-action]'))if(!api.actions[el.dataset.action])missing.add(el.dataset.action)}
 check(missing.size===0,'Every rendered dashboard, studio, and presentation action has a handler');
 const formSession=await session();await formSession.click('[data-action="create"]');
 check([...formSession.doc.querySelectorAll('form [data-action]')].every(b=>b.type==='button'),'Secondary form actions never accidentally submit forms');
 const classNames=['Maya Example','Leo Sample','Sofia Demo'];api.state.view='present';api.render();await s.click('[data-action="class-list"]');doc.querySelector('#class-names').value=classNames.join('\n');await s.click('[data-action="save-draw"]');const drawn=[api.state.name];await s.click('[data-action="draw-name"]');drawn.push(api.state.name);await s.click('[data-action="draw-name"]');drawn.push(api.state.name);
 check(new Set(drawn).size===3&&drawn.every(n=>!n.includes(' ')),'Call-a-name draws without repeats and displays first names only');
 await api.exportLesson(api.current().id);const nameExport=await s.readBlob(s.downloads.at(-1));check(!classNames.some(n=>nameExport.includes(n)),'Saved class names stay out of lesson exports');
 console.log(`\n${assertions} checks passed.\nReal-browser appearance, fullscreen, media decoding, and sound output remain manual checks.\n`);
 for(const x of [s,refreshed,fresh,freshReload,formSession])x.dom.window.close();
}
if(require.main===module)run().catch(error=>{console.error(error);process.exitCode=1});
module.exports={session};
