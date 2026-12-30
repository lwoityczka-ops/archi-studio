import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PRESENTATION_DEFAULTS,VIEW_PRESETS,boundsUnion,translatedBounds,buildExplosionLayout,explosionOffset,sectionDefinition,pointKept,clippedBounds,frameBounds,captureDimensions} from '../js/ifc-presentation.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const box=(lo,hi)=>({min:lo,max:hi});
const parts=[{storeyId:20,bounds:box([0,3,0],[4,6,2])},{storeyId:10,bounds:box([0,0,0],[4,3,2])},{storeyId:null,bounds:box([-1,-1,-1],[0,0,0])}];
const layout=buildExplosionLayout(parts);
assert.deepEqual(layout.order,[10,20]);assert.equal(explosionOffset(layout,10,100),0);assert.equal(explosionOffset(layout,null,100),0);
near(explosionOffset(layout,20,50),layout.maxStep/2);
assert.deepEqual(translatedBounds(parts[0].bounds,3),box([0,6,0],[4,9,2]));
assert.deepEqual(parts[0].bounds,box([0,3,0],[4,6,2]));
assert.equal(buildExplosionLayout(parts.slice(0,1)).maxStep,0);
assert.ok(buildExplosionLayout(Array.from({length:5000},(_,i)=>({storeyId:i+1,bounds:box([0,i*10,0],[1,i*10+1,1])}))).maxStep*4999<=1000.000001);
const whole=boundsUnion(parts.map(p=>p.bounds));assert.deepEqual(whole,box([-1,-1,-1],[4,6,2]));
assert.equal(boundsUnion([null]),null);assert.equal(sectionDefinition(whole,'off',50,'lower'),null);
for(const [axis,i] of [['x',0],['y',1],['z',2]]){
  const cut=sectionDefinition(whole,axis,50,'lower'),upper=sectionDefinition(whole,axis,50,'upper');
  near(cut.cut,(whole.min[i]+whole.max[i])/2);assert.equal(cut.constant,-upper.constant);
  assert.equal(cut.normal[i],-1);assert.equal(upper.normal[i],1);
  assert.ok(pointKept(whole.min,cut));assert.ok(!pointKept(whole.max,cut));
  assert.ok(pointKept(whole.max,upper));assert.ok(!pointKept(whole.min,upper));
  near(clippedBounds(whole,cut).max[i],cut.cut);near(clippedBounds(whole,upper).min[i],upper.cut);
}
assert.equal(clippedBounds(parts[0].bounds,sectionDefinition(whole,'y',10,'lower')),null);
for(const [key,preset] of Object.entries(VIEW_PRESETS)){
  const f=frameBounds(whole,preset,1.6);assert.ok(f.distance>0&&f.halfHeight>0);near(Math.hypot(...f.direction),1);
  if(key!=='perspective')assert.ok(preset.orthographic);
}
const front=frameBounds(box([-2,-1,-.5],[2,1,.5]),VIEW_PRESETS.front,2);near(front.halfHeight,1/.85);
const top=frameBounds(box([-2,-1,-.5],[2,1,.5]),VIEW_PRESETS.top,2);near(top.halfHeight,1/.85);
assert.deepEqual(captureDimensions(800,500),{width:1600,height:1000});
for(const size of [captureDimensions(5000,4000),captureDimensions(400,2500),captureDimensions(1000,1000,1024)])assert.ok(size.width*size.height<=3686400&&Math.max(size.width,size.height)<=2560);
assert.throws(()=>captureDimensions(0,10),/size unavailable/);assert.equal(PRESENTATION_DEFAULTS.axis,'off');
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8'),ui=readFileSync(new URL('../js/ifc-viewer.js',import.meta.url),'utf8');
for(const id of ['ifcPresentationPanel','ifcPresentationFields','ifcSectionAxis','ifcSectionPosition','ifcSectionSide','ifcExplode','ifcViewPreset','ifcRenderStyle','btnIFCResetPresentation','btnIFCViewPNG']){assert.ok(html.includes(`id="${id}"`));assert.ok(ui.includes(`$('${id}')`));}
assert.match(ui,/pointKept\(h.point.toArray\(\),this.section\)/);
console.log('IFC presentation math passed: storey ordering/offsets and bounds, three clipping axes/sides, framing and capture caps.');
