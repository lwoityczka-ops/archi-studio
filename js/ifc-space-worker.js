// Local-only semantic worker: source fingerprint and bounded inventory, no mesh or network service.
import {SPACE_LIMITS,extractIFCSpaceInventory} from './ifc-space-inventory.js';
import {checkIFCBytes} from './ifc-geometry.js';
self.onmessage=async({data})=>{
 let api;
 try{
  const bytes=new Uint8Array(data.buffer);checkIFCBytes(bytes,SPACE_LIMITS);
  if(!self.crypto?.subtle)throw Error('SHA-256 unavailable. Run ArchiStudio on localhost or a secure local origin.');
  const sha256=Array.from(new Uint8Array(await self.crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
  const root=new URL('../node_modules/web-ifc/',import.meta.url),W=await import(new URL('web-ifc-api.js',root).href);
  api=new W.IfcAPI();api.SetWasmPath(root.href,true);await api.Init(undefined,true);
  const inventory=extractIFCSpaceInventory(api,W,bytes);
  self.postMessage({ok:true,sha256,inventory});
 }catch(e){self.postMessage({ok:false,error:String(e?.message||e).slice(0,300)});}
 finally{try{api?.Dispose();}catch{}}
};
