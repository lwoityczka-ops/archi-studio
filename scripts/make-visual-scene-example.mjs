import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createVisualScene,validateVisualScene} from '../js/visual-scene.js';
import {withExporterCanvas} from './textured-glb-fixture.mjs';
// Original, fictional single-storey architectural pavilion, not a copied building.
const p={projectName:'ArchiStudio Garden Pavilion — fictional',wallHeight:3.15,wallThickness:.22,matWalls:'white',matFloor:'oak',
 walls:[{id:1,x1:0,y1:0,x2:10,y2:0},{id:2,x1:10,y1:0,x2:10,y2:7.4},{id:3,x1:10,y1:7.4,x2:0,y2:7.4},{id:4,x1:0,y1:7.4,x2:0,y2:0}],
 doors:[{id:5,wallId:1,t:.13,width:1.2,height:2.4}],windows:[{id:6,wallId:1,t:.55,width:5.0,sill:.35,height:2.4},{id:7,wallId:2,t:.48,width:4.8,sill:.4,height:2.3},{id:8,wallId:4,t:.3,width:2.1,sill:.8,height:1.65}],rooms:[],elevations:[]};
const o=(asset,x,y,rotation=0,scale=1,z=0)=>({asset,x,y,z,rotation,scale});
const s=validateVisualScene(p,{...createVisualScene(p),wallFinishes:[{wallId:3,finish:'wood'},{wallId:4,finish:'plaster'}],
 ceiling:'#f4f0e7',frames:'#2c3333',glazing:'quiet-clear',objects:[
 o('rug',4.1,3.55,0,1.22),o('sofa',3.5,4.84,0,1.1),o('coffee',3.7,3.24,0,1.12),o('chair',6.22,3.42,-90,1.03),
 o('console',2.5,6.65),o('plant',.85,5.9,18,1.2),o('plant',9.03,.98,45,1.0),
 o('dining',7.55,5.58,90),o('diningChair',6.92,4.99,90),o('diningChair',6.92,6.16,90),o('diningChair',8.18,4.99,-90),o('diningChair',8.18,6.16,-90),
 o('pendant',7.55,5.58,0,1.25,2.5),o('planter',-.8,1.9,90),o('planter',8.82,-1.24),o('bench',5.9,-1.25),o('tree',13.8,2.6,20,1.2),o('tree',-3.4,4.7,28,1.12),o('plant',-.8,6.7,0,1.35)
 ],shots:[
 {name:'Garden pavilion exterior',eye:[16.8,-12.3,5.05],target:[5.1,3.2,1.35],lens:38,mood:'day',fill:'none'},
 {name:'Warm contemporary lounge',eye:[1.03,6.2,1.64],target:[6.2,2.0,1.35],lens:23,mood:'golden',fill:'soft'}
 ]});
const dir=resolve(process.argv[2]||'/tmp/archistudio-visual-scene');await mkdir(dir,{recursive:true});
await withExporterCanvas(async()=>{
 const {exportVisualSceneGLB}=await import('../js/visual-scene-export.js');const {exportTexturedShellGLB}=await import('../js/textured-glb.js');
 await writeFile(resolve(dir,'ArchiStudio-Garden-Pavilion-Scene.glb'),Buffer.from(await exportVisualSceneGLB(p,s)));
 await writeFile(resolve(dir,'baseline-shell.glb'),Buffer.from(await exportTexturedShellGLB(p)));
 await writeFile(resolve(dir,'synthetic-pavilion.astudio.json'),JSON.stringify({...p,visualScene:s},null,2));
});
