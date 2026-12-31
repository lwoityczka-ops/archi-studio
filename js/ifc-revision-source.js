import { validGlobalId } from './ifc-identity.js';
const ref=v=>Number.isSafeInteger(v?.value)&&v.value>0?v.value:null;
const rawGuid=row=>typeof row?.GlobalId?.value==='string'?row.GlobalId.value.slice(0,80):'';
const LIMIT=500000;
// Collect relationship evidence while the native model is still open. Do not
// rely on STEP IDs after this function; they are only local diagnostic references.
export function readRevisionSource(api,model,W,inventory,storeys){
  const roots=new Map(),counts=new Map(),hostByOpening=new Map(),fillsByOpening=new Map(),opensByHost=new Map(),opensByFill=new Map();
  let edges=0;
  const bump=()=>{if(++edges>LIMIT)throw Error('IFC revision relationship budget exceeded.');};
  const each=(type,fn,subtypes=false)=>{
    if(!Number.isInteger(W[type]))return;
    const ids=api.GetLineIDsWithType(model,W[type],subtypes);
    for(let i=0;i<ids.size();i++){bump();const id=ids.get(i);fn(id,api.GetLine(model,id,false));}
  };
  each('IFCROOT',(id,row)=>{const guid=rawGuid(row);roots.set(id,guid);if(validGlobalId(guid))counts.set(guid,(counts.get(guid)||0)+1);},true);
  const add=(map,key,v)=>{if(!key)return;if(!map.has(key))map.set(key,[]);const a=map.get(key);if(a.length>=256)throw Error('IFC opening relationship budget exceeded.');a.push(v);};
  each('IFCRELVOIDSELEMENT',(_,r)=>{const host=ref(r?.RelatingBuildingElement),opening=ref(r?.RelatedOpeningElement);add(hostByOpening,opening,host);add(opensByHost,host,opening);});
  each('IFCRELFILLSELEMENT',(_,r)=>{const opening=ref(r?.RelatingOpeningElement),fill=ref(r?.RelatedBuildingElement);add(fillsByOpening,opening,fill);add(opensByFill,fill,opening);});
  const identity=id=>{const guid=roots.get(id);return validGlobalId(guid)&&counts.get(guid)===1?guid:null;};
  const storeyMap=new Map(storeys.map(s=>[s.id,s]));
  return inventory.map(e=>{
    let linksOk=true;
    const ident=id=>{const g=identity(id);if(!g)linksOk=false;return g;};
    const asHost=(opensByHost.get(e.id)||[]).map(open=>{
      if((hostByOpening.get(open)||[]).length!==1)linksOk=false;
      const fills=fillsByOpening.get(open)||[];if(fills.length>1)linksOk=false;
      return {opening:ident(open),fills:fills.map(ident).sort()};
    });
    const asFill=(opensByFill.get(e.id)||[]).map(open=>{
      const hosts=hostByOpening.get(open)||[];if(hosts.length!==1||(fillsByOpening.get(open)||[]).length!==1)linksOk=false;
      return {opening:ident(open),hosts:hosts.map(ident).sort()};
    });
    if(asFill.length>1)linksOk=false;
    const storey=storeyMap.get(e.storeyId);
    return {...e,identityOk:!!identity(e.id),storey:storey?{guid:identity(storey.id),name:storey.name}:null,
      links:{ok:linksOk,asHost,asFill}};
  });
}
