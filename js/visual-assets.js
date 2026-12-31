// Original small parametric styling library. No brands, external assets or
// BIM semantics; each item is a detached illustrative mesh group.
import * as THREE from '../lib/three.module.min.js';
import {ASSETS} from './visual-scene.js';
const COLORS={
 linen:[0xc3b7a4,.93],cream:[0xe0d5c2,.91],sage:[0x728275,.92],earth:[0x9b6249,.9],charcoal:[0x303a3a,.7],oak:[0xa77d50,.48],
 walnut:[0x65412d,.5],dark:[0x242a29,.46],metal:[0x76756a,.35,.78],rug:[0xb9b0a0,.98],stripe:[0xa09786,.97],
 pot:[0xc4ae93,.7],concrete:[0xa59b8a,.85],soil:[0x4e4231,1],leaf1:[0x466849,.74],leaf2:[0x6d8654,.68],leaf3:[0x314b37,.77],bark:[0x796347,.85],shade:[0xe5d6b5,.85]};
function material(key,cache){if(!cache.has(key)){const [color,roughness,metalness=0]=COLORS[key];cache.set(key,new THREE.MeshStandardMaterial({name:'Staging '+key,color,roughness,metalness}));}return cache.get(key);}
function rounded(w,h,d,r){
 r=Math.max(.001,Math.min(r,w*.24,h*.24,d*.24));const x=w/2-r,y=h/2-r,shape=new THREE.Shape();
 shape.moveTo(-x,-y);shape.lineTo(x,-y);shape.lineTo(x,y);shape.lineTo(-x,y);shape.closePath();
 const g=new THREE.ExtrudeGeometry(shape,{depth:d-2*r,bevelEnabled:true,bevelSize:r,bevelThickness:r,bevelSegments:3,steps:1,curveSegments:1});
 g.translate(0,0,-(d-2*r)/2);return g;
}
function mesh(g,m,x,y,z,label,assembly){const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.name=label;o.castShadow=o.receiveShadow=true;o.userData={visualOnly:true,asset:assembly};return o;}
function create(asset,cache){
 const grp=new THREE.Group();grp.name='Staging · '+ASSETS[asset].label;grp.userData={visualOnly:true,asset};
 const mk=(g,key,x,y,z,label)=>{const m=mesh(g,material(key,cache),x,y,z,label,asset);grp.add(m);return m;};
 const box=(w,h,d,x,y,z,key,r=.01,label='Detail')=>mk(rounded(w,h,d,r),key,x,y,z,label);
 const cyl=(rt,rb,h,x,y,z,key,label='Detail')=>mk(new THREE.CylinderGeometry(rt,rb,h,20,1),key,x,y,z,label);
 const ball=(w,h,d,x,y,z,key,label='Foliage')=>{const o=mk(new THREE.SphereGeometry(1,16,10),key,x,y,z,label);o.scale.set(w/2,h/2,d/2);return o;};
 const legs=(w,d,h,key='oak')=>{for(const x of [-w/2,w/2])for(const z of [-d/2,d/2])cyl(.028,.02,h,x,h/2,z,key,'Leg');};
 if(asset==='sofa'||asset==='chair'){
  const sofa=asset==='sofa',w=sofa?2.35:.86,d=sofa?.96:.86,seat=sofa?'linen':'sage';
  legs(w-.27,d-.23,.13,'walnut');
  box(w,.28,d,0,.28,0,seat,.085,'Upholstered base');
  box(w-.1,.51,.2,0,.58,-d*.38,seat,.075,'Back');
  for(const side of [-1,1])box(.16,.43,d-.1,side*(w/2-.08),.46,0,seat,.055,'Arm');
  const n=sofa?3:1,available=w-.36;for(let i=0;i<n;i++){
   const x=(i-(n-1)/2)*available/n;
   box(available/n-.028,.16,d-.25,x,.46,.025,'cream',.065,'Seat cushion');
   const b=box(available/n-.035,.36,.15,x,.68,-d*.27,seat,.055,'Back cushion');b.rotation.x=-.12;
  }
  if(sofa){for(const [x,key,angle] of [[-.75,'earth',-.14],[.72,'sage',.16]]){const q=box(.42,.39,.17,x,.68,-.21,key,.066,'Accent pillow');q.rotation.z=angle;}}
 }else if(asset==='coffee'||asset==='dining'||asset==='bench'||asset==='console'){
  const [w,d,h]=ASSETS[asset].size;const k=asset==='console'?'walnut':'oak',th=asset==='console'?.37:.075;
  if(asset==='coffee'){
   box(w,.065,d,0,h-.035,0,'oak',.03,'Rounded timber top');
   for(const x of [-.36,.36])box(.11,h-.07,.43,x,(h-.07)/2,0,'walnut',.025,'Sled support');
  }else if(asset==='console'){
   legs(w-.25,d-.16,.18,'dark');
   box(w,th,d,0,.19+th/2,0,k,.014,'Console carcass');
   for(const x of [-w/3,0,w/3]){box(w/3-.022,th-.045,.028,x,.19+th/2,d/2+.008,k,.008,'Door');box(.09,.016,.015,x,.19+th/2+.09,d/2+.025,'metal',.003,'Pull');}
   box(w,.04,d,0,.59,0,'oak',.01,'Top');
  }else{
   box(w,th,d,0,h-th/2,0,k,.028,'Timber surface');legs(w-.26,d-.19,h-th,'walnut');
   if(asset==='bench')box(w-.23,.045,.075,0,.19,0,'walnut',.008,'Brace');
  }
 }else if(asset==='diningChair'){
  legs(.36,.39,.43,'walnut');box(.47,.085,.48,0,.465,0,'linen',.03,'Seat');
  for(const x of [-.19,.19])cyl(.022,.022,.36,x,.64,-.20,'walnut','Back pole');
  box(.46,.22,.08,0,.735,-.19,'oak',.023,'Curved-back proxy');
 }else if(asset==='rug'){
  box(2.8,.016,2.1,0,.011,0,'rug',.003,'Woven rug');
  for(const side of [-1,1])box(.035,.004,2.02,side*1.32,.02,0,'stripe',.001,'Woven border');
 }else if(asset==='plant'||asset==='tree'||asset==='planter'){
  const tree=asset==='tree',trough=asset==='planter';
  if(trough){box(1.7,.32,.65,0,.16,0,'concrete',.025,'Planter');box(1.59,.025,.55,0,.333,0,'soil',.004,'Soil');
   for(let i=0;i<7;i++){const x=(i-3)*.21;for(let j=0;j<3;j++){const leaf=ball(.12,.43,.07,x+.04*(j-1),.46,.05*(j-1),['leaf1','leaf2','leaf3'][j]);leaf.rotation.z=(j-1)*.48;}}
  }else{
   if(!tree){cyl(.245,.17,.33,0,.165,0,'pot','Ceramic pot');cyl(.22,.22,.018,0,.337,0,'soil','Soil');}
   else {cyl(.21,.29,.11,0,.055,0,'soil','Illustrative planting base');}
   const offset=tree?.02:.33,height=tree?2.03:.65;
   cyl(tree?.061:.016,tree?.087:.025,height,0,offset+height/2,0,'bark','Stem');
   const count=tree?13:9;
   for(let i=0;i<count;i++){const a=i*2.399963,ring=tree?(i%3)*.22+.27:.13+(i%3)*.055,y=offset+height*(.68+(i%4)*.1);
    const q=ball(tree?1.05:.24,tree?.9:.5,tree?.81:.095,Math.cos(a)*ring,y,Math.sin(a)*ring,['leaf1','leaf2','leaf3'][i%3]);
    q.rotation.y=a;q.rotation.z=tree?0:Math.sin(a)*.55;
   }
   if(tree)ball(.94,1.03,.89,0,2.67,0,'leaf2','Crown');
  }
 }else if(asset==='pendant'){
  cyl(.21,.23,.27,0,.135,0,'shade','Shade');cyl(.027,.027,.08,0,.31,0,'metal','Stem');
 }
 return grp;
}
export function buildStaging(objects){
 const root=new THREE.Group(),cache=new Map();root.name='Presentation staging only';root.userData={visualOnly:true};
 for(const [index,o] of objects.entries()){
  const group=create(o.asset,cache);group.name='Visual '+(index+1)+' · '+ASSETS[o.asset].label;
  group.userData={visualOnly:true,asset:o.asset,visualIndex:index+1};
  group.position.set(o.x,o.z,-o.y);group.rotation.y=o.rotation*Math.PI/180;group.scale.setScalar(o.scale);root.add(group);
 }
 return root;
}
export function disposeStaging(root){const geo=new Set(),mats=new Set();root?.traverse(o=>{if(o.geometry)geo.add(o.geometry);if(o.material)mats.add(o.material);});for(const g of geo)g.dispose();for(const m of mats)m.dispose();}
