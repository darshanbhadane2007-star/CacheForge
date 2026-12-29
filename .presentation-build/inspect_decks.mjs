import fs from 'node:fs/promises';
import { FileBlob, PresentationFile } from '@oai/artifact-tool';

const inputs = [
  ['/home/ds/Downloads/PPT-TEMPLATE1.pptx', 'template'],
  ['/home/ds/Projects/VIT/SEM3/DS/CP/CacheForge/CacheForge_Presentation.pptx', 'source'],
];
for (const [path, name] of inputs) {
  console.log(`IMPORT ${name} ${path}`);
  const pres = await PresentationFile.importPptx(await FileBlob.load(path));
  const info = await pres.inspect({
    select: '$.slides[*]',
    include: ['id','index','layout','title','elements.id','elements.kind','elements.name','elements.text','elements.position','elements.style','notes.text'],
  });
  await fs.writeFile(`CacheForge/.presentation-build/${name}.json`, JSON.stringify(info.records, null, 2));
  console.log(`${name}: slides=${pres.slides.items.length}`);
  for (const rec of info.records) {
    console.log(JSON.stringify({index:rec.index,layout:rec.layout,title:rec.title,elements:(rec.elements||[]).map(e=>({id:e.id,kind:e.kind,name:e.name,text:e.text,position:e.position,style:e.style}))}));
    const slide = pres.slides.getItem(rec.index);
    const png = await slide.export({format:'png',scale:0.75});
    await fs.writeFile(`CacheForge/.presentation-build/${name}-${String(rec.index+1).padStart(2,'0')}.png`, new Uint8Array(await png.arrayBuffer()));
  }
}
