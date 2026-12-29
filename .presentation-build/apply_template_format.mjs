import fs from 'node:fs/promises';
import path from 'node:path';
import { FileBlob, PresentationFile } from '@oai/artifact-tool';

const workspaceDir = '/home/ds/Projects/VIT/SEM3/DS/CP';
const sourcePath = path.join(workspaceDir, 'CacheForge/CacheForge_Presentation.pptx');
const templatePath = '/home/ds/Downloads/PPT-TEMPLATE1.pptx';
const buildDir = path.join(workspaceDir, 'CacheForge/.presentation-build');
const outputDir = path.join(workspaceDir, 'CacheForge/.presentation-build');
const draftPath = path.join(buildDir, 'candidate.pptx');
const logoPath = path.join(buildDir, 'vit-logo.png');

const presentation = await PresentationFile.importPptx(await FileBlob.load(sourcePath));
const originalCount = presentation.slides.items.length;
if (originalCount !== 8) throw new Error(`Expected 8 source slides, got ${originalCount}`);
const before = await presentation.inspect({
  select: '$.slides[*]',
  include: ['id','index','layout','title','elements.id','elements.kind','elements.name','elements.text','elements.style','elements.cells','notes.text'],
});
const textSnapshot = records => records.map(slide => ({
  index: slide.index,
  elements: (slide.elements ?? []).filter(el => typeof el.text === 'string').map(el => [el.kind, el.name ?? '', el.text]).sort((a,b) => JSON.stringify(a).localeCompare(JSON.stringify(b))),
  notes: slide.notes?.text ?? '',
}));
const expectedText = textSnapshot(before.records);
const palette = {
  '#FFFFFF':'#051D40',
  '#CBD5E1':'#475569',
  '#60A5FA':'#0E2F5F',
  '#34D399':'#0E2F5F',
  '#1D4ED8':'#0E2F5F',
  '#111827':'#0E2F5F',
  '#475569':'#475569',
  '#6B7280':'#64748B',
  '#059669':'#4BACC6',
  '#C2410C':'#64748B',
};
const getColor = old => palette[String(old ?? '').toUpperCase()] ?? '#0E2F5F';
const cellFontSize = 18.67;

