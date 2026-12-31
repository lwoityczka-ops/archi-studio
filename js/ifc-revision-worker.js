import { checkIFCBytes } from './ifc-geometry.js';
import { createRevisionSnapshot, compareRevisionSnapshots } from './ifc-revision.js';
self.onmessage=async({data})=>{
  let api;
  try{
    const root=new URL('../node_modules/web-ifc/',import.meta.url);
    let W;
    try{W=await import(new URL('web-ifc-api.js',root).href);}catch{throw Error('Local BIM engine missing. Run npm ci --ignore-scripts.');}
    api=new W.IfcAPI();api.SetWasmPath(root.href,true);await api.Init(undefined,true);
    const snapshots=[];
    for(const [i,input] of data.inputs.entries()){
      self.postMessage({stage:i===0?'Reading prior IFC…':'Reading current IFC…'});
      const bytes=new Uint8Array(input.buffer);checkIFCBytes(bytes);
      const digest=await crypto.subtle.digest('SHA-256',bytes);
      const sha256=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
      snapshots.push(createRevisionSnapshot(api,W,bytes,input.name,sha256));
      input.buffer=null;
    }
    self.postMessage({stage:'Comparing unique IFC GlobalIds…'});
    self.postMessage({ok:true,report:compareRevisionSnapshots(...snapshots,data.settings)});
  }catch(error){self.postMessage({ok:false,error:String(error?.message||error).slice(0,300)});}
  finally{try{api?.Dispose();}catch{}}
};
