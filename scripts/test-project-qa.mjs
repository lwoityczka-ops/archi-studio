import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,webcrypto} from 'node:crypto';
globalThis.crypto??=webcrypto;
import {qaBinding,createQARegistry,buildProjectQA,inspectSheetAssembly,qaMarkdown} from '../js/project-qa.js';
import {createVisualScene} from '../js/visual-scene.js';
import {snapshotPlan} from '../js/sheet-model.js';
import {captureTechnical,technicalBinding} from '../js/technical-drawings.js';
import {buildIFC} from '../js/bim.js';
const p=()=>({projectName:'Synthetic pavilion',ifcLineage:'0123456789abcdef01234567',wallHeight:3,wallThickness:.2,matWalls:'white',matFloor:'oak',walls:[{id:1,x1:0,y1:0,x2:8,y2:0},{id:2,x1:8,y1:0,x2:8,y2:5},{id:3,x1:8,y1:5,x2:0,y2:5},{id:4,x1:0,y1:5,x2:0,y2:0}],doors:[{id:5,wallId:1,t:.25,width:1,height:2.1}],windows:[],rooms:[{id:6,name:'Lobby',x:4,y:2}],elevations:[]});
const cfg={format:'A3',orientation:'landscape',template:'review',planScale:'50',project:'Pavilion',drawing:'A01',revision:'P01'};
const captures=x=>({config:cfg,plan:snapshotPlan(x),planBinding:technicalBinding(x),technical:[captureTechnical(x,{kind:'elevation',direction:'minY'})],views:[],schedule:null});
const check=(r,id)=>r.checks.find(c=>c.id===id);
const rec=(r,id)=>r.receipts.find(c=>c.kind===id);
test('actual export bytes, independent digest, exact file recheck, stale geometry and privacy',async()=>{
 const x=p(),reg=createQARegistry(),f=new Blob([buildIFC(x)]);
 await reg.begin('ifc',()=>qaBinding(x,'ifc'))(f,'pavilion.ifc');
 let r=await buildProjectQA(x,null,reg);
 assert.equal(rec(r,'ifc').state,'current'); assert.equal(rec(r,'ifc').sha256,createHash('sha256').update(Buffer.from(await f.arrayBuffer())).digest('hex'));
 assert.deepEqual(await reg.verifyFile(f),['ifc']);assert.deepEqual(await reg.verifyFile(new Blob(['different'])),[]);
 x.wallHeight=3.2;r=await buildProjectQA(x,null,reg);assert.equal(rec(r,'ifc').state,'stale');
 assert.ok(!JSON.stringify(r).includes('x1'));assert.ok(!JSON.stringify(r).includes(x.ifcLineage));assert.match(qaMarkdown(r),/not.*approval/i);
});
test('bindings respect scope and project identity, scene revision and units',()=>{
 const x=p();x.visualScene=createVisualScene(x);
 const i=qaBinding(x,'ifc'),s=qaBinding(x,'scene'),t=qaBinding(x,'textured');
 x.visualScene.ceiling='#cccccc'; assert.notEqual(qaBinding(x,'scene'),s);assert.equal(qaBinding(x,'ifc'),i);assert.equal(qaBinding(x,'textured'),t);
 x.northConfirmed=true;x.northDeg=25;assert.notEqual(qaBinding(x,'ifc'),i);assert.equal(qaBinding(x,'textured'),t);
 x.ifcLineage='1123456789abcdef01234567';assert.notEqual(qaBinding(x,'textured'),t);
});
test('plan labels change, stale views and mixed unlinked captures, actual scale',()=>{
 const x=p(),s=captures(x);let r=inspectSheetAssembly(x,s);assert.equal(r.state,'current');assert.equal(r.pages,2);assert.equal(r.scale,'1:50 at 100% print');
 x.rooms[0].name='Changed';assert.equal(inspectSheetAssembly(x,s).state,'stale');
 x.rooms[0].name='Lobby';s.views=[{width:10,height:10,title:'Raster',source:'Other source',detail:'NTS',blob:new Blob(['a']),url:'blob:test'}];assert.equal(inspectSheetAssembly(x,s).state,'review');
 s.views=[];s.config={...cfg,format:'A4',planScale:'10'};assert.equal(inspectSheetAssembly(x,s).state,'blocked');
});
test('provisional scale, missing scope and invalid model are visible; no implied approval',async()=>{
 const x=p(),reg=createQARegistry();x.planImage={};let r=await buildProjectQA(x,null,reg);
 assert.equal(check(r,'units').state,'blocked');assert.equal(check(r,'ifc').state,'blocked');assert.equal(check(r,'programme').state,'missing');assert.notEqual(check(r,'brief').state,'current');assert.equal(check(r,'desktop').state,'review');
 x.doors[0].wallId=123;r=await buildProjectQA(x,null,reg);assert.equal(check(r,'shell').state,'blocked');assert.equal(check(r,'scene').state,'missing');
});
test('latest export wins and reset cancels previous lineage work',async()=>{
 const x=p(),reg=createQARegistry(),first=reg.begin('ifc',()=>qaBinding(x,'ifc')),next=reg.begin('ifc',()=>qaBinding(x,'ifc'));
 await next(new Blob(['new']),'new.ifc');await first(new Blob(['old']),'old.ifc');assert.equal(rec(await buildProjectQA(x,null,reg),'ifc').name,'new.ifc');
 const late=reg.begin('ifc',()=>qaBinding(x,'ifc'));reg.reset();await late(new Blob(['late']),'late.ifc');assert.equal(rec(await buildProjectQA(x,null,reg),'ifc').state,'missing');
});
test('separate IFC reconciliation hash never inferred from names or programme',async()=>{
 const x=p(),reg=createQARegistry(),f=new Blob([buildIFC(x)]);await reg.begin('ifc',()=>qaBinding(x,'ifc'))(f,'same.ifc');
 const hash=createHash('sha256').update(Buffer.from(await f.arrayBuffer())).digest('hex');const context={sector:'healthcare',source:{sha256:'a'.repeat(64)},scopeReview:{ready:false},total:1,unreviewed:1,rows:[]};
 await reg.begin('spaces',()=>qaBinding(x,'spaces',context),{sourceSHA256:context.source.sha256,sector:'healthcare',total:1,unreviewed:1,ready:false})(new Blob(['review']),'same.ifc');
 let r=await buildProjectQA(x,null,reg);assert.equal(check(r,'space-source').state,'review');
 context.source.sha256=hash;await reg.begin('spaces',()=>qaBinding(x,'spaces',context),{sourceSHA256:hash,sector:'healthcare',total:1,unreviewed:1,ready:false})(new Blob(['review2']),'review.json');
 r=await buildProjectQA(x,null,reg);assert.equal(check(r,'space-source').state,'current');assert.equal(check(r,'space-review').state,'review');
});
test('actual room data coverage and source change, no raw notes leaked',async()=>{
 const {blankProgramme,addRoom,updateRoom}=await import('../js/room-programme.js');
 const {normalizeBrief}=await import('../js/precedent-intelligence.js');
 const {blankRoomData,createSheet}=await import('../js/room-data-sheets.js');
 const x=p(),sector='healthcare';x.clientBrief=normalizeBrief();
 x.roomProgramme=addRoom(blankProgramme(),sector,{name:'Private fictional room label',zone:'Test',count:2,countBasis:'PRIVATE COUNTS NOTE',mode:'dimensions',width:3,length:3,areaBasis:'Synthetic estimate'},x.clientBrief);
 const id=x.roomProgramme.workspaces[sector].rooms[0].id;
 x.roomProgramme=updateRoom(x.roomProgramme,sector,id,{count:2,countBasis:"PRIVATE COUNTS NOTE",mode:"dimensions",width:3,length:3,areaBasis:"Synthetic estimate"});
 x.roomDataSheets=createSheet(blankRoomData(),x.roomProgramme,x.clientBrief,sector,id);
 const before=JSON.stringify(x),reg=createQARegistry();let r=await buildProjectQA(x,null,reg);
 assert.equal(check(r,'programme').state,'current');assert.equal(check(r,'room-data').state,'review');assert.equal(check(r,'room-data').metrics.sheets,1);assert.ok(check(r,'room-data').metrics.open>0);assert.equal(JSON.stringify(x),before);assert.ok(!JSON.stringify(r).includes('PRIVATE COUNTS NOTE'));assert.ok(!JSON.stringify(r).includes('Private fictional room label'));
 x.roomProgramme=updateRoom(x.roomProgramme,sector,id,{count:3});r=await buildProjectQA(x,null,reg);assert.equal(check(r,'room-data').state,'stale');
});
test('sheet source predated project load, export receipt not promoted; oversize byte input refuses',async()=>{
 const x=p(),s=captures(x),reg=createQARegistry();await reg.begin('sheets',()=>qaBinding(x,'sheets',s))(new Blob(['example']),'example.pdf');
 assert.equal(rec(await buildProjectQA(x,s,reg),'sheets').state,'current');
 s.foreign=true;assert.equal(inspectSheetAssembly(x,s).state,'stale');assert.equal(rec(await buildProjectQA(x,s,reg),'sheets').state,'stale');
 await assert.rejects(reg.verifyFile(new Blob([])),/nonempty/);
});
