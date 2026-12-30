// Local-only, optional independent model test. Output excludes names/GUIDs and raw geometry.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import * as W from 'web-ifc';
import { extractIFCGeometry, transformedPoint } from '../js/ifc-geometry.js';
const file=process.argv[2];if(!file)throw Error('Usage: node scripts/compare-ifc-engines.mjs model.ifc');
const bytes=readFileSync(file),api=new W.IfcAPI();await api.Init(undefined,true);
try{
  const r=extractIFCGeometry(api,W,new Uint8Array(bytes)),box=new Map();
  for(const p of r.parts){
    const e=p.element;
    if(!box.has(e.id))box.set(e.id,{id:e.id,storeyId:e.storeyId,min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]});
    const b=box.get(e.id);
    for(let j=0;j<p.positions.length;j+=3){
      const v=transformedPoint(p.matrix,...p.positions.subarray(j,j+3));
      for(let i=0;i<3;i++){b.min[i]=Math.min(b.min[i],v[i]);b.max[i]=Math.max(b.max[i],v[i]);}
    }
  }
  const dimensions=b=>b.max.map((x,i)=>x-b.min[i]);
  console.log(JSON.stringify({sha256:createHash('sha256').update(bytes).digest('hex'),schema:r.report.schema,records:r.report.records,rendered:r.report.renderedElements,triangles:r.report.triangles,missing:r.report.missingRepresentedElements,storeys:r.report.storeys.map(({id,renderedElements})=>({id,renderedElements})),unassigned:r.report.unassignedElements,dimensions:dimensions(r.report.bounds),elements:[...box.values()].map(b=>({id:b.id,storeyId:b.storeyId,dimensions:dimensions(b)}))}));
}finally{api.Dispose();}
