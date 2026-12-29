import fs from 'node:fs/promises';
import { FileBlob, PresentationFile } from '@oai/artifact-tool';
const p=await PresentationFile.importPptx(await FileBlob.load('CacheForge/.presentation-build/candidate.pptx'));
const out='CacheForge/.presentation-build/candidate';
for(let i=0;i<p.slides.items.length;i++){
 const b=await p.slides.getItem(i).export({format:'png',scale:0.75});
 await fs.writeFile(`${out}-${String(i+1).padStart(2,'0')}.png`,new Uint8Array(await b.arrayBuffer()));
}
console.log('slides',p.slides.items.length);
