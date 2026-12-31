// Bounded BCF 2.1 metadata-only import. No filesystem extraction; no HTML,
// URI fetches, extensions, incoming image decoding, or automatic camera restore.
import {crc32,ISSUE_LIMITS} from './ifc-coordination-issues.js';
import {importedTopic} from './ifc-clash-issues.js';
import {validGlobalId} from './ifc-identity.js';
const XML_LIMIT=512*1024,ENTRY_LIMIT=256,UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const decode=new TextDecoder('utf-8',{fatal:true});
function fail(text){throw Error('BCF import: '+text);}
function safePath(name){return name.length<=256&&/^[A-Za-z0-9_.\/-]+$/.test(name)&&!name.startsWith('/')&&!name.includes('//')&&name.replace(/\/$/,'').split('/').every(s=>s&&s!=='.'&&s!=='..')&&name.split('/').length<=3;}
export function inspectBCFZip(bytes){
  if(!(bytes instanceof Uint8Array)||bytes.length<22||bytes.length>ISSUE_LIMITS.archiveBytes)fail('archive size outside local budget.');
  const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),u16=i=>d.getUint16(i,true),u32=i=>d.getUint32(i,true);
  let eocd=-1;
  for(let i=bytes.length-22;i>=Math.max(0,bytes.length-22-65535);i--)if(u32(i)===0x06054b50&&i+22+u16(i+20)===bytes.length){eocd=i;break;}
  if(eocd<0||u16(eocd+4)||u16(eocd+6)||u16(eocd+8)!==u16(eocd+10))fail('unsupported multi-disk or incomplete ZIP.');
  const count=u16(eocd+10),start=u32(eocd+16),size=u32(eocd+12);
  if(!count||count>ENTRY_LIMIT||start+size!==eocd)fail('invalid central directory or entry count.');
  const entries=new Map(),ranges=[];let at=start,total=0;
  for(let i=0;i<count;i++){
    if(at+46>eocd||u32(at)!==0x02014b50)fail('invalid central entry.');
    const flags=u16(at+8),method=u16(at+10),crc=u32(at+16),compressed=u32(at+20),uncompressed=u32(at+24),n=u16(at+28),extra=u16(at+30),comment=u16(at+32),disk=u16(at+34),attrs=u32(at+38),offset=u32(at+42);
    const end=at+46+n+extra+comment;if(end>eocd||!n||disk||flags&~0x080e||![0,8].includes(method)||(attrs>>>16&0xf000)===0xa000)fail('unsupported or unsafe ZIP entry.');
    const name=decode.decode(bytes.subarray(at+46,at+46+n));
    if(!safePath(name)||entries.has(name.toLowerCase()))fail('unsafe or duplicate path.');
    total+=uncompressed;if(total>ISSUE_LIMITS.archiveBytes||uncompressed>ISSUE_LIMITS.archiveBytes||method===0&&compressed!==uncompressed)fail('uncompressed size exceeds local budget.');
    if(offset+30>start||u32(offset)!==0x04034b50||u16(offset+6)!==flags||u16(offset+8)!==method)fail('invalid local entry.');
    const localN=u16(offset+26),localExtra=u16(offset+28),dataAt=offset+30+localN+localExtra,dataEnd=dataAt+compressed;
    if(dataEnd>start||decode.decode(bytes.subarray(offset+30,offset+30+localN))!==name)fail('inconsistent local path or size.');
    if(!(flags&8)&&(u32(offset+14)!==crc||u32(offset+18)!==compressed||u32(offset+22)!==uncompressed))fail('local CRC or size mismatch.');
    let recordEnd=dataEnd;
    if(flags&8){let p=dataEnd;if(p+4<=start&&u32(p)===0x08074b50)p+=4;if(p+12>start||u32(p)!==crc||u32(p+4)!==compressed||u32(p+8)!==uncompressed)fail('invalid ZIP data descriptor.');recordEnd=p+12;}
    ranges.push([offset,recordEnd]);entries.set(name.toLowerCase(),{name,method,crc,uncompressed,data:bytes.subarray(dataAt,dataEnd)});
    at=end;
  }
  if(at!==eocd)fail('unexpected central directory data.');
  ranges.sort((a,b)=>a[0]-b[0]);for(let i=1;i<ranges.length;i++)if(ranges[i][0]<ranges[i-1][1])fail('overlapping ZIP entries.');
  return entries;
}
async function readXML(entry){
  if(!entry||entry.uncompressed>XML_LIMIT)fail('missing or oversized XML entry.');
  let data=entry.data;
  if(entry.method===8){
    if(typeof DecompressionStream!=='function')fail('compressed BCF unavailable in this browser.');
    const reader=new Blob([entry.data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(),chunks=[];let size=0;
    try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>entry.uncompressed||size>XML_LIMIT)fail('XML decompression limit exceeded.');chunks.push(value);}}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
    data=new Uint8Array(size);let pos=0;for(const c of chunks){data.set(c,pos);pos+=c.length;}
  }
  if(data.length!==entry.uncompressed||crc32(data)!==entry.crc)fail('XML size or checksum mismatch.');
  const s=decode.decode(data);
  if(/<!\s*(DOCTYPE|ENTITY)/i.test(s)||s.includes('\u0000'))fail('XML DTD/entity declarations are not allowed.');
  const doc=new DOMParser().parseFromString(s,'application/xml');
  if(doc.querySelector('parsererror')||!doc.documentElement)fail('malformed XML.');
  return doc.documentElement;
}
const children=(e,n)=>Array.from(e?.children||[]).filter(x=>x.localName===n);
const child=(e,n)=>children(e,n)[0]||null;
const val=(e,n)=>child(e,n)?.textContent||'';
export async function importBCFMetadata(bytes){
  const entries=inspectBCFZip(bytes),version=await readXML(entries.get('bcf.version'));
  if(version.localName!=='Version'||version.getAttribute('VersionId')!=='2.1')fail('only BCF 2.1 metadata import is supported.');
  const topics=[...entries.values()].filter(e=>/^[a-f0-9-]{36}\/markup\.bcf$/i.test(e.name));
  if(!topics.length||topics.length>ISSUE_LIMITS.count)fail('no topics or topic limit exceeded.');
  const results=[];
  for(const entry of topics){
    const folder=entry.name.split('/')[0],root=await readXML(entry),topic=child(root,'Topic');
    if(root.localName!=='Markup'||children(root,'Topic').length!==1||!UUID.test(folder)||topic.getAttribute('Guid')?.toLowerCase()!==folder.toLowerCase())fail('topic UUID mismatch.');
    let ids=[];
    const viewpoints=children(root,'Viewpoints');
    // Only a single explicit viewpoint selection can offer a relink candidate.
    // No incoming camera/snapshot is read or automatically trusted.
    if(viewpoints.length===1){
      const ref=val(viewpoints[0],'Viewpoint');
      if(/^[A-Za-z0-9_.-]+\.bcfv$/i.test(ref)){
        const view=await readXML(entries.get((folder+'/'+ref).toLowerCase()));
        if(view.localName!=='VisualizationInfo'||!UUID.test(view.getAttribute('Guid')||'')||!UUID.test(viewpoints[0].getAttribute('Guid')||'')||view.getAttribute('Guid').toLowerCase()!==viewpoints[0].getAttribute('Guid').toLowerCase())fail('viewpoint UUID mismatch.');
        const comps=children(child(child(view,'Components'),'Selection'),'Component');
        if(comps.length<=64&&comps.every(c=>validGlobalId(c.getAttribute('IfcGuid'))))ids=[...new Set(comps.map(c=>c.getAttribute('IfcGuid')))];
      }
    }
    results.push(importedTopic({guid:folder,title:val(topic,'Title'),author:val(topic,'CreationAuthor'),created:val(topic,'CreationDate'),assignee:val(topic,'AssignedTo'),notes:val(topic,'Description'),priority:val(topic,'Priority'),status:topic.getAttribute('TopicStatus'),requestedIds:ids}));
  }
  return results;
}
