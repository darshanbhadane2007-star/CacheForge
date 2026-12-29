import fs from 'node:fs/promises';
import { FileBlob, PresentationFile } from '@oai/artifact-tool';
const files=[
 ['CacheForge/.presentation-build/source-original.pptx','source'],
 ['CacheForge/CacheForge_Presentation.pptx','final'],
];
const snapshots=[];
for(const [file,name] of files){
 const p=await PresentationFile.importPptx(await FileBlob.load(file));
 if(p.slides.items.length!==8) throw new Error(`${name} has ${p.slides.items.length} slides`);
 const q=await p.inspect({select:'$.slides[*]',include:['index','elements.kind','elements.name','elements.text','notes.text']});
 snapshots.push(q.records.map(s=>({index:s.index,elements:(s.elements??[]).filter(e=>typeof e.text==='string').map(e=>[e.kind,e.name??'',e.text]).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b))),notes:s.notes?.text??''})));
 if(name==='final') for(let i=0;i<p.slides.items.length;i++){
  const b=await p.slides.getItem(i).export({format:'png',scale:0.75});
  await fs.writeFile(`CacheForge/.presentation-build/final-${String(i+1).padStart(2,'0')}.png`,new Uint8Array(await b.arrayBuffer()));
 }
}
if(JSON.stringify(snapshots[0])!==JSON.stringify(snapshots[1])) throw new Error('Final text differs from source deck');
console.log('Final copy verified: 8 slides; all original slide text and speaker notes unchanged.');
