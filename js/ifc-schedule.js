// Schedule of visible rendered occurrences only. No mesh volume/area or cost assumptions.
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const classKey=e=>JSON.stringify([e.storeyId??null,e.type]);
const groupKey=(e,q)=>JSON.stringify([e.storeyId??null,e.type,q.setName,q.name,q.kind,q.method]);
export function buildQuantitySchedule(elements,intelligence,storeys){
  const rows=[],groups=new Map(),counts=new Map();
  let covered=0,unsupported=0,typeExcluded=0,unresolved=0;
  for(const e of elements){
    const key=classKey(e),storey=storeys.get(e.storeyId)?.name||'Unassigned';
    if(!counts.has(key))counts.set(key,{storey,storeyId:e.storeyId??null,type:e.type,count:0});
    counts.get(key).count++;
    const meta=intelligence.get(e.id), qs=meta?.quantities||[], occurrence=qs.filter(q=>q.origin==='occurrence');
    unsupported+=meta?.unsupportedQuantities||0;typeExcluded+=qs.length-occurrence.length;
    if(occurrence.length)covered++;
    else rows.push({element:e,storey,q:null,status:'No supported published occurrence quantity'});
    for(const q of occurrence){
      const valid=finite(q.normalized)&&!!q.normalizedUnit;
      if(!valid)unresolved++;
      rows.push({element:e,storey,q,status:valid?'Published occurrence':'Published; not normalized'});
      if(!q.groupable)continue;
      const gkey=groupKey(e,q);
      if(!groups.has(gkey))groups.set(gkey,{...counts.get(key),set:q.setName,name:q.name,kind:q.kind,method:q.method,unit:null,entries:new Map(),invalid:false,duplicate:false,total:0});
      const g=groups.get(gkey);if(g.entries.has(e.id)){g.duplicate=true;continue;}
      g.entries.set(e.id,q);
      if(!valid||g.unit&&g.unit!==q.normalizedUnit)g.invalid=true;
      if(valid){g.unit=q.normalizedUnit;g.total+=q.normalized;if(!finite(g.total))g.invalid=true;}
    }
  }
  const totals=[...groups.values()].map(g=>{
    const {entries,invalid,duplicate,...rest}=g;
    const n=counts.get(JSON.stringify([g.storeyId,g.type])).count;
    return {...rest,covered:entries.size,count:n,total:invalid||duplicate?null:g.total,status:duplicate?'Duplicate key; not summed':invalid?'Unresolved/incompatible unit; not summed':entries.size<n?'Partial coverage':'Complete visible class/storey coverage'};
  });
  return {rows,totals,counts:[...counts.values()],elements:elements.length,covered,unsupported,typeExcluded,unresolved};
}
// Quote every cell. Text from IFC can be malicious spreadsheet formulas; protect leading
// whitespace/control characters plus formula triggers. Finite JS numeric cells remain numeric data.
export function csvCell(value){
  if(value==null)return '""';
  const str=finite(value)?String(value):String(value).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,'');
  const safe=typeof value!=='number'&&/^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/u.test(str)?"'"+str:str;
  return '"'+safe.replace(/"/g,'""')+'"';
}
export function scheduleCSV(schedule){
  const headers=['Storey','Storey STEP ID','IFC class','Element STEP ID','GlobalId','Element name','Origin','Quantity set','Set STEP ID','Quantity','Quantity STEP ID','IFC kind','Method of measurement','Source value','Source unit','Unit provenance','Unit STEP ID','Normalized value','Normalized unit','Status'];
  const lines=[headers];
  for(const {element:e,storey,q,status} of schedule.rows)lines.push([storey,e.storeyId,e.type,e.id,e.guid,e.name,q?.origin,q?.setName,q?.setId,q?.name,q?.id,q?.kind,q?.method,q?.raw,q?.sourceUnit,q?.unitSource,q?.unitId,q?.normalized,q?.normalizedUnit,status]);
  return lines.map(row=>row.map(csvCell).join(',')).join('\r\n')+'\r\n';
}
