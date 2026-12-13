export const VIDEO_LIMIT=800*1024*1024;
export const AUDIO_LIMIT=60*1024*1024;
export const MEDIA_PREFIX='jam-media:';
export function mediaLimit(type){return type.startsWith('video/')?VIDEO_LIMIT:type.startsWith('audio/')?AUDIO_LIMIT:12*1024*1024}
export function validateMediaSize(file){if(file.size>mediaLimit(file.type))throw new Error(`This ${file.type.split('/')[0]} is too large. Maximum: ${Math.round(mediaLimit(file.type)/1024/1024)} MB per file.`)}
export function mediaReferences(lesson){return [...new Set([...(lesson.slides||[]).flatMap(s=>[...(s.elements||[]).map(e=>e.src),s.backgroundImage]),...(lesson.sounds||[]).map(s=>s.src),lesson.defaultAppearance?.backgroundImage].filter(src=>typeof src==='string'&&src.startsWith(MEDIA_PREFIX)))]}
export async function ensureMediaSpace(bytes){try{const estimate=await navigator.storage?.estimate();if(estimate&&Number.isFinite(estimate.quota)&&Number.isFinite(estimate.usage)&&estimate.quota-estimate.usage<bytes+16*1024*1024)throw new Error('Not enough available browser storage for this media. Export backups and free device space, then try again.')}catch(error){if(error.message.startsWith('Not enough'))throw error}}
export class MediaStore {
 constructor(){this.db=null;this.records=new Map();this.urls=new Map()}
 bind(db){this.db=db}
 async put(blob,name='Media'){validateMediaSize(blob);const record={id:crypto.randomUUID(),blob:blob.slice(0,blob.size,blob.type),name,type:blob.type,size:blob.size};await new Promise((resolve,reject)=>{const tx=this.db.transaction('media','readwrite');tx.objectStore('media').put(record);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||new Error('Could not store this media.'))});const ref=MEDIA_PREFIX+record.id;this.records.set(ref,record);return ref}
 async load(lessons){const refs=[...new Set(lessons.flatMap(mediaReferences))];for(const ref of refs){if(this.records.has(ref))continue;const record=await new Promise((resolve,reject)=>{const r=this.db.transaction('media').objectStore('media').get(ref.slice(MEDIA_PREFIX.length));r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});if(record)this.records.set(ref,record)}}
 has(ref){return this.records.has(ref)}
 get(ref){const value=this.records.get(ref);if(!value)throw new Error('A video or audio file is missing on this device. Import the complete JAM backup or replace the media.');return value}
 url(src){if(typeof src!=='string'||!src.startsWith(MEDIA_PREFIX))return src;if(!this.records.has(src))return '';if(!this.urls.has(src))this.urls.set(src,URL.createObjectURL(this.records.get(src).blob));return this.urls.get(src)}
 dispose(){for(const url of this.urls.values())URL.revokeObjectURL(url);this.urls.clear()}
}

// JAM v2 is a small JSON manifest followed by raw media parts. Blob slices and
// composition avoid creating base64 strings or reading an entire video to JS.
const MAGIC=new Uint8Array([74,65,77,50,13,10]);
const MANIFEST_LIMIT=200*1024*1024;
export async function createLessonArchive(lesson,store){
 const refs=mediaReferences(lesson),assets=refs.map(ref=>{const r=store.get(ref);return {ref,name:r.name,type:r.type,size:r.size}});
 if(!assets.length)return new Blob([JSON.stringify({format:'JAM',version:1,exported:new Date().toISOString(),lesson})],{type:'application/json'});
 const manifest=new TextEncoder().encode(JSON.stringify({format:'JAM',version:2,exported:new Date().toISOString(),lesson,assets}));if(manifest.length>MANIFEST_LIMIT)throw new Error('Lesson text and pictures are too large to export. Split this lesson into smaller decks.');
 const header=new Uint8Array(10);header.set(MAGIC);new DataView(header.buffer).setUint32(6,manifest.length,true);
 return new Blob([header,manifest,...refs.map(ref=>store.get(ref).blob)],{type:'application/octet-stream'});
}
export async function readLessonArchive(file){
 const header=new Uint8Array(await file.slice(0,10).arrayBuffer());const binary=header.length===10&&MAGIC.every((v,i)=>header[i]===v);
 if(!binary){if(file.size>MANIFEST_LIMIT)throw new Error('Large JAM imports must use the new binary backup format. Re-export the lesson using the updated JAM app.');return {data:JSON.parse(await file.text()),assets:[]}}
 const length=new DataView(header.buffer).getUint32(6,true);if(length<2||length>MANIFEST_LIMIT||10+length>file.size)throw new Error('This JAM backup has an invalid manifest.');
 const data=JSON.parse(await file.slice(10,10+length).text());if(data.format!=='JAM'||data.version!==2||!Array.isArray(data.assets)||data.assets.length>15000)throw new Error('Invalid JAM media backup.');
 let offset=10+length;const assets=[],refs=new Set();
 for(const a of data.assets){if(typeof a.ref!=='string'||!/^jam-media:[a-zA-Z0-9_-]{1,100}$/.test(a.ref)||refs.has(a.ref)||typeof a.type!=='string'||! /^(video|audio|image)\/[a-zA-Z0-9.+-]+$/.test(a.type)||!Number.isSafeInteger(a.size)||a.size<0||a.size>mediaLimit(a.type)||offset+a.size>file.size)throw new Error('This JAM backup has invalid or oversized media.');refs.add(a.ref);assets.push({...a,name:String(a.name||'Imported media').slice(0,300),blob:file.slice(offset,offset+a.size,a.type)});offset+=a.size}
 if(offset!==file.size||mediaReferences(data.lesson||{}).some(ref=>!refs.has(ref)))throw new Error('This JAM backup is incomplete or contains unexpected media.');
 return {data,assets};
}
