// Deliberately allowlist frontend assets. The laptop database, private pairing
// key, backend, tests, and browser exports never enter the hosted build.
const fs=require('node:fs'),path=require('node:path');
const files=['index.html','app.js','data.js','decorations.js','laptop-storage.js','offline.js','media-store.js','sw.js','styles.css','rainbow.css','offline.css','manifest.webmanifest','jam-icon.svg'];
const output=path.join(__dirname,'dist');fs.mkdirSync(output,{recursive:true});
for(const name of fs.readdirSync(output))if(!files.includes(name))throw new Error(`Unexpected file in dist: ${name}. Review it before deployment.`);
for(const name of files)fs.copyFileSync(path.join(__dirname,name),path.join(output,name));
console.log(`Built ${files.length} frontend assets in dist/. No laptop files or credentials included.`);
