// Synthetic project and minimal CPU-only browser image API adapter for the
// vendored exporter. No production shim, test packages or WebGL claims.
import {registerHooks} from 'node:module';
import {deflateSync} from 'node:zlib';
export const fixture=()=>({projectName:'Fictional courtyard studio',wallHeight:2.7,wallThickness:.2,matWalls:'brick',matFloor:'oak',
 walls:[{id:1,x1:0,y1:0,x2:8,y2:0},{id:2,x1:8,y1:0,x2:8,y2:6},{id:3,x1:8,y1:6,x2:0,y2:6},{id:4,x1:0,y1:6,x2:0,y2:0}],
 doors:[{id:5,wallId:1,t:.25,width:1,height:2.1}],windows:[{id:6,wallId:1,t:.7,width:1.4,sill:.8,height:1.2},{id:7,wallId:2,t:.5,width:1.6,sill:.8,height:1.2}],rooms:[],elevations:[]});
function crc(bytes){let c=0xffffffff;for(const v of bytes){c^=v;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;}
function chunk(kind,data){const body=Buffer.concat([Buffer.from(kind),data]),len=Buffer.alloc(4),hash=Buffer.alloc(4);len.writeUInt32BE(data.length);hash.writeUInt32BE(crc(body));return Buffer.concat([len,body,hash]);}
function png(w,h,rgba){const head=Buffer.alloc(13);head.writeUInt32BE(w,0);head.writeUInt32BE(h,4);head[8]=8;head[9]=6;const raw=Buffer.alloc((w*4+1)*h);for(let y=0;y<h;y++)Buffer.from(rgba.buffer,rgba.byteOffset+y*w*4,w*4).copy(raw,y*(w*4+1)+1);return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',head),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);}
export function parseGLB(buf){
 const data=Buffer.from(buf),length=data.readUInt32LE(12);
 if(data.readUInt32LE(0)!==0x46546c67||data.readUInt32LE(4)!==2||data.readUInt32LE(8)!==data.length||data.readUInt32LE(16)!==0x4e4f534a||data.readUInt32LE(24+length)!==0x004e4942)throw Error('Invalid GLB');
 return {json:JSON.parse(data.subarray(20,20+length)),bin:data.subarray(28+length)};
}
export async function withExporterCanvas(run){
 const url=new URL('../lib/three.module.min.js',import.meta.url).href;
 const hook=registerHooks({resolve(s,c,n){return s==='three'?{url,shortCircuit:true}:n(s,c);}});
 const before=Object.fromEntries(['FileReader','OffscreenCanvas','ImageData'].map(k=>[k,globalThis[k]]));
 globalThis.FileReader=class{readAsArrayBuffer(blob){blob.arrayBuffer().then(result=>{this.result=result;this.onloadend?.();},err=>this.onerror?.(err));}};
 globalThis.ImageData=class{constructor(data,width,height){Object.assign(this,{data,width,height});}};
 globalThis.OffscreenCanvas=class{
  constructor(width,height){Object.assign(this,{width,height});}
  getContext(kind){if(kind!=='2d')throw Error('Unexpected canvas context');return {putImageData:image=>{if(image.width!==this.width||image.height!==this.height)throw Error('Unexpected resize');this.image=image;},translate:()=>{throw Error('Unexpected image flip');},scale:()=>{throw Error('Unexpected image scale');}};}
  async convertToBlob({type}){if(type!=='image/png'||!this.image)throw Error('Unexpected image encoding');return new Blob([png(this.width,this.height,this.image.data)],{type});}
 };
 try{return await run();}finally{hook.deregister();for(const [k,v] of Object.entries(before)){if(v===undefined)delete globalThis[k];else globalThis[k]=v;}}
}
