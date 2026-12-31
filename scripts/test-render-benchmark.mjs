import assert from 'node:assert/strict';
import {test} from 'node:test';
import {RenderBenchmark} from '../js/render-benchmark.js';
function mock({supported=true,disjoint=false}={}){
 const ext={TIME_ELAPSED_EXT:1,GPU_DISJOINT_EXT:2},queries=new Set();let active=null,deleted=0;
 const gl={QUERY_RESULT_AVAILABLE:3,QUERY_RESULT:4,CURRENT_QUERY:5,
 getExtension:n=>supported&&n==='EXT_disjoint_timer_query_webgl2'?ext:null,
 isContextLost:()=>false,getParameter:n=>n===2?disjoint:false,
 getQuery:()=>active,createQuery:()=>{const q={};queries.add(q);return q;},
 beginQuery:(_,q)=>{active=q;},endQuery:()=>{active=null;},
 getQueryParameter:(_,n)=>n===3?true:2_000_000,deleteQuery:q=>{queries.delete(q);deleted++;}};
 return {gl,queries,deleted:()=>deleted};
}
test('sample bounded CPU and cadence, nonblocking GPU queries and cleanup',async()=>{
 const m=mock(),bench=new RenderBenchmark(m.gl,{frames:5,timeoutMs:200});
 for(let i=0;i<6;i++){bench.begin(i*16);bench.markRenderStart(i*16+.25);bench.end(i*16+2.25);}
 const r=await bench.result;assert.equal(r.status,'complete');assert.equal(r.cpu.count,5);assert.equal(r.cpu.p95,2);assert.equal(r.cadence.p95,16);assert.equal(r.gpu.status,'measured');assert.equal(r.gpu.timing.p95,2);assert.equal(m.queries.size,0);
});
test('unsupported and disjoint GPU are explicit, not zero readings',async()=>{
 for(const opts of [{supported:false},{disjoint:true}]){
  const m=mock(opts),b=new RenderBenchmark(m.gl,{frames:3,timeoutMs:150});for(let i=0;i<4;i++){b.begin(i*15);b.end(i*15+1);}
  const r=await b.result;assert.equal(r.status,'complete');assert.equal(r.gpu.status,opts.disjoint?'disjoint':'unsupported');assert.equal(r.gpu.timing.count,0);assert.equal(m.queries.size,0);
 }
});
test('timeout and manual cancellation never present completed results',async()=>{
 const m=mock(),b=new RenderBenchmark(m.gl,{frames:3,timeoutMs:20});b.begin(0);b.end(2);const r=await b.result;assert.equal(r.status,'timeout');assert.equal(m.queries.size,0);
 const c=new RenderBenchmark(m.gl,{frames:3,timeoutMs:100});c.begin(0);c.cancel();assert.equal((await c.result).status,'cancelled');assert.equal(m.queries.size,0);
});

test('pending GPU samples stay bounded and incomplete queries are not a measurement',async()=>{
 const m=mock();m.gl.getQueryParameter=()=>false;
 const b=new RenderBenchmark(m.gl,{frames:14,timeoutMs:20});
 for(let i=0;i<14;i++){b.begin(i*16);b.end(i*16+1);assert.ok(m.queries.size<=8);}
 const r=await b.result;assert.equal(r.status,'complete');assert.equal(r.gpu.status,'unavailable');assert.equal(r.gpu.timing.count,0);assert.equal(m.queries.size,0);
});
