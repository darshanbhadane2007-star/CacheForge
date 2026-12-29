import path from 'node:path';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import { finalizePresentation } from '/home/ds/.codex/plugins/cache/openai-primary-runtime/presentations/26.1208.11412/skills/presentations/container_tools/artifact_tool_utils.mjs';

process.env.RUNTIME_NODE_MODULES ??= '/home/ds/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules';

const workspaceDir='/home/ds/Projects/VIT/SEM3/DS/CP';
const buildDir=path.join(workspaceDir,'CacheForge/.presentation-build');
const templatePath='/home/ds/Downloads/PPT-TEMPLATE1.pptx';
const skillDir='/home/ds/.codex/plugins/cache/openai-primary-runtime/presentations/26.1208.11412/skills/presentations';
const fontHash=crypto.createHash('sha256').update(await fs.readFile(templatePath)).digest('hex');
const result=await finalizePresentation({
  workspaceDir,
  candidatePath:path.join(buildDir,'candidate.pptx'),
  finalPath:path.join(workspaceDir,'CacheForge/.presentation-output/CacheForge_Presentation_Template_Formatted.pptx'),
  sourcePresentationPath:path.join(workspaceDir,'CacheForge/CacheForge_Presentation.pptx'),
  sourceTemplatePath:templatePath,
  requestedSlideCount:8,
  pythonExecutable:'/home/ds/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/bin/python3',
  integrityValidatorPath:path.join(skillDir,'container_tools/inspect_presentation_package_integrity.py'),
  layoutValidatorPath:path.join(skillDir,'container_tools/inspect_presentation_layout_geometry.py'),
  layoutArgs:['--cover-role','preserve','--expected-slide-size-emu','12191695,6858000'],
  fontPolicy:{basis:'reference',families:['Lato'],referencePath:templatePath,referenceSha256:fontHash},
  verifyArtifactToolImport:true,
  receiptPath:path.join(buildDir,'CacheForge_Presentation.validation.json'),
});
console.log(JSON.stringify(result,null,2));
