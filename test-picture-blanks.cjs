const {session}=require('./test.cjs');
const assert=require('node:assert/strict');
let checks=0;
function check(value,message){assert.ok(value,message);checks++;console.log('  PASS '+message)}
async function until(fn){for(let i=0;i<200;i++){if(fn())return;await new Promise(r=>setTimeout(r,10))}throw new Error('Activity did not finish updating')}
function change(s,selector,value){const el=s.doc.querySelector(selector);assert.ok(el,selector);el.value=value;el.dispatchEvent(new s.w.Event('change',{bubbles:true}))}
async function submit(s){s.doc.querySelector('#activity-form').dispatchEvent(new s.w.Event('submit',{bubbles:true,cancelable:true}));await new Promise(r=>setTimeout(r,35))}
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jS9sAAAAASUVORK5CYII=','base64');
async function picture(s,index,name){await s.click('[data-action="choice-picture"][data-index="'+index+'"]');await s.api.handleMedia(new s.w.File([png],name+'.png',{type:'image/png'}))}
async function run(){let s,fresh,reloaded;try{
 s=await session();const {api,doc,w}=s;await s.click('[data-action="nav"][data-nav="templates"]');await s.click('[data-type="blanks"]');await until(()=>doc.querySelector('#cloze-passage'));
 check(doc.querySelectorAll('.blank-answer-setting').length===4,'Teacher has a separate correct-answer selector for every example blank');
 check(doc.querySelectorAll('.blank-hint-setting').length===4&&doc.querySelector('#blank-hint-0').value==='Araw ng linggo'&&doc.querySelector('#blank-hint-3').value==='Uri ng panahon','Every example blank has a meaningful default placeholder');
 change(s,'#cloze-passage','Ang panahon ay [[blank]].\nAng hayop ay [[blank]].');check(doc.querySelectorAll('.blank-answer-setting').length===2,'Editing sentences refreshes the per-blank configuration');
 await s.click('[data-action="remove-choice"][data-index="3"]');await s.click('[data-action="remove-choice"][data-index="2"]');await picture(s,0,'cat');await picture(s,1,'sunny');
 change(s,'.choice-text[data-index="0"]','');change(s,'.choice-text[data-index="1"]','');change(s,'.choice-alt[data-index="0"]','Cat picture');change(s,'.choice-alt[data-index="1"]','Sunny picture');
 check([...doc.querySelectorAll('.choice-text')].every(el=>!el.required&&el.value===''),'Uploaded answer pictures do not require words');
 change(s,'#blank-answer-0','1');change(s,'#blank-answer-1','0');doc.querySelector('#blank-hint-0').value='Uri ng panahon';doc.querySelector('#blank-hint-1').value='Anong hayop?';
 check(doc.querySelector('#blank-answer-0').nextElementSibling?.tagName==='IMG','Teacher can preview the correct picture beside its answer selector');
 await s.click('[data-action="build-word-bank"]');check(doc.querySelectorAll('.choice-editor img').length===2&&[...doc.querySelectorAll('.choice-text')].every(input=>input.value==='')&&doc.querySelector('#blank-answer-0').value==='1','Building generic picture blanks keeps uploaded pictures, empty labels, and explicit answers');
 change(s,'#blank-answer-1','');await submit(s);check(doc.querySelector('#activity-form')&&doc.querySelector('#toast').textContent.includes('correct answer for every blank'),'Missing correct-answer mapping blocks saving with clear feedback');
 change(s,'#blank-answer-1','0');doc.querySelector('#blank-hint-0').value='Uri ng panahon';doc.querySelector('#blank-hint-1').value='Anong hayop?';await submit(s);await until(()=>!doc.querySelector('#activity-form'));
 const activity=api.slide().activity,id=api.current().id,index=api.state.slide;
 check(activity.choices.every(c=>c.text===''&&c.image),'Picture-only answer bank saves without adding hidden visible words');
 check(activity.explicitAnswers&&activity.answer.join(',')==='1,0','Each correct picture is saved by its selected choice, independent of bracket text');
 check(activity.blankHints.join('|')==='Uri ng panahon|Anong hayop?','Custom placeholders are saved per blank');
 await s.click('[data-action="preview"]');
 check(doc.querySelectorAll('.image-blank').length===2&&!doc.querySelector('.sentence-blank select'),'Picture-only activities use selectable picture blanks');
 check([...doc.querySelectorAll('.cloze-word')].every(button=>button.textContent.trim()===''&&button.querySelector('img')),'Student answer bank displays only pictures');
 check(doc.querySelector('[data-blank="0"] .blank-placeholder').textContent==='Uri ng panahon'&&doc.querySelector('[data-blank="1"] .blank-placeholder').textContent==='Anong hayop?','Every empty blank displays its own teacher clue');
 check(!doc.querySelector('.blank-answer-setting')&&!doc.querySelector('.blank-result'),'Correct-answer settings and marks are initially hidden from students');
 await s.click('[data-action="cloze-pick"][data-index="0"]');
 check(api.state.blankChecks[0]===false&&doc.querySelector('.blank-result.incorrect').textContent.includes('Subukan muli'),'Wrong picture gives immediate visible retry feedback');
 check(api.state.activeBlank===0,'Wrong answer keeps the same blank active for another try');
 await s.click('[data-action="cloze-pick"][data-index="1"]');
 check(api.state.blankChecks[0]===true&&doc.querySelector('.blank-result.correct').textContent.includes('Tama!'),'Correct picture immediately displays a green check and Tama');
 check(doc.querySelector('[data-blank="0"] img').alt==='Sunny picture'&&api.state.activeBlank===1,'Selected picture appears inside the blank and advances to the next blank');
 await s.click('[data-action="cloze-pick"][data-index="0"]');check(api.state.feedback.correct&&doc.querySelectorAll('.blank-result.correct').length===2,'Completing all blanks automatically shows success feedback');
 await s.click('[data-action="reset-answer"]');check(!doc.querySelector('.blank-result')&&doc.querySelectorAll('.blank-placeholder').length===2,'Start again restores the clues and clears correctness marks');
 await s.click('[data-action="check-blanks"]');check(api.state.feedback.message.includes('0/2')&&!api.state.feedback.correct,'Checking incomplete answers reports progress without revealing the key');
 await s.click('[data-action="try-again"]');await s.click('[data-action="reveal-answer"]');check(api.state.fillAnswers.join(',')==='1,0'&&doc.querySelectorAll('.image-blank img').length===2,'Teacher reveal displays the correct pictures inside all blanks');
 await s.click('[data-action="exit-present"]');await s.click('[data-action="edit-activity"]');change(s,'#blank-answer-0','0');doc.querySelector('#blank-hint-0').value='Panahon sa umaga';await submit(s);await until(()=>!doc.querySelector('#activity-form'));check(api.slide().activity.answer.join(',')==='0,0','Teacher can explicitly reuse the same correct picture for multiple blanks');
 await api.saveNow();await api.exportLesson(id);const archive=s.downloads.at(-1);fresh=await session();await fresh.api.importFile(archive);const imported=fresh.api.current().slides.find(page=>page.activity?.type==='blanks').activity;
 check(imported.choices.every(c=>!c.text&&c.image)&&imported.answer.join(',')==='0,0','Export/import preserves picture-only choices and explicit answer keys');
 check(imported.blankHints[0]==='Panahon sa umaga'&&imported.blankHints[1]==='Anong hayop?','Export/import preserves the student placeholders');
 reloaded=await session(fresh.factory);check(reloaded.api.lessons.find(l=>!l.sample).slides.find(page=>page.activity)?.activity.blankHints[0]==='Panahon sa umaga','Placeholders and correct answers survive a fresh app session');
 // All-word activities retain native dropdowns and now also show instant feedback.
 const word=api.sanitizeActivity(api.blankExample('en'));check(word.blankHints[0]==='Day of the week'&&word.blankHints[3]==='Weather','Legacy word-based examples get compatible placeholder defaults');
 api.current().slides[index].activity=word;api.state.slide=index;api.state.view='present';api.resetActivity();api.render();check(doc.querySelector('select.sentence-blank option[value=""]').textContent==='Day of the week','Word blanks use their clue as the dropdown placeholder');
 change(s,'select[data-blank="0"]',String(word.answer[0]));check(doc.querySelector('.blank-result.correct').textContent.includes('Correct!'),'Word choices receive immediate English correctness feedback');
 api.state.view='studio';api.render();await s.click('[data-action="add-activity"]');check(!doc.querySelector('#activity-question').required,'Picture quiz question can be left wordless');await picture(s,0,'animal-one');await picture(s,1,'animal-two');
 doc.querySelector('#activity-question').value='';doc.querySelectorAll('.choice-text').forEach(el=>el.value='');doc.querySelector('input[name="correct"][value="1"]').checked=true;await submit(s);await until(()=>!doc.querySelector('#activity-form'));
 check(api.slide().activity.question===''&&api.slide().activity.choices.every(c=>!c.text&&c.image),'Ordinary picture quiz works with no question words or answer words');
 await s.click('[data-action="preview"]');check([...doc.querySelectorAll('.answer-choice')].every(button=>button.textContent.trim()===''&&button.getAttribute('aria-label')),'Picture-only quiz choices have accessible labels without visible answer words');await s.click('[data-action="answer"][data-index="1"]');check(api.state.feedback.correct,'Picture-only quiz still checks its selected correct answer');
 assert.throws(()=>api.sanitizeActivity({type:'quiz',question:'',choices:[{text:''},{text:'second'}],answer:0}),/words or a picture/);checks++;
 assert.throws(()=>api.sanitizeActivity({type:'blanks',question:'',passage:'A [[blank]].',choices:[{text:'one'}],answer:[null],explicitAnswers:true}),/correct answer for every blank/);checks++;
 console.log('  PASS Empty choices and incomplete explicit answer keys are rejected');
 console.log(`\n${checks} picture-only, per-blank answer, clue, and feedback checks passed. Real-browser visual/touch checks remain unverified.`);
 }finally{s?.dom.window.close();fresh?.dom.window.close();reloaded?.dom.window.close()}}
run().catch(error=>{console.error(error);process.exitCode=1});
