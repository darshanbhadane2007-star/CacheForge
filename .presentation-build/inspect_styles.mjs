import fs from 'node:fs/promises';
import { FileBlob, PresentationFile } from '@oai/artifact-tool';
const p=await PresentationFile.importPptx(await FileBlob.load('/home/ds/Projects/VIT/SEM3/DS/CP/CacheForge/CacheForge_Presentation.pptx'));
for(let i=0;i<p.slides.items.length;i++){
 const s=p.slides.getItem(i);
 const blob=await s.export({format:'layout',detail:'full'});
 await fs.writeFile(`CacheForge/.presentation-build/source-layout-${i+1}.json`,await blob.text());
 console.log('SLIDE',i+1,'background',JSON.stringify(s.background?.fill));
 for(const sh of s.shapes.items){
  console.log(JSON.stringify({name:sh.name,text:sh.text?.toString?.()??'',pos:sh.position,fill:sh.fill,line:sh.line,style:sh.text?.style,color:sh.text?.color,fontSize:sh.text?.fontSize,typeface:sh.text?.typeface}));
 }
}
