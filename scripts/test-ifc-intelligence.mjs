import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as W from 'web-ifc';
import {extractIFCGeometry,IFC_LIMITS} from '../js/ifc-geometry.js';
import {readIFCIntelligence,unitDefinition,IFC_SEMANTIC_LIMITS} from '../js/ifc-intelligence.js';
import {buildQuantitySchedule,scheduleCSV,csvCell} from '../js/ifc-schedule.js';
const bytes=new Uint8Array(readFileSync(new URL('../examples/openbim-intelligence.ifc',import.meta.url)));
const a=new W.IfcAPI();await a.Init(undefined,true);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
try{
  const r=extractIFCGeometry(a,W,bytes);assert.equal(r.report.renderedElements,5);assert.ok(r.intelligence.ok);
  const elements=[...new Map(r.parts.map(p=>[p.element.id,p.element])).values()];
  const data=new Map(r.intelligence.elements.map(e=>[e.id,e])),storeys=new Map(r.report.storeys.map(s=>[s.id,s]));
  const ground=elements.find(e=>e.name==='Ground wall'),meta=data.get(ground.id);
  const fire=meta.properties.filter(p=>p.name==='FireRating');assert.deepEqual(fire.map(p=>[p.origin,p.value]),[['occurrence','90 min'],['type','60 min']]);
  assert.equal(meta.properties.find(p=>p.name==='IsExternal').value,true);
  assert.equal(meta.properties.find(p=>p.name==='TestLength').unit,'MILLI METRE');
  assert.ok(meta.materials.some(m=>m.name==='Synthetic concrete'&&m.origin==='type'));assert.ok(meta.classifications.some(c=>c.code==='W-01'));
  const qty=meta.quantities.find(q=>q.origin==='occurrence'&&q.name==='NetSideArea');near(qty.normalized,5);assert.equal(qty.unitSource,'explicit');
  const source=meta.quantities.find(q=>q.origin==='occurrence'&&q.name==='Length');near(source.normalized,2);assert.equal(source.raw,2000);
  const imperial=data.get(elements.find(e=>e.name==='=Site wall').id).quantities.find(q=>q.origin==='occurrence'&&q.name==='Length');near(imperial.normalized,2);assert.equal(imperial.sourceUnit,'foot');
  [2,2.5,.2].forEach((n,i)=>near(ground.extents[i],n));
  const s=buildQuantitySchedule(elements,data,storeys);assert.equal(s.elements,5);assert.equal(s.covered,3);assert.equal(s.typeExcluded,3);assert.equal(s.rows.filter(r=>r.q).length,9);assert.equal(s.rows.filter(r=>!r.q).length,2);
  const total=name=>s.totals.find(t=>t.storey==='Ground'&&t.name===name);
  near(total('Length').total,4);near(total('NetSideArea').total,10);near(total('NetVolume').total,2);near(total('GrossVolume').total,1.2);assert.equal(total('GrossVolume').covered,1);assert.equal(total('GrossVolume').count,2);
  const filtered=buildQuantitySchedule([ground],data,storeys);near(filtered.totals.find(q=>q.name==='Length').total,2);assert.equal(filtered.typeExcluded,1);
  // Duplicate keys and unknown units are not summed, including mixed known/unknown rows.
  const copied=new Map(data);copied.set(ground.id,{...meta,quantities:[...meta.quantities,{...source,id:999}]});
  let test=buildQuantitySchedule([ground],copied,storeys);assert.equal(test.totals.find(q=>q.name==='Length').total,null);
  copied.set(ground.id,{...meta,quantities:meta.quantities.map(q=>q===source?{...q,normalized:null,normalizedUnit:null}:q)});
  test=buildQuantitySchedule(elements,copied,storeys);assert.equal(test.totals.find(q=>q.storey==='Ground'&&q.name==='Length').total,null);
  const csv=scheduleCSV(s);assert.ok(csv.includes('"\'=Site wall"'));assert.ok(!csv.includes('"=Site wall"'));assert.ok(!csv.includes('"9000"'));
  for(const str of ['=SUM(1,2)',' +1','\t@x','\n-1','\u0000=1'])assert.ok(csvCell(str).startsWith('"\''));
  assert.equal(csvCell(-5),'"-5"');assert.equal(csvCell('He said "hi"'),'"He said ""hi"""');
  const m=a.OpenModel(bytes);try{
    assert.throws(()=>readIFCIntelligence(a,m,W,[ground.id],{...IFC_SEMANTIC_LIMITS,perElement:1}),/row budget/);
    assert.throws(()=>readIFCIntelligence(a,m,W,[ground.id],{...IFC_SEMANTIC_LIMITS,edges:1}),/relationship budget/);
    assert.throws(()=>readIFCIntelligence(a,m,W,[ground.id],{...IFC_SEMANTIC_LIMITS,payloadChars:1}),/payload budget/);
  }finally{a.CloseModel(m);}
  const fallback=extractIFCGeometry(a,W,bytes,{...IFC_LIMITS,semantic:{...IFC_SEMANTIC_LIMITS,rows:1}});assert.equal(fallback.report.renderedElements,5);assert.equal(fallback.intelligence.ok,false);
  assert.ok(extractIFCGeometry(a,W,bytes).intelligence.ok);
}finally{a.Dispose();}
const V=value=>({value});
const unitRows=new Map([
 [1,{kind:'IfcSIUnit',UnitType:V('VOLUMEUNIT'),Name:V('CUBIC_METRE'),Prefix:V('MILLI')}],
 [2,{kind:'IfcSIUnit',UnitType:V('MASSUNIT'),Name:V('GRAM'),Prefix:V('KILO')}],
 [3,{kind:'IfcConversionBasedUnit',UnitType:V('LENGTHUNIT'),Name:V('cycle'),ConversionFactor:V(4)}],
 [4,{ValueComponent:V(2),UnitComponent:V(3)}],
 [5,{kind:'IfcContextDependentUnit',UnitType:V('LENGTHUNIT'),Name:V('unknown')}],
 [6,{kind:'IfcConversionBasedUnitWithOffset',UnitType:V('LENGTHUNIT'),Name:V('offset'),ConversionFactor:V(4)}]
]);
const read=n=>unitRows.get(n);near(unitDefinition(read,1).factor,1e-9);near(unitDefinition(read,2).factor,1);
for(const n of [3,5,6])assert.equal(unitDefinition(read,n).factor,null);
console.log('IFC intelligence tests passed: source data, explicit/project units, type separation, totals/coverage, unresolved/duplicate keys, safe CSV, semantic budgets and preview fallback.');
