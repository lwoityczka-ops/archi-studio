import {checkIFCBytes,extractIFCGeometry,IFC_LIMITS} from './ifc-geometry.js';
import {prepareClashMeshes,screenClashes,CLASH_LIMITS} from './ifc-clash-geometry.js';
import {validGlobalId} from './ifc-identity.js';
let prepared=null,source=null;
self.onmessage=async({data})=>{
  let api;
  try{
    if(data.action==='load'){
      prepared=null;source=null;
      const bytes=new Uint8Array(data.buffer);checkIFCBytes(bytes);
      const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
      self.postMessage({stage:'Extracting actual local IFC triangles…'});
      const root=new URL('../node_modules/web-ifc/',import.meta.url);
      const W=await import(new URL('web-ifc-api.js',root).href);
      api=new W.IfcAPI();api.SetWasmPath(root.href,true);await api.Init(undefined,true);
      const result=extractIFCGeometry(api,W,bytes,{...IFC_LIMITS,parts:CLASH_LIMITS.parts,vertices:CLASH_LIMITS.vertices,triangles:CLASH_LIMITS.triangles},{revision:true});
      const ids=new Map();
      for(const e of result.revisionSource)if(validGlobalId(e.guid))ids.set(e.guid,(ids.get(e.guid)||0)+1);
      for(const p of result.parts){p.element.uniqueGuid=validGlobalId(p.element.guid)&&ids.get(p.element.guid)===1;}
      self.postMessage({stage:'Building bounded surface search index…'});
      prepared=prepareClashMeshes(result.parts,result.report);
      source={filename:String(data.name).split(/[/\\]/).pop().slice(0,240),sha256:hash,schema:result.report.schema,units:'metres',inventory:result.revisionSource.length,rendered:result.report.renderedElements,missingRepresented:result.report.missingRepresentedElements,withoutRepresentation:result.revisionSource.filter(e=>!e.represented).length,coordinateSystem:result.report.coordinateSystem};
      const transfers=result.parts.flatMap(p=>[p.positions.buffer,p.normals.buffer,p.indices.buffer]);
      self.postMessage({loaded:true,source,view:{parts:result.parts,bounds:result.report.bounds},classes:[...new Set(prepared.elements.map(e=>e.type))].sort()},transfers);
    }else if(data.action==='screen'){
      if(!prepared||!source)throw Error('Load a source IFC before screening.');
      const report=screenClashes(prepared,data.settings);
      report.source=source;
      report.coverage.complete=report.coverage.complete&&source.rendered===source.inventory;
      self.postMessage({screened:true,report});
    }else throw Error('Unsupported clash worker action.');
  }catch(err){self.postMessage({error:String(err?.message||err).slice(0,300),action:data.action});}
  finally{try{api?.Dispose();}catch{}}
};
