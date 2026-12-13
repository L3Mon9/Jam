export const offlineSupport={supported:'serviceWorker' in navigator,ready:false,error:''};
export async function prepareOffline(){
 if(!offlineSupport.supported){offlineSupport.error='Offline launch is not supported in this browser. Lessons still save on this device.';return offlineSupport}
 try{await navigator.serviceWorker.register('./sw.js',{scope:'./'});await navigator.serviceWorker.ready;offlineSupport.ready=true}
 catch{offlineSupport.error='Open JAM over HTTPS or localhost while online to prepare offline access.'}
 const el=document.querySelector('#offline-ready');if(el)el.textContent=offlineSupport.ready?'Ready to reopen without internet':offlineSupport.error;
 return offlineSupport;
}
export function formatBytes(n){if(!Number.isFinite(n))return 'Not available';if(n<1024*1024)return `${Math.round(n/1024)} KB`;if(n<1024*1024*1024)return `${(n/(1024*1024)).toFixed(1)} MB`;return `${(n/(1024*1024*1024)).toFixed(1)} GB`}
export async function deviceStorageInfo(){try{const info=await navigator.storage?.estimate();return info?`${formatBytes(info.usage)} used · ${formatBytes(info.quota)} browser quota`:'Your browser manages the available storage.'}catch{return 'Your browser manages the available storage.'}}
