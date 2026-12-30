// Primary storey membership; never infer a storey from geometry or secondary references.
const idOf = v => Number.isSafeInteger(v?.value) && v.value>0 ? v.value : null;
const text = v => typeof v?.value==='string' ? v.value.slice(0,160) : '';
export const IFC_SPATIAL_LIMITS=Object.freeze({edges:500000,depth:256});
export function storeyResolver(storeys, parents, depth=IFC_SPATIAL_LIMITS.depth) {
  const known=new Set(storeys.map(s=>s.id));
  // Unique-parent walk: malformed conflicts/cycles are not silently assigned.
  return id=>{
    const seen=new Set(); let cursor=id,result=null;
    for(let i=0;i<depth;i++){
      if(known.has(cursor)){result=cursor;break;}
      if(seen.has(cursor))break;
      seen.add(cursor);
      const p=parents.get(cursor);
      if(!p||p.size!==1)break;
      cursor=p.values().next().value;
    }
    return result;
  };
}
export function readIFCSpatial(api, model, constants, limits=IFC_SPATIAL_LIMITS) {
  const storeys=[],parents=new Map();
  const ids=api.GetLineIDsWithType(model,constants.IFCBUILDINGSTOREY,false);
  for(let i=0;i<ids.size();i++){
    const id=ids.get(i),row=api.GetLine(model,id,false);
    storeys.push({id,name:text(row?.Name)||text(row?.LongName)||'Unnamed storey',guid:text(row?.GlobalId)});
  }
  let edges=0;
  for(const [kind,children,parent] of [
    ['IFCRELCONTAINEDINSPATIALSTRUCTURE','RelatedElements','RelatingStructure'],
    ['IFCRELAGGREGATES','RelatedObjects','RelatingObject'],
    ['IFCRELNESTS','RelatedObjects','RelatingObject']
  ]){
    if(!Number.isInteger(constants[kind]))continue;
    const lines=api.GetLineIDsWithType(model,constants[kind],false);
    for(let i=0;i<lines.size();i++){
      const row=api.GetLine(model,lines.get(i),false), p=idOf(row?.[parent]);
      if(!p||!Array.isArray(row?.[children]))continue;
      for(const child of row[children]){
        if(++edges>limits.edges)throw new Error('IFC exceeds the spatial relationship budget; export a smaller selection.');
        const c=idOf(child);if(!c)continue;
        if(!parents.has(c))parents.set(c,new Set());
        parents.get(c).add(p);
      }
    }
  }
  return {storeys,resolve:storeyResolver(storeys,parents,limits.depth)};
}
// Pure visibility rule used for every mesh, picker, list and count.
export function elementVisible(element, state) {
  return (state.storey==='all'||(state.storey==='unassigned'?element.storeyId==null:String(element.storeyId)===state.storey))
    &&(state.type==='all'||element.type===state.type)
    &&(state.isolated==null||element.id===state.isolated)
    &&!state.hidden.has(element.id);
}
