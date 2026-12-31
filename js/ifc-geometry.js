import { readIFCSpatial } from './ifc-spatial.js';
import { readIFCIntelligence } from './ifc-intelligence.js';
import { readRevisionSource } from './ifc-revision-source.js';
// Engine adapter: no UI, network, or editable-project state. The WASM runtime is injected.
export const IFC_LIMITS = Object.freeze({ bytes:16*1024*1024, records:250000, parts:5000, vertices:1500000, triangles:2000000, timeoutMs:60000 });
const finite = v => Number.isFinite(v);
const short = (v,n=160) => typeof v==='string' ? v.slice(0,n) : '';
const getValue = v => short(v?.value);
const fail = s => { throw new Error(s); };
export function checkIFCBytes(bytes, limits=IFC_LIMITS) {
  if (!(bytes instanceof Uint8Array) || !bytes.length || bytes.byteLength>limits.bytes) fail('Choose a non-empty IFC STEP file up to 16 MiB.');
  const header=new TextDecoder().decode(bytes.subarray(0,Math.min(8192,bytes.length))).replace(/^\uFEFF/,'');
  if (!/^\s*ISO-10303-21\s*;/i.test(header)) fail('Not an IFC STEP file. IFCZIP, IFCXML, RVT and PLN are not supported.');
}
// Web-ifc matrices are column-major and already map the model to Y-up metres.
export function transformedPoint(matrix,x,y,z) {
  return [matrix[0]*x+matrix[4]*y+matrix[8]*z+matrix[12],matrix[1]*x+matrix[5]*y+matrix[9]*z+matrix[13],matrix[2]*x+matrix[6]*y+matrix[10]*z+matrix[14]];
}
export function readGeometryPart(api, model, placed, budget, limits=IFC_LIMITS) {
  if (placed.geomType!==undefined && placed.geomType!==0) return null;
  const mat=Array.from(placed.flatTransformation);
  if (mat.length!==16 || !mat.every(finite) || Math.abs(mat[3])+Math.abs(mat[7])+Math.abs(mat[11])>1e-6 || Math.abs(mat[15]-1)>1e-6) fail('Invalid IFC geometry transformation.');
  const g=api.GetGeometry(model,placed.geometryExpressID);
  try {
    const nv=g.GetVertexDataSize(), ni=g.GetIndexDataSize();
    if (!nv || !ni) return null;
    if (!Number.isSafeInteger(nv)||!Number.isSafeInteger(ni)||nv%6||ni%3||nv<0||ni<0) fail('Invalid IFC triangle data.');
    const n=nv/6, t=ni/3;
    if (budget.parts+1>limits.parts || budget.vertices+n>limits.vertices || budget.triangles+t>limits.triangles) fail('IFC geometry exceeds the local mesh budget; export a smaller model or selected storeys.');
    // Copy WASM heap views immediately, before the geometry handle or model is freed.
    const v=api.GetVertexArray(g.GetVertexData(),nv), sourceIndices=api.GetIndexArray(g.GetIndexData(),ni);
    if (v.length!==nv || sourceIndices.length!==ni) fail('Truncated IFC triangle data.');
    const positions=new Float32Array(n*3), normals=new Float32Array(n*3), indices=new Uint32Array(ni),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
    for (let i=0;i<n;i++) {
      const j=i*6,k=i*3;
      for(let d=0;d<6;d++) if(!finite(v[j+d])) fail('Non-finite IFC vertex or normal.');
      positions.set(v.subarray(j,j+3),k); normals.set(v.subarray(j+3,j+6),k);
      const p=transformedPoint(mat,v[j],v[j+1],v[j+2]);
      for(let d=0;d<3;d++) { if(!finite(p[d])||Math.abs(p[d])>1e7) fail('IFC geometry is outside the supported local coordinate range.'); budget.min[d]=Math.min(budget.min[d],p[d]); budget.max[d]=Math.max(budget.max[d],p[d]); min[d]=Math.min(min[d],p[d]);max[d]=Math.max(max[d],p[d]); }
    }
    for(let i=0;i<ni;i++) { const k=sourceIndices[i]; if(!Number.isInteger(k)||k<0||k>=n) fail('Out-of-range IFC triangle index.'); indices[i]=k; }
    budget.parts++; budget.vertices+=n; budget.triangles+=t;
    const color=placed.hasColor ? [placed.color.x,placed.color.y,placed.color.z,placed.color.w] : null;
    return {positions,normals,indices,matrix:mat,bounds:{min,max},color:color?.every(finite)?color.map(c=>Math.max(0,Math.min(1,c))):null};
  } finally { g.delete?.(); }
}
export function extractIFCGeometry(api, constants, bytes, limits=IFC_LIMITS, options={}) {
  checkIFCBytes(bytes,limits);
  const revision=options.revision===true;
  const model=api.OpenModel(bytes,{COORDINATE_TO_ORIGIN:!revision,ALLOW_INCOMPATIBLE_SCHEMA_ALIASES:false,MEMORY_LIMIT:256*1024*1024,EXPORT_POLYLINES:false});
  if (!Number.isInteger(model)||model<0) fail('The IFC geometry engine could not open this file.');
  try {
    const schema=api.GetModelSchema(model);
    if (!['IFC2X3','IFC4','IFC4X3','IFC4X3_ADD2'].includes(schema)) fail(`Unsupported IFC schema: ${short(schema)}.`);
    const lines=api.GetAllLines(model), count=lines.size();
    if (count<1||count>limits.records) fail('IFC exceeds the local entity budget or has no entities.');
    const spatial=readIFCSpatial(api,model,constants);
    const metadata=(id,type,row)=>({id,type:short(type),guid:getValue(row?.GlobalId),name:getValue(row?.Name),storeyId:spatial.resolve(id)});
    const candidates=new Map(), inventory=new Map(), rendered=new Set(), parts=[];
    const elements=api.GetLineIDsWithType(model,constants.IFCELEMENT,true);
    for(let i=0;i<elements.size();i++) {
      const id=elements.get(i), type=api.GetNameFromTypeCode(api.GetLineType(model,id));
      if (/^IfcOpening|^IfcVoidingFeature/i.test(type)) continue;
      const row=api.GetLine(model,id,false);
      if (row?.Representation) candidates.set(id,metadata(id,type,row));
      if(revision){
        if(inventory.size>=10000)fail('IFC revision element budget exceeded; export a smaller selection.');
        inventory.set(id,{...metadata(id,type,row),represented:!!row?.Representation});
      }
    }
    const budget={parts:0,vertices:0,triangles:0,min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]};
    api.StreamAllMeshes(model,mesh=>{
      const id=mesh.expressID;
      const type=api.GetNameFromTypeCode(api.GetLineType(model,id));
      if (/^IfcOpening|^IfcVoidingFeature|^IfcSpace$/i.test(type)||(revision&&!inventory.has(id))) return;
      let meta=candidates.get(id);
      if(!meta) { const row=api.GetLine(model,id,false); meta=metadata(id,type,row); }
      for(let i=0;i<mesh.geometries.size();i++) {
        const part=readGeometryPart(api,model,mesh.geometries.get(i),budget,limits);
        if(part){parts.push({...part,element:meta});rendered.add(id);}
      }
    },true);
    if(!parts.length&&!revision) fail('No supported 3D triangles were produced. This may be a 2D-only, empty or unsupported IFC file.');
    const renderedMeta=new Map(parts.map(p=>[p.element.id,p.element]));
    const extents=new Map();
    for(const p of parts){
      if(!extents.has(p.element.id))extents.set(p.element.id,{min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]});
      const b=extents.get(p.element.id);for(let i=0;i<3;i++){b.min[i]=Math.min(b.min[i],p.bounds.min[i]);b.max[i]=Math.max(b.max[i],p.bounds.max[i]);}
    }
    for(const p of parts){const b=extents.get(p.element.id);p.element.extents=b.max.map((v,i)=>v-b.min[i]);}
    let intelligence;
    try{intelligence={ok:true,...readIFCIntelligence(api,model,constants,revision?inventory.keys():renderedMeta.keys(),limits.semantic)};}
    catch(err){intelligence={ok:false,error:String(err?.message||err).slice(0,160),elements:[]};}
    const storeys=spatial.storeys.map(s=>({...s,renderedElements:0})), storeysById=new Map(storeys.map(s=>[s.id,s]));
    let unassignedElements=0;
    for(const meta of renderedMeta.values()){const storey=storeysById.get(meta.storeyId);if(storey)storey.renderedElements++;else unassignedElements++;}
    const missing=[...candidates.values()].filter(e=>!rendered.has(e.id));
    const revisionSource=revision?readRevisionSource(api,model,constants,[...inventory.values()],storeys):null;
    return {parts,intelligence,revisionSource,report:{schema,storeys,unassignedElements,records:count,renderedElements:rendered.size,representedElements:candidates.size,missingRepresentedElements:missing.length,missingSample:missing.slice(0,30),parts:budget.parts,vertices:budget.vertices,triangles:budget.triangles,bounds:parts.length?{min:budget.min,max:budget.max}:null,units:'metres',coordinateSystem:revision?'Y-up model axes; origin translation disabled (not surveyed map coordinates)':'Y-up; translated to local origin by web-ifc',scope:'Read-only triangulated BIM preview; not full IFC validation or editable conversion.'}};
  } finally { api.CloseModel(model); }
}
