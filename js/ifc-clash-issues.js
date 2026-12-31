import {validGlobalId} from './ifc-identity.js';
import {csvCell} from './ifc-schedule.js';
import {ISSUE_LIMITS,ISSUE_PRIORITIES,ISSUE_STATUSES,issueFields,checkView,xml,tag,vectorTag,storeBCFZip,crc32} from './ifc-coordination-issues.js';
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i,HASH=/^[a-f0-9]{64}$/i;
const kinds=['surface contact / intersection','surface clearance candidate','possible containment (bounds only)'];
const clean=(v,n=240)=>String(v??'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,n);
const iso=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T/.test(v)&&Number.isFinite(Date.parse(v))?new Date(v).toISOString():null;
const safeSource=s=>({filename:clean(String(s.filename).split(/[/\\]/).pop()),sha256:s.sha256,schema:clean(s.schema,30)});
export const BACKUP_LIMIT=46*1024*1024;
const unsigned=(v,n)=>Number.isSafeInteger(v)&&v>=0&&v<=n;
const sourceOK=s=>s&&typeof s.filename==='string'&&s.filename.length<=240&&HASH.test(s.sha256)&&['IFC2X3','IFC4','IFC4X3','IFC4X3_ADD2'].includes(s.schema);
const guidList=v=>Array.isArray(v)&&v.length<=64&&v.every(validGlobalId)&&new Set(v).size===v.length;
function canonicalPair(f,source,elements){
  if(!f||!kinds.includes(f.kind)||!Number.isFinite(f.clearanceMm)||f.clearanceMm<1||f.clearanceMm>500)throw Error('Invalid archived finding.');
  if(!sourceOK(source)||!HASH.test(source.sha256))throw Error('Missing source fingerprint.');
  if(f.kind==='possible containment (bounds only)'?f.distanceMm!==null:!Number.isFinite(f.distanceMm)||f.distanceMm<0||f.distanceMm>f.clearanceMm+.001)throw Error('Invalid surface distance.');
  if(f.kind==='surface contact / intersection'&&f.distanceMm!==0)throw Error('Invalid contact distance.');
  const sides=[f.a,f.b].map(x=>{
    const actual=elements.get(x?.stepId);
    if(!actual||actual.guid!==(x.guid??null)&&!(actual.guid==null&&x.guid==null))throw Error('Issue element does not match loaded source IFC.');
    return {stepId:actual.id,guid:actual.guid||null,type:clean(actual.type),name:clean(actual.name),uniqueGuid:actual.uniqueGuid===true};
  });
  if(sides[0].stepId>=sides[1].stepId)throw Error('Invalid issue element pair.');
  return {a:sides[0],b:sides[1],kind:f.kind,distanceMm:f.distanceMm,clearanceMm:f.clearanceMm};
}
export function linkFinding(f,source,elements,clearanceMm){return canonicalPair({...f,clearanceMm},source,elements);}
export function pairCanCapture(pair){return !!pair&&[pair.a,pair.b].every(e=>e.uniqueGuid&&validGlobalId(e.guid))&&pair.a.guid!==pair.b.guid;}
export const pairIds=pair=>pair?[pair.a.stepId,pair.b.stepId]:[];
export function matchesImported(issue,pair){return !!issue?.imported&&pairCanCapture(pair)&&issue.requestedIds.length===2&&issue.requestedIds.every(id=>[pair.a.guid,pair.b.guid].includes(id));}
export function makeClashIssue(fields,pair,capture=null,original=null,now=new Date()){
  const f=issueFields(fields);
  let view=null;
  if(capture){if(!pairCanCapture(pair))throw Error('Both unique component GlobalIds are required.');view={guid:crypto.randomUUID(),camera:structuredClone(capture.camera),png:new Uint8Array(capture.png),width:768,height:768};checkView(view);}
  if(original){if(!matchesImported(original,pair))throw Error('Imported component selection does not match this pair.');return {...original,...f,pair,view,modified:now.toISOString()};}
  return {guid:crypto.randomUUID(),...f,creationAuthor:f.author,created:now.toISOString(),modified:null,imported:false,requestedIds:[],originalStatus:'',pair,view};
}
export function modifyClashIssue(issue,fields,now=new Date()){return {...issue,...issueFields(fields),modified:now.toISOString()};}
export function assertClashIssueBudget(issues){
  if(!Array.isArray(issues)||issues.length>ISSUE_LIMITS.count)throw Error('Limit: 32 coordination issues.');
  let bytes=0;const seen=new Set();
  for(const i of issues){if(!UUID.test(i.guid)||seen.has(i.guid.toLowerCase()))throw Error('Duplicate or invalid topic UUID.');seen.add(i.guid.toLowerCase());issueFields(i);
    if(i.view){if(!pairCanCapture(i.pair))throw Error('Viewpoint requires two unique source components.');checkView(i.view);bytes+=i.view.png.length;}
    if(bytes>ISSUE_LIMITS.totalBytes)throw Error('Snapshot budget exceeded (32 MiB).');
  }
}
function encode64(bytes){let str='';for(let i=0;i<bytes.length;i+=8192)str+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(str);}
function decode64(s){if(typeof s!=='string'||s.length>Math.ceil(ISSUE_LIMITS.imageBytes/3)*4||(s.length%4!==0||!/^[A-Za-z0-9+/]*={0,2}$/.test(s)))throw Error('Invalid snapshot encoding.');return Uint8Array.from(atob(s),c=>c.charCodeAt(0));}
function checkPngChunks(p){
  const d=new DataView(p.buffer,p.byteOffset,p.byteLength);let at=8,idat=false,ended=false,count=0;
  while(at+12<=p.length&&++count<=4096){const n=d.getUint32(at),end=at+12+n;if(end>p.length)throw Error('Truncated snapshot.');const type=d.getUint32(at+4);
    if(d.getUint32(at+8+n)!==crc32(p.subarray(at+4,at+8+n)))throw Error('Invalid PNG checksum.');
    if(type===0x49444154)idat=true;
    if(type===0x49454e44){if(n!==0||end!==p.length)throw Error('Invalid PNG ending.');ended=true;break;}at=end;
  }
  if(!idat||!ended)throw Error('Incomplete PNG snapshot.');
}
export function backupClashIssues(source,issues){
  if(!sourceOK(source))throw Error('Load original source IFC.');
  assertClashIssueBudget(issues);
  const json=JSON.stringify({format:'archistudio-clash-coordination',version:1,source:safeSource(source),issues:issues.map(i=>({...i,view:i.view?{...i.view,png:encode64(i.view.png)}:null}))},null,2);
  if(json.length>BACKUP_LIMIT)throw Error('Backup exceeds local budget.');return json;
}
export function restoreClashIssues(json,source,elements){
  if(typeof json!=='string'||json.length>BACKUP_LIMIT)throw Error('Backup exceeds local budget.');
  let b;try{b=JSON.parse(json);}catch{throw Error('Invalid coordination JSON.');}
  if(b?.format!=='archistudio-clash-coordination'||b.version!==1||!sourceOK(b.source)||b.source.sha256!==source?.sha256||b.source.schema!==source.schema)throw Error('Backup requires the identical IFC source bytes and supported format.');
  if(!Array.isArray(b.issues)||b.issues.length>ISSUE_LIMITS.count)throw Error('Invalid issue count.');
  const issues=b.issues.map(i=>{
    if(!i||!UUID.test(i.guid)||typeof i.imported!=='boolean'||!guidList(i.requestedIds)||(!i.imported&&i.requestedIds.length)||!iso(i.created)||i.modified!==null&&!iso(i.modified)||!clean(i.creationAuthor,100))throw Error('Invalid archived issue metadata.');
    const pair=i.pair?canonicalPair(i.pair,source,elements):null;
    if(!pair&&!i.imported)throw Error('Unlinked native issue.');
    if(pair&&i.imported&&!matchesImported(i,pair))throw Error('Imported component identity mismatch.');
    let view=null;
    if(i.view){const v=i.view;view={guid:v.guid,camera:{location:v.camera?.location,direction:v.camera?.direction,up:v.camera?.up,horizontalFov:v.camera?.horizontalFov},width:v.width,height:v.height,png:decode64(v.png)};if(v.width!==768||v.height!==768)throw Error('Unexpected viewpoint size.');checkView(view);checkPngChunks(view.png);}
    return {guid:i.guid.toLowerCase(),...issueFields(i),creationAuthor:clean(i.creationAuthor,100),created:iso(i.created),modified:i.modified?iso(i.modified):null,imported:i.imported,requestedIds:[...i.requestedIds],originalStatus:clean(i.originalStatus,100),pair,view};
  });
  assertClashIssueBudget(issues);return issues;
}
export function clashCSV(report){
  const rows=[['Source file','SHA-256','Threshold mm','Class A','Class B','Coverage complete','Element A STEP','Element A GlobalId','Element A class','Element A name','Element B STEP','Element B GlobalId','Element B class','Element B name','Finding','Surface distance mm']];
  for(const f of report.findings)rows.push([report.source.filename,report.source.sha256,report.settings.clearanceMm,report.settings.classA,report.settings.classB,report.coverage.complete,f.a.stepId,f.a.guid,f.a.type,f.a.name,f.b.stepId,f.b.guid,f.b.type,f.b.name,f.kind,f.distanceMm]);
  return rows.map(r=>r.map(csvCell).join(',')).join('\r\n')+'\r\n';
}
export function clashIssueCSV(source,issues){
  assertClashIssueBudget(issues);
  const rows=[['Source file','SHA-256','Issue UUID','Title','Status','Priority','Reviewer','Assignee','Notes','Imported','Original status','Requested GlobalIds','Linked A STEP','Linked B STEP','Linked A GlobalId','Linked B GlobalId','Finding','Threshold mm','Surface distance mm','Captured']];
  for(const i of issues)rows.push([source.filename,source.sha256,i.guid,i.title,i.status,i.priority,i.author,i.assignee,i.notes,i.imported,i.originalStatus,i.requestedIds.join('; '),i.pair?.a.stepId,i.pair?.b.stepId,i.pair?.a.guid,i.pair?.b.guid,i.pair?.kind,i.pair?.clearanceMm,i.pair?.distanceMm,!!i.view]);
  return rows.map(r=>r.map(csvCell).join(',')).join('\r\n')+'\r\n';
}
const decl='<?xml version="1.0" encoding="UTF-8"?>\n';
export function exportClashBCF(source,issues){
  if(!sourceOK(source))throw Error('Missing exact source IFC.');
  assertClashIssueBudget(issues);const ready=issues.filter(i=>i.view&&pairCanCapture(i.pair));if(!ready.length)throw Error('No geometry-linked captured issue.');
  const entries=[{name:'bcf.version',data:decl+'<Version VersionId="2.1"><DetailedVersion>2.1</DetailedVersion></Version>'}];
  for(const i of ready){
    const p=i.pair,v=i.view,c=v.camera,folder=i.guid+'/';
    const description=[i.notes,'Source IFC: '+source.filename+' SHA-256 '+source.sha256,'Observed: '+p.kind,'Surface distance (mm): '+(p.distanceMm??'not established'),'Threshold (mm): '+p.clearanceMm,'Component A: '+p.a.guid+' STEP #'+p.a.stepId,'Component B: '+p.b.guid+' STEP #'+p.b.stepId,'Triangle surface screening only; contact is not proof of solid penetration, and clearance thresholds are not code compliance.'].join('\n');
    const header='<Header><File isExternal="true">'+tag('Filename',safeSource(source).filename)+'</File></Header>';
    const topic='<Topic Guid="'+xml(i.guid)+'" TopicType="Issue" TopicStatus="'+xml(i.status)+'">'+tag('Title',i.title)+tag('Priority',i.priority)+tag('CreationDate',i.created)+tag('CreationAuthor',i.creationAuthor)+(i.modified?tag('ModifiedDate',i.modified)+tag('ModifiedAuthor',i.author):'')+(i.assignee?tag('AssignedTo',i.assignee):'')+tag('Description',description)+'</Topic>';
    const viewpoint='<Viewpoints Guid="'+xml(v.guid)+'">'+tag('Viewpoint','viewpoint.bcfv')+tag('Snapshot','snapshot.png')+tag('Index',0)+'</Viewpoints>';
    const selection=[p.a.guid,p.b.guid].map(g=>'<Component IfcGuid="'+xml(g)+'"/>').join('');
    const visual=decl+'<VisualizationInfo Guid="'+xml(v.guid)+'"><Components><Selection>'+selection+'</Selection><Visibility DefaultVisibility="true"/></Components><PerspectiveCamera>'+vectorTag('CameraViewPoint',c.location)+vectorTag('CameraDirection',c.direction)+vectorTag('CameraUpVector',c.up)+tag('FieldOfView',c.horizontalFov)+'</PerspectiveCamera></VisualizationInfo>';
    entries.push({name:folder+'markup.bcf',data:decl+'<Markup>'+header+topic+viewpoint+'</Markup>'},{name:folder+'viewpoint.bcfv',data:visual},{name:folder+'snapshot.png',data:v.png});
  }
  return {bytes:storeBCFZip(entries),included:ready.length,omitted:issues.length-ready.length};
}
export function importedTopic({guid,title,author,assignee,notes,priority,status,created,requestedIds}){
  if(!UUID.test(guid)||!guidList(requestedIds)||!iso(created)||!clean(author,100))throw Error('Invalid incoming BCF topic, creation metadata or selected IFC IDs.');
  const originalStatus=clean(status,100);
  const f=issueFields({title,author:clean(author,100),assignee,notes,priority:ISSUE_PRIORITIES.includes(priority)?priority:'Normal',status:ISSUE_STATUSES.includes(status)?status:'Open'});
  return {guid:guid.toLowerCase(),...f,creationAuthor:f.author,created:iso(created),modified:null,imported:true,requestedIds,originalStatus,pair:null,view:null};
}
