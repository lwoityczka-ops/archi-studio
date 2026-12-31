// Opt-in, bounded frame diagnostic. CPU submit duration and rAF cadence are
// distinct from GPU elapsed query time; neither cadence nor GPU time = display latency.
import {renderCallStats} from './concept-render-profiles.js';
export class RenderBenchmark{
 constructor(gl,{frames=120,timeoutMs=20000}={}){
  this.gl=gl;this.frames=Math.max(2,Math.min(240,Number.isFinite(frames)?Math.floor(frames):120));
  this.cpu=[];this.cadence=[];this.gpu=[];this.pending=[];this.active=null;this.last=null;this.start=null;this.done=false;
  try{this.ext=gl?.getExtension('EXT_disjoint_timer_query_webgl2')||null;}catch{this.ext=null;}
  this.gpuStatus=this.ext?'pending':'unsupported';
  this.result=new Promise(resolve=>{this.resolve=resolve;});
  this.timer=setTimeout(()=>this.finish(this.cpu.length===this.frames?'complete':'timeout'),Math.max(10,Math.min(30000,Number.isFinite(timeoutMs)?timeoutMs:20000)));
 }
 clearQueries(){
  if(this.active){try{this.gl.endQuery(this.ext.TIME_ELAPSED_EXT);}catch{}try{this.gl.deleteQuery(this.active);}catch{}this.active=null;}
  for(const q of this.pending)try{this.gl.deleteQuery(q);}catch{}
  this.pending=[];
 }
 disableGpu(status){this.clearQueries();this.gpu=[];this.gpuStatus=status;this.ext=null;}
 poll(){
  if(!this.ext)return;
  const gl=this.gl;
  try{
   if(gl.isContextLost()){this.disableGpu('context-lost');return;}
   if(gl.getParameter(this.ext.GPU_DISJOINT_EXT)){this.disableGpu('disjoint');return;}
   while(this.pending.length&&gl.getQueryParameter(this.pending[0],gl.QUERY_RESULT_AVAILABLE)){
    const q=this.pending[0];let ns;try{ns=gl.getQueryParameter(q,gl.QUERY_RESULT);}finally{this.pending.shift();gl.deleteQuery(q);}
    if(Number.isFinite(ns)&&ns>=0)this.gpu.push(ns/1e6);else{this.disableGpu('invalid-query');return;}
   }
  }catch{this.disableGpu('query-error');}
 }
 begin(now){
  if(this.done)return;
  this.poll();
  if(this.cpu.length>=this.frames){if(!this.pending.length)this.finish('complete');return;}
  if(this.last!==null&&now>=this.last)this.cadence.push(now-this.last);
  this.last=now;this.start=now;
  if(this.ext&&this.pending.length<8){
   try{
    if(!this.gl.getQuery(this.ext.TIME_ELAPSED_EXT,this.gl.CURRENT_QUERY)){
     const q=this.gl.createQuery();if(q){this.active=q;this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT,q);}
    }
   }catch{this.disableGpu('query-error');}
  }
 }
 markRenderStart(now){if(!this.done&&this.start!==null&&Number.isFinite(now)&&now>=this.start)this.start=now;}
 end(now){
  if(this.done||this.start===null)return;
  if(this.active){
   try{this.gl.endQuery(this.ext.TIME_ELAPSED_EXT);this.pending.push(this.active);this.active=null;}
   catch{this.disableGpu('query-error');}
  }
  if(Number.isFinite(now)&&now>=this.start)this.cpu.push(now-this.start);
  this.start=null;this.poll();
  if(this.cpu.length>=this.frames&&!this.pending.length)this.finish('complete');
 }
 finish(status){
  if(this.done)return;this.done=true;clearTimeout(this.timer);this.poll();
  if(this.gpuStatus==='pending')this.gpuStatus=this.gpu.length===this.cpu.length&&this.gpu.length>0?'measured':this.gpu.length?'partial':'unavailable';
  this.clearQueries();
  this.resolve({status,requestedFrames:this.frames,cpu:renderCallStats(this.cpu),cadence:renderCallStats(this.cadence),gpu:{status:this.gpuStatus,timing:renderCallStats(this.gpu)},note:'CPU render call and frame-start cadence in ms; optional GPU elapsed timer measures submitted render commands, not display latency or universal device performance.'});
 }
 cancel(){this.finish('cancelled');}
}
