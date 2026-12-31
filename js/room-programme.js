// Original conceptual space discovery prompts; no prescribed room sizes or counts.
// All quantities are explicit client planning inputs, never measured geometry.
import {SECTORS} from './precedent-catalog.js';
import {briefRows,STATUSES,UNITS} from './precedent-intelligence.js';
import {csvCell} from './ifc-schedule.js';
import {parseSchedule} from './layoutgen.js';
const catalog={
 healthcare:[
 ['arrival','arrival','Reception / registration','Public'],['waiting','arrival','Patient waiting','Public'],['triage','triage','Triage assessment','Clinical'],['consult','clinical-rooms','Consultation / examination','Clinical'],['treatment','clinical-rooms','Treatment room','Clinical'],['bed','beds','Patient bedroom','Inpatient'],['critical','critical-care','Critical care room','Inpatient'],['theatre','theatres','Procedure / operating room','Procedures'],['recovery','theatres','Recovery space','Procedures'],['imaging','imaging','Imaging suite','Diagnostics'],['lab','laboratory','Laboratory','Diagnostics'],['pharmacy','pharmacy','Pharmacy','Support'],['sterile','sterile','Sterile processing space','Support'],['isolation','infection','Isolation room','Clinical'],['ward','ward-support','Ward support space','Inpatient'],['sanitary','patient-sanitary','Patient sanitary room','Inpatient'],['family','family','Family consultation / respite','Public'],['staff','staff','Staff rest space','Staff'],['rehab','rehab','Rehabilitation space','Clinical'],['mental','mental-health','Quiet support room','Clinical'],['mortuary','mortuary','Mortuary support space','Support'],['food','food','Food preparation space','Support'],['laundry','laundry','Linen handling','Support'],['waste','waste','Waste holding','Support'],['admin','management','Administration office','Staff'],['plant','maintenance-plant','Plant / engineering room','Services'],['external','external-support','External service area','Site','external']],
 education:[['learning','pedagogy','Learning studio','Teaching'],['class','age','Classroom','Teaching'],['play','outdoor','Outdoor learning area','Site','external'],['entry','safeguard','Controlled reception','Public'],['quiet','quiet','Quiet study room','Learning'],['special','special','Learning support room','Learning'],['wc','sanitary','Sanitary room','Support'],['shared','shared','Shared activity hall','Shared']],
 housing:[['unit','mix','Dwelling type','Residential'],['bed','privacy','Bedroom','Private'],['living','living','Living space','Residential'],['accessible','access','Accessible dwelling type','Residential'],['common','common','Residents gathering space','Shared'],['management','management','Building management room','Support']],
 workplace:[['work','occupancy','Work area','Work'],['focus','focus','Focus room','Work'],['meeting','tenant','Meeting room','Shared'],['reception','arrival','Reception','Public'],['amenity','amenity','Staff break room','Staff'],['tech','tech','IT equipment room','Services'],['store','operation','Storage room','Support']],
 culture:[['gallery','programme','Exhibition gallery','Public'],['storage','collections','Collection storage','Back of house'],['entry','access','Visitor reception','Public'],['loading','loading','Receiving space','Back of house'],['event','events','Event hall','Public'],['studio','light','Workshop studio','Learning'],['support','support','Staff workspace','Support']],
 hospitality:[['guest','rooms','Guest room type','Guest'],['arrival','arrival','Guest reception','Public'],['lounge','experience','Guest lounge','Public'],['food','food','Food preparation room','Support'],['linen','housekeeping','Linen storage','Support'],['wellness','wellness','Wellness room','Guest'],['ops','operations','Operations office','Staff']],
 transport:[['waiting','demand','Passenger waiting','Public'],['transfer','transfer','Transfer concourse','Public'],['assist','inclusive','Assistance point','Public'],['control','operations','Operations control room','Staff'],['queue','queue','Ticketing hall','Public'],['shelter','climate','Covered waiting area','Site','external'],['systems','systems','Systems room','Support']],
 production:[['production','process','Production bay','Operations'],['receiving','goods','Goods receiving bay','Logistics'],['equipment','equipment','Equipment room','Operations'],['hazard','hazard','Controlled process space','Operations'],['staff','staff','Staff welfare room','Staff'],['utilities','utilities','Utility room','Support']],
 sport:[['activity','activity','Activity hall','Sport'],['view','capacity','Spectator area','Public'],['court','courts','Court area','Sport'],['wet','wet','Wet activity area','Sport'],['change','change','Changing room','Support'],['support','support','Equipment store','Support'],['event','events','Event support space','Support']],
 retail:[['shop','mix','Retail unit type','Public'],['arrival','customer','Customer reception','Public'],['display','frontage','Display space','Public'],['goods','service','Stock receiving room','Support'],['food','food','Food service space','Public'],['office','operation','Operations office','Staff']],
 heritage:[['interpret','significance','Interpretation space','Public'],['survey','condition','Survey / conservation workspace','Support'],['existing','retention','Retained room','Existing'],['craft','craft','Craft workshop','Support'],['reuse','use','Adaptive reuse room','Public'],['store','documentation','Archive room','Support']],
 community:[['groups','groups','Group activity room','Community'],['gather','gather','Gathering hall','Public'],['ceremony','ceremony','Ceremonial space','Community'],['shared','shared','Multipurpose room','Community'],['support','support','Support office','Staff'],['arrival','access','Reception','Public']],
 research:[['lab','science','Research workspace','Research'],['equipment','equipment','Instrument room','Research'],['controlled','risk','Controlled research space','Specialist'],['zone','zones','Access transition space','Support'],['flex','flex','Flexible project room','Research'],['collab','collab','Collaboration room','Shared'],['store','support','Support storage','Support']],
 landscape:[['habitat','ecology','Habitat observation area','Site','external'],['water','water','Water landscape area','Site','external'],['path','paths','Pedestrian route area','Site','external'],['activity','program','Outdoor activity space','Site','external'],['plant','plant','Planting area','Site','external'],['amenity','amenity','Visitor amenity area','Site','external'],['store','upkeep','Maintenance store','Support']]
};
export const ROOM_TEMPLATES=Object.freeze(Object.fromEntries(Object.entries(catalog).map(([s,rows])=>[s,Object.freeze(rows.map(([id,ref,name,zone,scope='indoor'])=>Object.freeze({id,sourceId:'sector:'+s+':'+ref,name,zone,scope})))])));
const pairs={
 healthcare:[['arrival','waiting','near',2,'Review arrival and waiting convenience'],['waiting','family','near',1,'Discuss family access'],['staff','waiting','separate',1,'Discuss staff privacy'],['lab','imaging','near',1,'Discuss diagnostic workflows']],
 education:[['class','quiet','separate',2,'Discuss noise sensitivity'],['learning','special','near',1,'Discuss learning support']],
 housing:[['living','bed','separate',1,'Discuss privacy'],['management','common','near',1,'Discuss resident access']],
 workplace:[['work','meeting','near',2,'Discuss team collaboration'],['focus','amenity','separate',2,'Discuss acoustic privacy'],['reception','meeting','near',1,'Discuss visitor access']],
 culture:[['gallery','entry','near',2,'Discuss visitor orientation'],['storage','entry','separate',2,'Discuss collection access']],
 hospitality:[['arrival','lounge','near',2,'Discuss guest arrival'],['guest','linen','separate',1,'Discuss service disruption']],
 transport:[['waiting','queue','near',1,'Discuss passenger convenience'],['control','waiting','separate',1,'Discuss access control']],
 production:[['production','receiving','near',2,'Discuss handling workflow'],['staff','hazard','separate',2,'Discuss specialist review of staff interface']],
 sport:[['activity','change','near',1,'Discuss athlete access'],['view','support','separate',1,'Discuss equipment movement']],
 retail:[['shop','display','near',2,'Discuss display and customer experience'],['goods','arrival','separate',1,'Discuss receiving workflow']],
 heritage:[['interpret','reuse','near',1,'Discuss visitor interpretation'],['craft','store','near',1,'Discuss conservation workflow']],
 community:[['gather','arrival','near',2,'Discuss arrival and wayfinding'],['groups','ceremony','separate',1,'Discuss simultaneous uses']],
 research:[['lab','equipment','near',2,'Discuss research workflow'],['controlled','collab','separate',2,'Discuss specialist access review']],
 landscape:[['activity','amenity','near',1,'Discuss visitor convenience'],['habitat','activity','separate',1,'Discuss ecological disturbance']]
};
export const PAIR_TEMPLATES=Object.freeze(Object.fromEntries(Object.entries(pairs).map(([s,rows])=>[s,Object.freeze(rows.map(([a,b,kind,weight,reason])=>Object.freeze({a,b,kind,weight,reason})))])));
const ids=new Set(SECTORS.map(s=>s.id));
export const MAX_ROOMS=48,MAX_RELATIONS=160,MAX_SKETCH_ROOMS=60;
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&(Object.getPrototypeOf(x)===Object.prototype||Object.getPrototypeOf(x)===null);
const own=(x,k)=>plain(x)&&Object.hasOwn(x,k)?x[k]:undefined;
const safe=(v,max=500)=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f\ufffe\uffff]/g,' ').trim().slice(0,max):'';
function str(v,max,label,optional=false){if(typeof v!=='string'||v.length>max||v!==safe(v,max)||(!optional&&!v))throw Error('Invalid '+label);return v;}
function sector(s){if(!ids.has(s))throw Error('Unknown sector');return s;}
const validNumber=(x,min,max)=>typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max;
const validCount=x=>Number.isInteger(x)&&validNumber(x,1,1000);
const empty=()=>({next:1,rooms:[],relations:[],allowance:null});
export const blankProgramme=()=>({version:1,sector:'healthcare',workspaces:{}});
function snapshot(row){return {id:row.id,title:safe(row.title,150),unit:row.unit,decision:{status:row.decision.status,note:safe(row.decision.note,1000),quantity:row.decision.quantity,basis:safe(row.decision.basis,500)}};}
function readSnapshot(raw){
 if(!plain(raw)||typeof raw.id!=='string'||! /^(common|sector|case|custom):[a-z0-9:-]{1,200}$/.test(raw.id)||!safe(raw.title,150)||!UNITS.includes(raw.unit)||!plain(raw.decision)||!STATUSES.includes(raw.decision.status))return null;
 const d=raw.decision,note=safe(d.note,1000),basis=safe(d.basis,500);
 // Invalid preserved evidence must not look confirmed.
 if(['confirmed','not-needed'].includes(d.status)&&!note)return null;
 return {id:raw.id,title:safe(raw.title,150),unit:raw.unit,decision:{status:d.status,note,quantity:validNumber(d.quantity,0,1e9)&&basis&&d.status!=='not-needed'&&raw.unit!=='—'?d.quantity:null,basis:validNumber(d.quantity,0,1e9)&&basis&&d.status!=='not-needed'&&raw.unit!=='—'?basis:''}};
}
function readRoom(raw,s){
 if(!plain(raw)||!/^room-[1-9]\d{0,8}$/.test(raw.id)||!safe(raw.name,100)||!safe(raw.zone,80)||!['indoor','external'].includes(raw.scope))return null;
 const count=validCount(raw.count)&&safe(raw.countBasis)?raw.count:null;
 const areaBasis=safe(raw.areaBasis);let mode='unknown',area=null,width=null,length=null;
 if(raw.mode==='area'&&validNumber(raw.area,.01,100000)&&areaBasis){mode='area';area=raw.area;}
 if(raw.mode==='dimensions'&&validNumber(raw.width,.31,200)&&validNumber(raw.length,.31,200)&&areaBasis){mode='dimensions';width=raw.width;length=raw.length;}
 // Missing/corrupt linked evidence drops the row rather than silently making it manual.
 const source=readSnapshot(raw.source);if(raw.source!=null&&!source)return null;
 if(source?.id.startsWith('sector:')&&!source.id.startsWith('sector:'+s+':'))return null;
 return {id:raw.id,name:safe(raw.name,100),zone:safe(raw.zone,80),scope:raw.scope,templateId:ROOM_TEMPLATES[s].some(t=>t.id===raw.templateId)?raw.templateId:null,source,count,countBasis:count===null?'':safe(raw.countBasis),mode,area,width,length,areaBasis:mode==='unknown'?'':areaBasis};
}
const pairKey=(a,b)=>[a,b].sort().join('|');
function readRelation(raw,roomIds){
 if(!plain(raw)||!roomIds.has(raw.a)||!roomIds.has(raw.b)||raw.a===raw.b||!['near','separate'].includes(raw.kind)||!Number.isInteger(raw.weight)||raw.weight<1||raw.weight>3||!safe(raw.reason))return null;
 return {a:raw.a,b:raw.b,kind:raw.kind,weight:raw.weight,reason:safe(raw.reason)};
}
export function normalizeProgramme(raw){
 const p=blankProgramme();if(!plain(raw)||raw.version!==1)return p;
 if(ids.has(raw.sector))p.sector=raw.sector;
 for(const s of ids){
  const old=own(raw.workspaces,s);if(!plain(old))continue;
  const w=empty(),seen=new Set(),pairSeen=new Set();
  for(const x of (Array.isArray(old.rooms)?old.rooms.slice(0,MAX_ROOMS):[])){const r=readRoom(x,s);if(r&&!seen.has(r.id)){seen.add(r.id);w.rooms.push(r);w.next=Math.max(w.next,Number(r.id.slice(5))+1);}}
  if(Number.isInteger(old.next)&&old.next>=w.next&&old.next<=1e9)w.next=old.next;
  for(const x of (Array.isArray(old.relations)?old.relations.slice(0,MAX_RELATIONS):[])){const r=readRelation(x,seen);if(!r)continue;const k=pairKey(r.a,r.b);if(!pairSeen.has(k)){pairSeen.add(k);w.relations.push(r);}}
  if(plain(old.allowance)&&validNumber(old.allowance.percent,0,200)&&safe(old.allowance.basis))w.allowance={percent:old.allowance.percent,basis:safe(old.allowance.basis)};
  p.workspaces[s]=w;
 }return p;
}
const edit=(raw,s)=>{sector(s);const p=normalizeProgramme(raw);p.sector=s;return {p,w:p.workspaces[s]??(p.workspaces[s]=empty())};};
const workspace=(raw,s)=>normalizeProgramme(raw).workspaces[sector(s)]??empty();
export const programmeWorkspace=workspace;
function rowFor(brief,s,id){return briefRows(brief,s).find(r=>r.id===id);}
export function addRoom(raw,s,input,brief){
 const {p,w}=edit(raw,s);if(w.rooms.length>=MAX_ROOMS||w.next>=1e9)throw Error('Room type limit reached');
 const name=str(input.name,100,'room name'),zone=str(input.zone,80,'zone');const scope=input.scope??'indoor';if(!['indoor','external'].includes(scope))throw Error('Invalid space scope');
 let source=null;
 if(input.sourceId){const row=rowFor(brief,s,input.sourceId);if(!row||row.decision.status==='not-needed')throw Error('Source requirement is missing or excluded');source=snapshot(row);}
 const t=ROOM_TEMPLATES[s].find(t=>t.id===input.templateId);
 if(input.templateId&&(!t||t.sourceId!==input.sourceId||t.scope!==scope))throw Error('Invalid room template');
 w.rooms.push({id:'room-'+w.next++,name,zone,scope,templateId:t?.id??null,source,count:null,countBasis:'',mode:'unknown',area:null,width:null,length:null,areaBasis:''});return p;
}
function find(w,id){const i=w.rooms.findIndex(r=>r.id===id);if(i<0)throw Error('Unknown room');return i;}
export function updateRoom(raw,s,id,patch){
 const {p,w}=edit(raw,s),i=find(w,id),r={...w.rooms[i]};
 for(const k of ['name','zone','scope','count','countBasis','mode','area','width','length','areaBasis'])if(Object.hasOwn(patch,k))r[k]=patch[k];
 str(r.name,100,'room name');str(r.zone,80,'zone');if(!['indoor','external'].includes(r.scope))throw Error('Invalid space scope');
 if(r.count!==null&&!validCount(r.count))throw Error('Count must be a whole number from 1 to 1000');
 if(r.count!==null)str(r.countBasis,500,'count basis');else r.countBasis='';
 if(!['unknown','area','dimensions'].includes(r.mode))throw Error('Invalid area method');
 if(r.mode==='area'&&!validNumber(r.area,.01,100000))throw Error('Enter a positive area per unit (m²)');
 if(r.mode==='dimensions'&&(!validNumber(r.width,.31,200)||!validNumber(r.length,.31,200)))throw Error('Enter dimensions between 0.31 and 200 m');
 if(r.mode!=='unknown')str(r.areaBasis,500,'area basis');else r.areaBasis='';
 if(r.mode!=='area')r.area=null;if(r.mode!=='dimensions'){r.width=null;r.length=null;}
 if(r.templateId&&ROOM_TEMPLATES[s].find(t=>t.id===r.templateId)?.scope!==r.scope)r.templateId=null;
 w.rooms[i]=r;return p;
}
export function removeRoom(raw,s,id){const {p,w}=edit(raw,s);w.rooms.splice(find(w,id),1);w.relations=w.relations.filter(r=>r.a!==id&&r.b!==id);return p;}
export function sourceState(room,brief,s){
 if(!room.source)return {status:'manual',current:null};
 const row=rowFor(brief,s,room.source.id);if(!row)return {status:'missing',current:null};
 const current=snapshot(row);if(current.decision.status==='not-needed')return {status:'excluded',current};
 return {status:JSON.stringify(current)===JSON.stringify(room.source)?'unchanged':'changed',current};
}
export function refreshRoomSource(raw,s,id,brief){
 const {p,w}=edit(raw,s),i=find(w,id),state=sourceState(w.rooms[i],brief,s);
 if(!['changed','unchanged'].includes(state.status))throw Error('Source missing, excluded or manual; review room separately');
 w.rooms[i].source=state.current;return p;
}
export function addRelation(raw,s,input){
 const {p,w}=edit(raw,s);if(w.relations.length>=MAX_RELATIONS)throw Error('Relationship limit reached');
 const rel=readRelation(input,new Set(w.rooms.map(r=>r.id)));if(!rel||rel.reason!==input.reason)throw Error('Choose two different rooms, a relation, priority and reason');
 if(w.relations.some(r=>pairKey(r.a,r.b)===pairKey(rel.a,rel.b)))throw Error('Relationship already recorded for this pair');
 w.relations.push(rel);return p;
}
export function removeRelation(raw,s,a,b){const {p,w}=edit(raw,s);w.relations=w.relations.filter(r=>pairKey(r.a,r.b)!==pairKey(a,b));return p;}
export function setAllowance(raw,s,percent,basis=''){const {p,w}=edit(raw,s);
 if(percent===null){w.allowance=null;return p;}if(!validNumber(percent,0,200))throw Error('Allowance percentage must be 0–200');w.allowance={percent,basis:str(basis,500,'allowance basis')};return p;}