for (let index = 0; index < presentation.slides.items.length; index++) {
  const slide = presentation.slides.getItem(index);
  const slideRecord = before.records.find(record => record.index === index);
  slide.background.fill = '#FFFFFF';
  for (const shape of slide.shapes.items) {
    if (index > 0 && shape.position.left >= 60 && shape.position.left < 1230) {
      shape.position = { ...shape.position, left: shape.position.left + 40 };
    }
    const match = (slideRecord.elements ?? []).find(element => element.name === shape.name && typeof element.text === 'string');
    if (match) {
      const old = match.style ?? {};
      const isMainTitle = (index === 0 && shape.name === 'TextBox 4') || (index === 7 && shape.name === 'TextBox 3') || (index > 0 && index < 7 && shape.name === 'TextBox 2');
      shape.text.style = {
        ...(old.fontSize !== undefined ? { fontSize: old.fontSize } : {}),
        typeface: 'Lato',
        color: getColor(old.color),
        bold: old.bold ?? false,
        italic: old.italic ?? false,
        ...(old.alignment ? { alignment: old.alignment } : {}),
        ...(old.verticalAlignment ? { verticalAlignment: old.verticalAlignment } : {}),
        ...(old.wrap ? { wrap: old.wrap } : {}),
        ...(old.autoFit ? { autoFit: old.autoFit } : {}),
        ...(old.insets ? { insets: old.insets } : {}),
      };
      if (isMainTitle) shape.text.color = '#0E2F5F';
    }
    if (shape.name === 'Rectangle 1' && (index === 0 || index === 7)) {
      shape.fill = '#4BACC6';
    }
    if (index > 0 && index < 7 && shape.name === 'Rectangle 3') {
      shape.position = { left: 122, top: 145, width: 64, height: 3 };
      shape.fill = '#4BACC6';
      shape.line = { style: 'solid', fill: 'none', width: 0 };
    }
    if ((index === 2 && shape.name === 'Rectangle 7') || (index === 3 && ['Rectangle 7','Rectangle 10','Rectangle 13'].includes(shape.name)) || (index === 4 && ['Rectangle 7','Rectangle 10','Rectangle 13'].includes(shape.name)) || (index === 7 && ['Rectangle 4','Rectangle 7','Rectangle 10'].includes(shape.name))) {
      shape.fill = '#4BACC6';
      shape.line = { style: 'solid', fill: 'none', width: 0 };
    }
  }
  if (index > 0) {
    for (const image of slide.images.items) {
      const frame = image.frame;
      if (frame && frame.left >= 60 && frame.left < 1230) image.frame = { ...frame, left: frame.left + 40 };
    }
    for (const table of slide.tables.items) {
      const frame = table.frame;
      if (frame && frame.left >= 60 && frame.left < 1230) table.frame = { ...frame, left: frame.left + 40 };
    }
  }

  if (slide.tables.items.length) {
    const tableRecord = (slideRecord.elements ?? []).find(element => element.kind === 'table');
    for (const table of slide.tables.items) {
      const rows = tableRecord?.rows ?? table.rows.length;
      const cols = tableRecord?.cols ?? 4;
      for (let row = 0; row < rows; row++) {
        const rowRange = table.cells.block({ row, column: 0, rowCount: 1, columnCount: cols });
        rowRange.assign({
          fill: row === 0 ? '#4BACC6' : (row === rows - 1 ? '#EAF5F7' : '#FFFFFF'),
        });
        for (let col = 0; col < cols; col++) {
          const cell = table.getCell(row, col);
          const originalCell = (tableRecord?.cells ?? []).find(c => c.row === row + 1 && c.column === col + 1);
          cell.text.color = row === 0 ? '#0E2F5F' : getColor(originalCell?.style?.color);
          cell.text.typeface = 'Lato';
          cell.text.fontSize = originalCell?.style?.fontSize ?? cellFontSize;
          if (typeof originalCell?.text === 'string' && originalCell.text.length > 0) {
            cell.text.getRange(0, originalCell.text.length).bold = row === 0 ? true : (originalCell.style?.bold ?? false);
          }
        }
      }
      table.borders.assign({ style: 'solid', fill: '#8496A2', width: 0.8 });
    }
  }

  const leftBand = slide.shapes.add({
    geometry: 'rect', name: 'Template cyan side band',
    position: { left: 0, top: 0, width: index === 0 ? 51 : 72, height: 720 },
    fill: '#4BACC6', line: { style: 'solid', fill: 'none', width: 0 },
  });
  leftBand.sendToBack();
  const footerRule = slide.shapes.add({
    geometry: 'rect', name: 'Template cyan footer rule',
    position: { left: index === 0 ? 82 : 122, top: 649, width: index === 0 ? 1053 : 1053, height: 2 },
    fill: '#4BACC6', line: { style: 'solid', fill: 'none', width: 0 },
  });
  footerRule.sendToBack();
  const rightRule = slide.shapes.add({
    geometry: 'rect', name: 'Template cyan right rule',
    position: { left: 1256, top: 211, width: 2, height: 370 },
    fill: '#4BACC6', line: { style: 'solid', fill: 'none', width: 0 },
  });
  rightRule.sendToBack();
  const corner = slide.shapes.add({
    geometry: 'rect', name: 'Template cyan corner square',
    position: { left: 1174, top: 612, width: 64, height: 46 },
    fill: '#4BACC6', line: { style: 'solid', fill: 'none', width: 0 },
  });
  corner.sendToBack();
  const logoBytes = new Uint8Array(await fs.readFile(logoPath));
  slide.images.add({
    blob: logoBytes,
    contentType: 'image/png',
    alt: 'Vishwakarma Institute of Technology logo from the supplied template',
    fit: 'contain',
    position: { left: 1070, top: 12, width: 150, height: 120 },
  });
  if (index === 5) {
    const screenshot = slide.images.items.find(image => image.name === 'Picture 7');
    if (screenshot) screenshot.frame = { left: 121.6, top: 168, width: 768, height: 480 };
    const screenshotFrame = slide.shapes.items.find(shape => shape.name === 'Rectangle 6');
    if (screenshotFrame) screenshotFrame.position = { left: 119.68, top: 166.08, width: 772, height: 483.84 };
  }
}

const after = await presentation.inspect({
  select: '$.slides[*]',
  include: ['id','index','layout','title','elements.id','elements.kind','elements.name','elements.text','elements.style','elements.cells','notes.text'],
});
const actualText = textSnapshot(after.records);
if (JSON.stringify(expectedText) !== JSON.stringify(actualText)) {
  await fs.writeFile(path.join(buildDir, 'text-before.json'), JSON.stringify(expectedText, null, 2));
  await fs.writeFile(path.join(buildDir, 'text-after.json'), JSON.stringify(actualText, null, 2));
  throw new Error('Text content changed during formatting. Compare text-before.json and text-after.json.');
}
if (presentation.slides.items.length !== originalCount) throw new Error('Slide count changed.');
await (await PresentationFile.exportPptx(presentation)).save(draftPath);
console.log(JSON.stringify({draftPath,slides:presentation.slides.items.length,textUnchanged:true},null,2));
