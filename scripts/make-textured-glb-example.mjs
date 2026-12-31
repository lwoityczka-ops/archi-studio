import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fixture,withExporterCanvas} from './textured-glb-fixture.mjs';
const out=resolve(process.argv[2]||'/tmp/archistudio-textured-glb');
await mkdir(out,{recursive:true});
const p=fixture();
await withExporterCanvas(async()=>{
 const {exportTexturedShellGLB}=await import('../js/textured-glb.js');
 const glb=await exportTexturedShellGLB(p);
 await writeFile(resolve(out,'ArchiStudio-Example-Textured-Shell.glb'),Buffer.from(glb));
 await writeFile(resolve(out,'synthetic-project.astudio.json'),JSON.stringify(p,null,2));
});
