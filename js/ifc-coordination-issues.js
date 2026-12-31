import { validGlobalId } from './ifc-identity.js';
import { csvCell } from './ifc-schedule.js';
export const ISSUE_LIMITS=Object.freeze({count:32,imageBytes:2*1024*1024,totalBytes:32*1024*1024,archiveBytes:36*1024*1024});
export const ISSUE_PRIORITIES=Object.freeze(['Low','Normal','High','Critical']);
export const ISSUE_STATUSES=Object.freeze(['Open','InProgress','Resolved','Closed']);
const text=(v,max)=>String(v??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,'').trim().slice(0,max);
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v);
const safeFile=v=>text(String(v??'').split(/[/\\]/).pop(),240)||'source.ifc';
export function issueFields(fields){
  const out={title:text(fields.title,120),author:text(fields.author,100),assignee:text(fields.assignee,100),notes:text(fields.notes,1800),priority:fields.priority,status:fields.status};
  if(!out.title||!out.author)throw Error('Enter an issue title and reviewer/author.');
  if(!ISSUE_PRIORITIES.includes(out.priority)||!ISSUE_STATUSES.includes(out.status))throw Error('Choose a supported issue priority and status.');
  return out;
}
const magnitude=a=>Math.hypot(...a);
const finiteVector=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite);
export function checkView(view){
  const p=view?.png,c=view?.camera;
  if(!(p instanceof Uint8Array)||p.length<100||p.length>ISSUE_LIMITS.imageBytes||![137,80,78,71,13,10,26,10].every((v,i)=>p[i]===v))throw Error('Valid bounded PNG snapshot required.');
  const dv=new DataView(p.buffer,p.byteOffset,p.byteLength);
  if(dv.getUint32(8)!==13||dv.getUint32(12)!==0x49484452||dv.getUint32(16)!==768||dv.getUint32(20)!==768)throw Error('Expected square 768 px viewpoint PNG.');
  if(!finiteVector(c?.location)||!finiteVector(c.direction)||!finiteVector(c.up)||!Number.isFinite(c.horizontalFov)||c.horizontalFov<45||c.horizontalFov>60||Math.abs(magnitude(c.direction)-1)>1e-5||Math.abs(magnitude(c.up)-1)>1e-5||Math.abs(c.direction.reduce((sum,n,i)=>sum+n*c.up[i],0))>1e-5)throw Error('Invalid BCF perspective camera.');
  if(!uuid(view.guid))throw Error('Invalid viewpoint UUID.');
}
export function issueCanLink(row,side){
  return ['prior','current'].includes(side)&&!!row?.[side]?.shape&&validGlobalId(row.guid)&&row.status!=='identity unresolved';
}
export function createIssue(report,row,side,fields,capture=null,now=new Date()){
  if(!report.rows.includes(row)||!['prior','current'].includes(side)||!row[side])throw Error('Choose the observed source side of a comparison row.');
  if(!hash(report.prior.sha256)||!hash(report.current.sha256))throw Error('Report is missing source SHA-256 fingerprints.');
  const f=issueFields(fields);
  let view=null;
  if(capture){
    if(!issueCanLink(row,side))throw Error('Ambiguous identity or missing geometry cannot create a BCF viewpoint.');
    view={guid:crypto.randomUUID(),camera:structuredClone(capture.camera),png:new Uint8Array(capture.png),width:capture.width,height:capture.height};checkView(view);
  }
  const source={};for(const s of ['prior','current'])source[s]={filename:safeFile(report[s].source),sha256:report[s].sha256,schema:report[s].schema};
  const evidence={guid:row.guid,status:row.status,flags:[...row.flags],unassessed:[...row.unassessed],prior:row.prior?{stepId:row.prior.stepId,type:row.prior.type,name:row.prior.name}:null,current:row.current?{stepId:row.current.stepId,type:row.current.type,name:row.current.name}:null,sharedFrame:report.settings.sharedFrame,toleranceMm:report.settings.toleranceMm};
  return {guid:crypto.randomUUID(),...f,creationAuthor:f.author,created:now.toISOString(),modified:null,source,side,evidence,view};
}
export function updateIssue(issue,fields,now=new Date()){
  return {...issue,...issueFields(fields),modified:now.toISOString()};
}
export function assertIssueBudget(issues){
  if(issues.length>ISSUE_LIMITS.count)throw Error('Issue register is limited to 32 topics.');
  let bytes=0;const ids=new Set();
  for(const issue of issues){if(!uuid(issue.guid)||ids.has(issue.guid))throw Error('Invalid or duplicate issue UUID.');ids.add(issue.guid);issueFields(issue);
    if(issue.view){checkView(issue.view);bytes+=issue.view.png.length;if(bytes>ISSUE_LIMITS.totalBytes)throw Error('Issue snapshots exceed the 32 MiB session budget. Export and start a smaller register.');}
  }
  return bytes;
}
export function issueJSON(issues){
  assertIssueBudget(issues);
  return JSON.stringify({version:1,scope:'Session coordination issue register; image bytes omitted; BCF export contains eligible viewpoints and PNGs. Not a BCF import format.',issues:issues.map(({view,...i})=>({...i,view:view?{guid:view.guid,camera:view.camera,width:view.width,height:view.height,pngBytes:view.png.length}:null}))},null,2);
}
export function issueCSV(issues){
  assertIssueBudget(issues);
  const rows=[['Issue UUID','Title','Status','Priority','Created','Reviewer','Assignee','Notes','Source side','GlobalId','Observation','Indicators','Not assessed','Prior file','Prior SHA-256','Current file','Current SHA-256','BCF viewpoint']];
  for(const i of issues)rows.push([i.guid,i.title,i.status,i.priority,i.created,i.author,i.assignee,i.notes,i.side,i.evidence.guid,i.evidence.status,i.evidence.flags.join('; '),i.evidence.unassessed.join('; '),i.source.prior.filename,i.source.prior.sha256,i.source.current.filename,i.source.current.sha256,i.view?'Yes':'No']);
  return rows.map(r=>r.map(csvCell).join(',')).join('\r\n')+'\r\n';
}
// XML 1.0: replace unpaired surrogate / forbidden code point; escape all XML
// metacharacters. Topic folder/file names are fixed or generated UUIDs only.
export function xml(v){
  return Array.from(String(v??''),ch=>{const n=ch.codePointAt(0);return n===9||n===10||n===13||(n>=0x20&&n<=0xd7ff)||(n>=0xe000&&n<=0xfffd)||(n>=0x10000&&n<=0x10ffff)?ch:'\ufffd';}).join('').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
}
export const tag=(name,value)=>'<'+name+'>'+xml(value)+'</'+name+'>';
const declaration='<?xml version="1.0" encoding="UTF-8"?>\n';
export const vectorTag=(name,value)=>'<'+name+'>'+['X','Y','Z'].map((s,i)=>tag(s,value[i])).join('')+'</'+name+'>';
function description(i){
  const e=i.evidence;
  return [i.notes,'Source viewpoint: '+i.side+' — '+i.source[i.side].filename,'IFC GlobalId: '+e.guid,'Observation: '+e.status,'Indicators: '+(e.flags.join('; ')||'none flagged'),'Unassessed: '+(e.unassessed.join('; ')||'none listed'),'Prior: '+i.source.prior.filename+' SHA-256 '+i.source.prior.sha256,'Current: '+i.source.current.filename+' SHA-256 '+i.source.current.sha256,'Common coordinate frame confirmed: '+(e.sharedFrame?'yes':'no')+'; bounds tolerance '+e.toleranceMm+' mm.','Screening indicators, not exact equivalence or confirmed additions/deletions. Open the indicated source revision.'].filter(Boolean).join('\n');
}
export function bcfEntries(issues){
  assertIssueBudget(issues);
  const included=issues.filter(i=>i.view);if(!included.length)throw Error('No issue has an eligible captured BCF viewpoint. Export JSON or CSV for text-only issues.');
  const entries=[{name:'bcf.version',data:declaration+'<Version VersionId="2.1"><DetailedVersion>2.1</DetailedVersion></Version>'}];
  for(const i of included){
    if(!validGlobalId(i.evidence.guid)||i.evidence.status==='identity unresolved'||!i.evidence[i.side]||!hash(i.source[i.side].sha256))throw Error('BCF issue source identity is unresolved.');
    const v=i.view,c=v.camera,folder=i.guid+'/';
    // File remains external; do not invent URI, source model or project GUID.
    const header='<Header><File isExternal="true">'+tag('Filename',safeFile(i.source[i.side].filename))+'</File></Header>';
    const topic='<Topic Guid="'+xml(i.guid)+'" TopicType="Issue" TopicStatus="'+xml(i.status)+'">'+tag('Title',i.title)+tag('Priority',i.priority)+tag('CreationDate',i.created)+tag('CreationAuthor',i.creationAuthor)+(i.modified?tag('ModifiedDate',i.modified)+tag('ModifiedAuthor',i.author):'')+(i.assignee?tag('AssignedTo',i.assignee):'')+tag('Description',description(i))+'</Topic>';
    const viewpoints='<Viewpoints Guid="'+xml(v.guid)+'">'+tag('Viewpoint','viewpoint.bcfv')+tag('Snapshot','snapshot.png')+tag('Index',0)+'</Viewpoints>';
    const view=declaration+'<VisualizationInfo Guid="'+xml(v.guid)+'"><Components><Selection><Component IfcGuid="'+xml(i.evidence.guid)+'"/></Selection><Visibility DefaultVisibility="true"/></Components><PerspectiveCamera>'+vectorTag('CameraViewPoint',c.location)+vectorTag('CameraDirection',c.direction)+vectorTag('CameraUpVector',c.up)+tag('FieldOfView',c.horizontalFov)+'</PerspectiveCamera></VisualizationInfo>';
    entries.push({name:folder+'markup.bcf',data:declaration+'<Markup>'+header+topic+viewpoints+'</Markup>'},{name:folder+'viewpoint.bcfv',data:view},{name:folder+'snapshot.png',data:v.png});
  }
  return {entries,included:included.length,omitted:issues.length-included.length};
}
// Store-only ZIP32 (no compression/dependency, no extraction). UTF-8 names;
// generated names constrained to safe paths; CRC32 and central directory.
const crcTable=Uint32Array.from({length:256},(_,n)=>{let c=n;for(let i=0;i<8;i++)c=(c&1)?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
export function crc32(bytes){let c=0xffffffff;for(const b of bytes)c=crcTable[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
const enc=new TextEncoder();
export function storeBCFZip(entries){
  if(!entries.length||entries.length>1+3*ISSUE_LIMITS.count)throw Error('Invalid BCF archive entry count.');
  const files=[],seen=new Set();let offset=0,centralSize=0;
  for(const e of entries){
    if(typeof e.name!=='string'||!(e.name==='bcf.version'||/^[a-f0-9-]{36}\/(markup\.bcf|viewpoint\.bcfv|snapshot\.png)$/i.test(e.name))||seen.has(e.name))throw Error('Unsafe or duplicate BCF archive path.');
    seen.add(e.name);const name=enc.encode(e.name),data=typeof e.data==='string'?enc.encode(e.data):e.data;if(!(data instanceof Uint8Array))throw Error('Invalid archive data.');
    const crc=crc32(data),start=offset;offset+=30+name.length+data.length;centralSize+=46+name.length;
    if(offset+centralSize+22>ISSUE_LIMITS.archiveBytes)throw Error('BCF archive exceeds local byte budget.');
    files.push({name,data,crc,start});
  }
  const out=new Uint8Array(offset+centralSize+22),dv=new DataView(out.buffer),u16=(i,v)=>dv.setUint16(i,v,true),u32=(i,v)=>dv.setUint32(i,v,true);
  let at=0;
  for(const f of files){u32(at,0x04034b50);u16(at+4,20);u16(at+6,0x0800);u16(at+8,0);u16(at+12,0x21);u32(at+14,f.crc);u32(at+18,f.data.length);u32(at+22,f.data.length);u16(at+26,f.name.length);out.set(f.name,at+30);out.set(f.data,at+30+f.name.length);at+=30+f.name.length+f.data.length;}
  for(const f of files){u32(at,0x02014b50);u16(at+4,20);u16(at+6,20);u16(at+8,0x0800);u16(at+10,0);u16(at+14,0x21);u32(at+16,f.crc);u32(at+20,f.data.length);u32(at+24,f.data.length);u16(at+28,f.name.length);u32(at+42,f.start);out.set(f.name,at+46);at+=46+f.name.length;}
  u32(at,0x06054b50);u16(at+8,files.length);u16(at+10,files.length);u32(at+12,centralSize);u32(at+16,offset);
  return out;
}
export function buildBCF(issues){const {entries,included,omitted}=bcfEntries(issues);return {bytes:storeBCFZip(entries),included,omitted};}
