import {FileBlob,PresentationFile} from '@oai/artifact-tool';
const p=await PresentationFile.importPptx(await FileBlob.load('CacheForge/.presentation-build/table-test.pptx'));
const s=p.slides.getItem(1); const t=s.tables.items[0]; console.log('table',t.rows.length,t.columns.length);
const l=await s.export({format:'layout',detail:'full'}); const j=JSON.parse(await l.text());
const e=j.elements.find(x=>x.kind==='table'); console.log(e.cells.slice(0,8).map(c=>({row:c.row,col:c.column,text:c.text,fill:c.fillColor,style:c.style})))
