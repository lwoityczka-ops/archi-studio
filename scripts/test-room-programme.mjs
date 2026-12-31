import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SECTORS} from '../js/precedent-catalog.js';
import {briefRows,normalizeBrief,updateDecision} from '../js/precedent-intelligence.js';
import {ROOM_TEMPLATES,PAIR_TEMPLATES,blankProgramme,normalizeProgramme,addRoom,updateRoom,removeRoom,addRelation,removeRelation,refreshRoomSource,sourceState,programmeSummary,setAllowance,compareAdjacency,buildProgrammeCSV,buildProgrammeJSON,buildProgrammeText,buildProgrammeSVG,buildSketchSchedule} from '../js/room-programme.js';
import {parseSchedule} from '../js/layoutgen.js';
const sec='healthcare', base=blankProgramme();
const source='sector:healthcare:beds';
const recorded=updateDecision(normalizeBrief(),sec,source,{status:'confirmed',note:'Synthetic client target',quantity:100,basis:'example bed count'});
const room=(name,sourceId='',more={})=>({name,zone:'User zone',sourceId,...more});
const input=(n,w,l)=>({count:n,countBasis:'User decision',mode:'dimensions',width:w,length:l,areaBasis:'User estimate'});
function programme(){
 let p=addRoom(base,sec,room('Treatment',source),recorded);
 p=addRoom(p,sec,room('Waiting'),recorded);p=addRoom(p,sec,room('Office'),recorded);
 return p;
}
test('room prompts cover every sector, valid explicit sources, no default counts or areas',()=>{
 for(const s of SECTORS){
  const rows=briefRows(normalizeBrief(),s.id),ids=new Set(rows.map(r=>r.id));
  assert.ok(ROOM_TEMPLATES[s.id].length>=4,s.id);
  for(const t of ROOM_TEMPLATES[s.id]){assert.ok(ids.has(t.sourceId),t.sourceId);assert.equal(t.count,undefined);assert.equal(t.area,undefined);}
  const all=new Set(ROOM_TEMPLATES[s.id].map(t=>t.id));
  for(const pair of PAIR_TEMPLATES[s.id]??[]){assert.ok(all.has(pair.a)&&all.has(pair.b));}
 }
 assert.ok(ROOM_TEMPLATES.healthcare.length>=12);
});
test('room links record the source but do not interpret bed count as room count; drift, missing and exclusions visible',()=>{
 const p=programme(),r=p.workspaces[sec].rooms[0];
 assert.equal(r.count,null);assert.equal(r.source.decision.quantity,100);assert.equal(sourceState(r,recorded,sec).status,'unchanged');
 const changed=updateDecision(recorded,sec,source,{quantity:120});
 assert.equal(sourceState(r,changed,sec).status,'changed');
 const excluded=updateDecision(recorded,sec,source,{status:'not-needed',note:'Scope revised'});
 assert.equal(sourceState(r,excluded,sec).status,'excluded');
 assert.throws(()=>addRoom(p,sec,room('Not allowed',source),excluded));
 const updated=refreshRoomSource(p,sec,r.id,changed);assert.equal(updated.workspaces[sec].rooms[0].source.decision.quantity,120);
 assert.equal(p.workspaces[sec].rooms[0].source.decision.quantity,100);
 assert.equal(updated.workspaces[sec].rooms[0].count,null);
});
test('area totals keep unknowns distinct, dimensions and count require explicit basis, scenario only complete',()=>{
 let p=programme(),r=p.workspaces[sec].rooms;
 assert.equal(programmeSummary(p,sec).complete,false);
 assert.throws(()=>updateRoom(p,sec,r[0].id,{count:2}));
 p=updateRoom(p,sec,r[0].id,input(2,4,5));
 p=updateRoom(p,sec,r[1].id,{count:1,countBasis:'User',mode:'area',area:12.5,areaBasis:'Target'});
 p=setAllowance(p,sec,20,'User planning allowance');
 assert.equal(programmeSummary(p,sec).knownArea,52.5);
 assert.equal(programmeSummary(p,sec).scenarioArea,null);
 p=updateRoom(p,sec,r[2].id,input(1,3,4));
 const sum=programmeSummary(p,sec);assert.equal(sum.knownArea,64.5);assert.equal(sum.roomCount,4);assert.equal(sum.scenarioArea,77.4);
 assert.throws(()=>setAllowance(p,sec,20,''));
 assert.throws(()=>updateRoom(p,sec,r[0].id,{width:-1}));
});
test('adjacency is deterministic, bounded, never worse than baseline and preserves types',()=>{
 let p=programme(),[a,b,c]=p.workspaces[sec].rooms;
 p=addRelation(p,sec,{a:a.id,b:c.id,kind:'near',weight:2,reason:'Discuss access'});
 p=addRelation(p,sec,{a:a.id,b:b.id,kind:'separate',weight:3,reason:'Discuss privacy'});
 assert.throws(()=>addRelation(p,sec,{a:c.id,b:a.id,kind:'separate',weight:1,reason:'Conflict'}));
 const cmp=compareAdjacency(p,sec);assert.deepEqual(cmp,compareAdjacency(p,sec));
 assert.ok(cmp.improved.penalty<=cmp.baseline.penalty);
 assert.equal(new Set(cmp.improved.order).size,3);assert.ok(cmp.attempts<=800);
 assert.equal(cmp.improved.relations.length,2);
 const removed=removeRoom(p,sec,a.id);assert.equal(removed.workspaces[sec].relations.length,0);
 assert.equal(p.workspaces[sec].relations.length,2);
});
test('saved data normalize independently, bad rows drop, malicious source text remains inert, exports preserve unknowns',()=>{
 let p=programme();p=addRoom(p,'education',room('Learning studio'),recorded);
 p=addRoom(p,sec,room('=1+1 <script>&'));
 const restored=normalizeProgramme(JSON.parse(JSON.stringify(p)));
 assert.deepEqual(restored,p);assert.equal(restored.workspaces.education.rooms.length,1);
 assert.deepEqual(normalizeProgramme(undefined),blankProgramme());
 const json=buildProgrammeJSON(p,sec,recorded);assert.equal(json.rooms.length,4);assert.ok(!('walls' in json));assert.ok(json.rooms.every(x=>x.count===null));
 const csv=buildProgrammeCSV(p,sec,recorded);assert.match(csv,/'=1\+1/);
 const svg=buildProgrammeSVG(p,sec);assert.match(svg,/NOT TO SCALE/);assert.doesNotMatch(svg,/<script>/);assert.match(svg,/&lt;script&gt;&amp;/);
 assert.match(buildProgrammeText(p,sec,recorded),/Unknown/);
});
test('Sketch handoff only with all explicit dimensions and source review; roundtrips names, quantities, dimensions',()=>{
 let p=programme();assert.throws(()=>buildSketchSchedule(p,sec,recorded));
 for(const r of p.workspaces[sec].rooms)p=updateRoom(p,sec,r.id,input(2,3.2,4.5));
 const s=buildSketchSchedule(p,sec,recorded);const parsed=parseSchedule(s);
 assert.equal(parsed.errors.length,0);assert.equal(parsed.rooms.length,6);assert.ok(parsed.rooms.every(r=>r.w===3.2&&r.l===4.5));
 const changed=updateDecision(recorded,sec,source,{quantity:110});
 assert.throws(()=>buildSketchSchedule(p,sec,changed));
 let x=addRoom(blankProgramme(),sec,room('Corridor'),recorded);
 x=updateRoom(x,sec,x.workspaces[sec].rooms[0].id,input(1,3,4));
 assert.throws(()=>buildSketchSchedule(x,sec,recorded));
});
test('external scope is separated and blocks generic sketch / mixed extra-area scenario',()=>{
 let p=addRoom(base,sec,room('External service yard','',{scope:'external'}));
 p=updateRoom(p,sec,p.workspaces[sec].rooms[0].id,input(2,5,5));
 p=setAllowance(p,sec,20,'Test basis');
 const sum=programmeSummary(p,sec);assert.equal(sum.externalArea,50);assert.equal(sum.indoorArea,0);assert.equal(sum.scenarioArea,null);
 assert.throws(()=>buildSketchSchedule(p,sec,recorded));
});
test('malformed and foreign data normalize safely, missing sources cannot become manual approvals',()=>{
 let p=programme(),r=p.workspaces[sec].rooms[0];
 p.workspaces[sec].rooms[0].count=-2;
 p.workspaces[sec].rooms[0].mode='dimensions';p.workspaces[sec].rooms[0].width=Infinity;
 p.workspaces[sec].rooms.push({...r,id:'room-80',source:{id:'custom:broken'}});
 p.workspaces[sec].relations.push({a:r.id,b:'room-80',kind:'near',weight:2,reason:'test'});
 p.workspaces.__proto__={bad:{rooms:[]}};
 const normalized=normalizeProgramme(JSON.parse(JSON.stringify(p)));
 assert.equal(normalized.workspaces[sec].rooms.length,3);assert.equal(normalized.workspaces[sec].rooms[0].count,null);assert.equal(normalized.workspaces[sec].rooms[0].mode,'unknown');assert.equal(normalized.workspaces[sec].relations.length,0);
 const deleted={...r,source:{...r.source,id:'custom:gone'}};
 assert.equal(sourceState(deleted,recorded,sec).status,'missing');
 assert.equal(Object.hasOwn(normalized.workspaces,'__proto__'),false);
});
test('independent adjacency calculation matches every score and preserves all rooms',()=>{
 let p=base;
 for(let i=0;i<10;i++)p=addRoom(p,sec,room('Space '+i),recorded);
 const rs=p.workspaces[sec].rooms;
 for(let i=0;i<rs.length-1;i++)p=addRelation(p,sec,{a:rs[i].id,b:rs[i+1].id,kind:i%2?'near':'separate',weight:i%3+1,reason:'Synthetic preference'});
 const cmp=compareAdjacency(p,sec);
 for(const layout of [cmp.baseline,cmp.improved]){
  let score=0;
  for(const r of p.workspaces[sec].relations){const a=layout.order.indexOf(r.a),b=layout.order.indexOf(r.b),d=Math.abs(a%cmp.columns-b%cmp.columns)+Math.abs(Math.floor(a/cmp.columns)-Math.floor(b/cmp.columns));score+=r.weight*Math.max(0,r.kind==='near'?d-1:3-d);}
  assert.equal(score,layout.penalty);
 }
 assert.ok(cmp.improved.penalty<cmp.baseline.penalty);
});
test('handoff blocks unconfirmed linked rows, oversized instance counts and non-roundtripping labels',()=>{
 let p=addRoom(base,sec,room('Proposed room',source),normalizeBrief());
 p=updateRoom(p,sec,p.workspaces[sec].rooms[0].id,input(1,4,4));
 assert.throws(()=>buildSketchSchedule(p,sec,normalizeBrief()));
 let q=addRoom(base,sec,room('Large schedule'));
 q=updateRoom(q,sec,q.workspaces[sec].rooms[0].id,input(61,4,4));assert.throws(()=>buildSketchSchedule(q,sec,recorded));
 q=updateRoom(q,sec,q.workspaces[sec].rooms[0].id,{name:'# Comment',count:1});assert.throws(()=>buildSketchSchedule(q,sec,recorded));
});
test('static UI and save/load wiring preserve explicit handoff and separate geometry',async()=>{
 const {readFile}=await import('node:fs/promises');
 const [html,app,ui]=await Promise.all(['index.html','js/app.js','js/room-programme-ui.js'].map(p=>readFile(new URL('../'+p,import.meta.url),'utf8')));
 for(const id of ['programmeDlg','btnProgrammeOpen','programmeSector','programmeRoomList','programmeDiagram','btnProgrammeSketch','programmeSketchNotice'])assert.match(html,new RegExp('id="'+id+'"'));
 assert.match(app,/roomProgramme: blankProgramme\(\)/);
 assert.match(app,/state\.roomProgramme=normalizeProgramme\(d\.roomProgramme\)/);
 assert.match(app,/if \(document\.getElementById\('programmeDlg'\)\.open\) return/);
 assert.match(app,/if \(!\$\('programmeSketchNotice'\)\.hidden && !confirm\(/);
 const handoff=app.slice(app.indexOf('initRoomProgramme({'),app.indexOf('initPrecedentStudio({'));
 assert.match(handoff,/roomSchedule'\)\.value=text/);assert.doesNotMatch(handoff,/state\.(walls|rooms|doors|windows)\s*=/);
 assert.doesNotMatch(ui,/innerHTML|fetch\(|XMLHttpRequest|localStorage/);
});
