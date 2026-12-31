import { checkIFCBytes } from './ifc-geometry.js';
import { previewBudget } from './ifc-review-visual-model.js';
import { createRevisionSnapshot, compareRevisionSnapshots } from './ifc-revision.js';
self.onmessage=async({data})=>{
  let api;
  try{
    const root=new URL('../node_modules/web-ifc/',import.meta.url);
    let W;
    try{W=await import(new URL('web-ifc-api.js',root).href);}catch{throw Error('Local BIM engine missing. Run npm ci --ignore-scripts.');}
    api=new W.IfcAPI();api.SetWasmPath(root.href,true);await api.Init(undefined,true);
    const snapshots=[];
    let views=[],visualReason='',totals={parts:0,vertices:0,triangles:0};
    for(const [i,input] of data.inputs.entries()){
      self.postMessage({stage:i===0?'Reading prior IFC…':'Reading current IFC…'});
      const bytes=new Uint8Array(input.buffer);checkIFCBytes(bytes);
      const digest=await crypto.subtle.digest('SHA-256',bytes);
      const sha256=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
      snapshots.push(createRevisionSnapshot(api,W,bytes,input.name,sha256,(parts,meta)=>{
        if(visualReason)return;
        const next=previewBudget(totals,meta);
        if(!next){views=[];visualReason='Combined 3D preview budget exceeded. The full revision register remains available; export smaller model selections.';return;}
        totals=next;views.push({parts,bounds:meta.bounds});
      }));
      input.buffer=null;
    }
    self.postMessage({stage:'Comparing unique IFC GlobalIds…'});
    if(!visualReason&&!totals.parts){visualReason='Neither source produced renderable mesh geometry.';views=[];}
    const report=compareRevisionSnapshots(...snapshots,data.settings);
    const transfers=views.flatMap(v=>v.parts.flatMap(p=>[p.positions.buffer,p.normals.buffer,p.indices.buffer]));
    self.postMessage({ok:true,report,visual:visualReason?null:{prior:views[0],current:views[1],totals},visualReason},transfers);
  }catch(error){self.postMessage({ok:false,error:String(error?.message||error).slice(0,300)});}
  finally{try{api?.Dispose();}catch{}}
};