const unitArea=r=>r.mode==='area'?r.area:r.mode==='dimensions'?r.width*r.length:null;
const totalArea=r=>r.count===null||unitArea(r)===null?null:r.count*unitArea(r);
const rounded=x=>Math.round(x*1e6)/1e6;
export function programmeSummary(raw,s){
 const w=workspace(raw,s),rooms=w.rooms,missing=rooms.filter(r=>totalArea(r)===null).length,complete=rooms.length>0&&missing===0;
 const knownArea=rounded(rooms.reduce((a,r)=>a+(totalArea(r)??0),0)),roomCount=rooms.reduce((a,r)=>a+(r.count??0),0);
 const indoorArea=rounded(rooms.filter(r=>r.scope==='indoor').reduce((a,r)=>a+(totalArea(r)??0),0)),externalArea=rounded(rooms.filter(r=>r.scope==='external').reduce((a,r)=>a+(totalArea(r)??0),0));
 // Never apply a percentage to mixed outdoor/indoor spaces; distinct conceptual subtotals.
 return {types:rooms.length,missing,complete,roomCount,knownArea,indoorArea,externalArea,scenarioArea:complete&&w.allowance&&rooms.every(r=>r.scope==='indoor')?rounded(knownArea*(1+w.allowance.percent/100)):null};
}
export function compareAdjacency(raw,s){
 const w=workspace(raw,s),order=w.rooms.map(r=>r.id),columns=Math.max(1,Math.ceil(Math.sqrt(order.length)));
 const score=ord=>{const pos=new Map(ord.map((id,i)=>[id,[i%columns,Math.floor(i/columns)]]));const relations=w.relations.map(r=>{const a=pos.get(r.a),b=pos.get(r.b),steps=Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1]);return {...r,steps,penalty:r.weight*(r.kind==='near'?Math.max(0,steps-1):Math.max(0,3-steps))};});return {order:[...ord],penalty:relations.reduce((a,r)=>a+r.penalty,0),relations};};
 const baseline=score(order);let improved=baseline,attempts=0;
 if(w.relations.length)for(let pass=0;pass<3&&attempts<800;pass++){let changed=false;for(let a=0;a<order.length&&attempts<800;a++)for(let b=a+1;b<order.length&&attempts<800;b++){const trial=[...improved.order];[trial[a],trial[b]]=[trial[b],trial[a]];const candidate=score(trial);attempts++;if(candidate.penalty<improved.penalty){improved=candidate;changed=true;}}if(!changed||improved.penalty===0)break;}
 return {columns,baseline,improved,attempts,metric:'Weighted grid-cell steps: near ≤ 1, separate ≥ 3. Abstract preferences only; no physical distances or compliance.'};
}
export function suggestedPairs(raw,s){
 const w=workspace(raw,s),result=[];
 for(const t of PAIR_TEMPLATES[s]??[]){const as=w.rooms.filter(r=>r.templateId===t.a),bs=w.rooms.filter(r=>r.templateId===t.b);
 for(const a of as)for(const b of bs)if(!w.relations.some(r=>pairKey(r.a,r.b)===pairKey(a.id,b.id)))result.push({...t,a:a.id,b:b.id});}
 return result.slice(0,MAX_RELATIONS);
}
const limits=['Planning assumptions only; not measured BIM quantities, GFA, a bill of quantities or a regulatory room standard. Avoid overlapping programme scopes.','An adjacency diagram is NOT TO SCALE. No physical distances, clinical safety, egress, accessibility or optimality are implied.','Review source changes, all counts, areas, exclusions and free text before forwarding.'];
export function buildProgrammeJSON(raw,s,brief){const w=workspace(raw,s);return {format:'archistudio-room-programme',version:1,sector:s,summary:programmeSummary(raw,s),allowance:w.allowance,rooms:w.rooms.map(r=>({...r,unitArea:unitArea(r)===null?null:rounded(unitArea(r)),totalArea:totalArea(r)===null?null:rounded(totalArea(r)),sourceState:sourceState(r,brief,s)})),relations:w.relations,adjacency:compareAdjacency(raw,s),limits};}
export function buildProgrammeCSV(raw,s,brief){
 const data=buildProgrammeJSON(raw,s,brief),header=['Room type ID','Name','Zone','Scope','Count (user input)','Count basis','Area method','Width m','Length m','Area per unit m²','Total programmed area m²','Area basis','Source ID','Recorded source decision','Recorded source quantity','Source unit','Recorded source quantity basis','Recorded source note','Current source state','Current source status','Current source quantity','Current source quantity basis','Current source note'];
 return [header,...data.rooms.map(r=>[r.id,r.name,r.zone,r.scope,r.count,r.countBasis,r.mode,r.width,r.length,r.unitArea,r.totalArea,r.areaBasis,r.source?.id,r.source?.decision.status,r.source?.decision.quantity,r.source?.unit,r.source?.decision.basis,r.source?.decision.note,r.sourceState.status,r.sourceState.current?.decision.status,r.sourceState.current?.decision.quantity,r.sourceState.current?.decision.basis,r.sourceState.current?.decision.note])].map(r=>r.map(csvCell).join(',')).join('\r\n')+'\r\n';
}
export function buildProgrammeText(raw,s,brief){
 const d=buildProgrammeJSON(raw,s,brief),names=new Map(d.rooms.map(r=>[r.id,r.name])),v=x=>x===null||x===undefined?'Unknown':x;
 return ['ARCHISTUDIO — CONCEPT ROOM PROGRAMME',s,...limits,'',...d.rooms.map(r=>[r.name+' | '+r.zone+' | '+r.scope,'  Count: '+v(r.count)+' | '+r.countBasis,'  Area per unit: '+v(r.unitArea)+' m² | total: '+v(r.totalArea)+' m² | '+r.areaBasis,'  Source: '+(r.source?.id??'manual')+' | '+r.sourceState.status+' | recorded: '+(r.source?.decision.status??'manual')+' | '+(r.source?.decision.note??'')].join('\n')),'','Known programmed area (indoor): '+d.summary.indoorArea+' m²','Known programmed area (external): '+d.summary.externalArea+' m²','Incomplete room types: '+d.summary.missing,'Extra area scenario (indoor only): '+v(d.summary.scenarioArea)+' m²'+(d.allowance?' | '+d.allowance.percent+'% | '+d.allowance.basis:''),'','RELATIONSHIPS (abstract)','Baseline penalty: '+d.adjacency.baseline.penalty+' | revised: '+d.adjacency.improved.penalty,d.adjacency.metric,...d.adjacency.improved.relations.map(r=>names.get(r.a)+' / '+names.get(r.b)+': '+r.kind+' | '+r.steps+' steps | penalty '+r.penalty+' | '+r.reason)].join('\n')+'\n';
}
const xml=x=>String(x).replace(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g,'�').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
export function buildProgrammeSVG(raw,s){
 const w=workspace(raw,s),cmp=compareAdjacency(raw,s),cols=cmp.columns,rows=Math.max(1,Math.ceil(w.rooms.length/cols)),cw=178,ch=82,margin=28,panel=cols*cw+margin*2,width=panel*2,height=138+rows*ch;
 const names=new Map(w.rooms.map(r=>[r.id,r])),short=(t,n)=>Array.from(t).length>n?Array.from(t).slice(0,n-1).join('')+'…':t;
 const draw=(plan,offset,title)=>{const pos=new Map(plan.order.map((id,i)=>[id,[offset+margin+(i%cols)*cw+cw/2,96+Math.floor(i/cols)*ch]]));
 const edges=plan.relations.map(r=>{const a=pos.get(r.a),b=pos.get(r.b);return '<line x1="'+a[0]+'" y1="'+a[1]+'" x2="'+b[0]+'" y2="'+b[1]+'" stroke="'+(r.penalty?'#b45309':'#27746f')+'" stroke-width="2" '+(r.kind==='separate'?'stroke-dasharray="5 4"':'')+'><title>'+xml(names.get(r.a).name+' / '+names.get(r.b).name+' — '+r.kind+', '+r.steps+' steps, penalty '+r.penalty)+'</title></line>';}).join('');
 const blocks=plan.order.map(id=>{const [x,y]=pos.get(id),r=names.get(id);return '<g><title>'+xml(r.name+' | '+r.zone+' | '+r.scope)+'</title><rect x="'+(x-81)+'" y="'+(y-25)+'" width="162" height="50" rx="6" fill="'+(r.scope==='external'?'#e4f1df':'#edf4f8')+'" stroke="#4b7188"/><text x="'+x+'" y="'+(y-3)+'" text-anchor="middle" font-size="12" font-weight="600">'+xml(short(r.name,23))+'</text><text x="'+x+'" y="'+(y+12)+'" text-anchor="middle" font-size="10" fill="#465c6b">'+xml(short(r.zone,26))+'</text></g>';}).join('');
 return '<text x="'+(offset+margin)+'" y="52" font-size="16" font-weight="600">'+title+' · penalty '+plan.penalty+'</text>'+edges+blocks;};
 return '<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="title desc" viewBox="0 0 '+width+' '+height+'" width="'+width+'" height="'+height+'"><title id="title">ArchiStudio adjacency comparison</title><desc id="desc">Conceptual room-type relationships; not to scale. Solid near, dashed separate. Amber indicates unmet preference.</desc><rect width="100%" height="100%" fill="#fff"/><g font-family="sans-serif" fill="#19354a"><text x="28" y="25" font-size="18" font-weight="700">ROOM RELATIONSHIPS · NOT TO SCALE</text><line x1="'+panel+'" y1="42" x2="'+panel+'" y2="'+(height-36)+'" stroke="#d0dde4"/>'+draw(cmp.baseline,0,'Recorded order')+draw(cmp.improved,panel,'Local alternative')+'<text x="28" y="'+(height-13)+'" font-size="11">Solid: near · dashed: separate · amber: unmet · steps, not metres</text></g></svg>';
}
export function buildSketchSchedule(raw,s,brief){
 const w=workspace(raw,s);if(!w.rooms.length)throw Error('Add room types first');
 const intended=[],labels=new Set();
 for(const r of w.rooms){
  const state=sourceState(r,brief,s);
  if(r.source&&(state.status!=='unchanged'||state.current?.decision.status!=='confirmed'))throw Error('Review and confirm source: '+r.name);
  if(r.scope!=='indoor'||r.mode!=='dimensions'||r.count===null||r.width<=.3||r.width>=100||r.length<=.3||r.length>=100||/passage|corridor|hallway/i.test(r.name)||/^(#|\/\/)/.test(r.name))throw Error('Sketch needs indoor room types, explicit counts and dimensions <100 m; corridors are generated separately: '+r.name);
  if(intended.length+r.count>MAX_SKETCH_ROOMS)throw Error('Sketch handoff limited to '+MAX_SKETCH_ROOMS+' instances');
  for(let i=1;i<=r.count;i++){let name=r.name+(r.count>1?' ['+i+'/'+r.count+']':'');if(labels.has(name))name+=' ('+r.id+')';if(labels.has(name))throw Error('Duplicate generated room name');labels.add(name);intended.push({name,w:r.width,l:r.length});}
 }
 const text=intended.map(r=>r.name+': '+r.w+' x '+r.l).join('\n'),parsed=parseSchedule(text);
 if(parsed.errors.length||JSON.stringify(parsed.rooms)!==JSON.stringify(intended))throw Error('Sketch parser could not preserve every label and dimension');
 return text;
}
