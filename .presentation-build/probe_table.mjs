import {FileBlob,PresentationFile} from '@oai/artifact-tool';
const p=await PresentationFile.importPptx(await FileBlob.load('CacheForge/CacheForge_Presentation.pptx'));
const t=p.slides.getItem(1).tables.items[0];
console.log('position',t.position,'frame',t.frame,'left',t.left,'top',t.top,'width',t.width,'height',t.height);
console.log(Object.getOwnPropertyNames(Object.getPrototypeOf(t)).filter(x=>/position|frame|left|top|width|height/.test(x)));
for(const s of [p.slides.getItem(5).images.items[0]]) console.log('image frame',s.frame);
