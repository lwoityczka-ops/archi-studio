import { checkIFCBytes, extractIFCGeometry } from './ifc-geometry.js';
self.onmessage=async ({data})=>{
  let api;
  try {
    const bytes=new Uint8Array(data.buffer);
    checkIFCBytes(bytes);
    const root=new URL('../node_modules/web-ifc/',import.meta.url);
    let W;
    try { W=await import(new URL('web-ifc-api.js',root).href); }
    catch { throw new Error('Local BIM engine is not installed. Run npm ci --ignore-scripts, then restart ArchiStudio.'); }
    api=new W.IfcAPI(); api.SetWasmPath(root.href,true); await api.Init(undefined,true);
    const result=extractIFCGeometry(api,W,bytes);
    const transfers=result.parts.flatMap(p=>[p.positions.buffer,p.normals.buffer,p.indices.buffer]);
    self.postMessage({ok:true,...result},transfers);
  } catch(err) { self.postMessage({ok:false,error:String(err?.message||err).slice(0,300)}); }
  finally { try { api?.Dispose(); } catch {} }
};
