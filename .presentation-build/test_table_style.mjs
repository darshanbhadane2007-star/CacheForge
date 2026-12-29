import {FileBlob,PresentationFile} from '@oai/artifact-tool';
const p=await PresentationFile.importPptx(await FileBlob.load('CacheForge/.presentation-build/candidate.pptx'));
const t=p.slides.getItem(1).tables.items[0];
const h=t.cells.block({row:0,column:0,rowCount:1,columnCount:4});
h.textStyle.color='#0E2F5F'; h.textStyle.typeface='Lato'; h.textStyle.fontSize=18.67;
const cell=t.getCell(0,0); cell.text.color='#0E2F5F'; cell.text.typeface='Lato';
await (await PresentationFile.exportPptx(p)).save('CacheForge/.presentation-build/table-test.pptx');
