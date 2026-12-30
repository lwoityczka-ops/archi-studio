// Pure, local source metadata reader, independent of visualization and editable plans.
export const IFC_SEMANTIC_LIMITS=Object.freeze({edges:500000, rows:50000, perElement:256, refs:256, depth:12, payloadChars:8*1024*1024, elementChars:128*1024});
const short=(v,n=240)=>typeof v==='string'?v.slice(0,n):'';
const text=v=>short(v?.value);
const id=v=>Number.isSafeInteger(v?.value)&&v.value>0?v.value:null;
const finite=v=>typeof v==='number'&&Number.isFinite(v);
const scalar=v=>{const x=v?.value;return finite(x)||typeof x==='boolean'?x:typeof x==='string'?short(x):null;};
const refs=(v,limit=256,depth=0)=>{
  if(v==null)return [];
  if(depth>4)throw Error('Unsupported nested IFC reference set.');
  const n=id(v);if(n)return [n];
  const list=Array.isArray(v)?v:Array.isArray(v?.value)?v.value:null;
  if(!list)return [];
  if(list.length>limit)throw Error('IFC semantic reference budget exceeded.');
  const out=[];for(const a of list){for(const r of refs(a,limit,depth+1)){if(out.length>=limit)throw Error('IFC semantic reference budget exceeded.');out.push(r);}}
  return out;
};
const prefix={EXA:1e18,PETA:1e15,TERA:1e12,GIGA:1e9,MEGA:1e6,KILO:1e3,HECTO:1e2,DECA:10,DECI:.1,CENTI:.01,MILLI:.001,MICRO:1e-6,NANO:1e-9,PICO:1e-12,FEMTO:1e-15,ATTO:1e-18};
const units={
  LENGTHUNIT:['METRE','m',1,1],AREAUNIT:['SQUARE_METRE','m²',2,1],VOLUMEUNIT:['CUBIC_METRE','m³',3,1],
  MASSUNIT:['GRAM','kg',1,.001],TIMEUNIT:['SECOND','s',1,1]
};
const quantityKinds={
  IfcQuantityLength:['LengthValue','LENGTHUNIT'],IfcQuantityArea:['AreaValue','AREAUNIT'],IfcQuantityVolume:['VolumeValue','VOLUMEUNIT'],
  IfcQuantityWeight:['WeightValue','MASSUNIT'],IfcQuantityTime:['TimeValue','TIMEUNIT'],IfcQuantityCount:['CountValue',null],IfcQuantityNumber:['NumberValue',null]
};
const propertyDimensions={IFCLENGTHMEASURE:'LENGTHUNIT',IFCPOSITIVELENGTHMEASURE:'LENGTHUNIT',IFCAREAMEASURE:'AREAUNIT',IFCVOLUMEMEASURE:'VOLUMEUNIT',IFCMASSMEASURE:'MASSUNIT',IFCTIMEMEASURE:'TIMEUNIT'};
// Return raw source label even for unsupported units. Explicit, wrong/missing and ambiguous units never silently fall back.
export function unitDefinition(read,unitId,seen=new Set()){
  if(!unitId||seen.has(unitId)||seen.size>=12)return null;
  const row=read(unitId);if(!row)return null;
  const kind=row.kind,type=text(row.UnitType),name=text(row.Name),p=text(row.Prefix),label=[p,name].filter(Boolean).join(' ')||kind;
  const raw={id:unitId,type,label,factor:null,si:null};const expected=units[type];
  if(!expected)return raw;
  if(kind==='IfcSIUnit'&&name===expected[0]&&(!p||Object.hasOwn(prefix,p))){
    const factor=(p?prefix[p]:1)**expected[2]*expected[3];return {...raw,factor,si:expected[1]};
  }
  if(kind==='IfcConversionBasedUnit'){
    const factorRow=read(id(row.ConversionFactor)),v=scalar(factorRow?.ValueComponent);
    const base=unitDefinition(read,id(factorRow?.UnitComponent),new Set([...seen,unitId]));
    if(finite(v)&&v>0&&base?.type===type&&finite(base.factor)&&base.factor>0){const factor=v*base.factor;if(finite(factor)&&factor>0)return {...raw,factor,si:base.si};}
  }
  return raw;
}
export function readIFCIntelligence(api, model, constants, elementIds, limits=IFC_SEMANTIC_LIMITS){
  const wanted=new Set(elementIds), cache=new Map(), byType=new Map(), psets=new Map(), mats=new Map(), classes=new Map();
  let edges=0,totalRows=0,payloadChars=0;
  const bump=(n=1)=>{edges+=n;if(edges>limits.edges)throw Error('IFC semantic relationship budget exceeded.');};
  const read=n=>{
    if(!n)return null;
    if(!cache.has(n)){
      bump();const r=api.GetLine(model,n,false);
      cache.set(n,r?{...r,kind:api.GetNameFromTypeCode(api.GetLineType(model,n))}:null);
    }
    return cache.get(n);
  };
  const each=(k,callback)=>{
    if(!Number.isInteger(constants[k]))return;
    const v=api.GetLineIDsWithType(model,constants[k],false);
    for(let i=0;i<v.size();i++){bump();const r=read(v.get(i));if(r)callback(r);}
  };
  const add=(map,owner,values)=>{if(!values.length)return;if(!map.has(owner))map.set(owner,new Set());const set=map.get(owner);for(const n of values){bump();set.add(n);if(set.size>limits.refs)throw Error('IFC semantic association budget exceeded.');}};
  // Do not apply the short per-element reference limit to valid relation owner lists.
  const owners=r=>{
    const v=r.RelatedObjects;if(!Array.isArray(v))return [];
    bump(v.length);return v.map(id).filter(Boolean);
  };
  each('IFCRELDEFINESBYTYPE',r=>{const t=id(r.RelatingType);if(t)for(const e of owners(r))if(wanted.has(e))add(byType,e,[t]);});
  const typeIds=new Set([...byType.values()].flatMap(x=>[...x]));
  each('IFCRELDEFINESBYPROPERTIES',r=>{const sets=refs(r.RelatingPropertyDefinition,limits.refs);for(const e of owners(r))if(wanted.has(e))add(psets,e,sets);});
  for(const [k,key,map] of [['IFCRELASSOCIATESMATERIAL','RelatingMaterial',mats],['IFCRELASSOCIATESCLASSIFICATION','RelatingClassification',classes]]){
    each(k,r=>{const n=id(r[key]);if(n)for(const e of owners(r))if(wanted.has(e)||typeIds.has(e))add(map,e,[n]);});
  }
  // Multiple project contexts or duplicate definitions are ambiguous, never guessed.
  const projectUnits=new Map(),projects=[];
  each('IFCPROJECT',r=>projects.push(r));
  if(projects.length===1){
    const assignment=read(id(projects[0].UnitsInContext));
    for(const u of refs(assignment?.Units,limits.refs)){
      const def=unitDefinition(read,u);if(!def?.type)continue;
      if(projectUnits.has(def.type))projectUnits.set(def.type,null);else projectUnits.set(def.type,def);
    }
  }
  const unitFor=(row,expected)=>{
    if(row?.Unit!=null){const u=unitDefinition(read,id(row.Unit));return {unit:u,source:'explicit'};}
    return {unit:expected?projectUnits.get(expected)||null:null,source:expected?'project':'none'};
  };
  const unitLabel=u=>u?.label||'not resolved';
  const makeQuantity=(q,set,origin,owner)=>{
    const spec=quantityKinds[q.kind];if(!spec)return null;
    const [field,dimension]=spec,raw=scalar(q[field]);if(!finite(raw))return null;
    const {unit,source}=unitFor(q,dimension),valid=raw>=0 && (dimension?unit?.type===dimension&&finite(unit.factor)&&unit.factor>0:source==='none');
    const candidate=valid?raw*(dimension?unit.factor:1):null, normalized=finite(candidate)?candidate:null;
    return {setId:set.expressID,setName:text(set.Name),id:q.expressID,name:text(q.Name),kind:q.kind,method:text(set.MethodOfMeasurement),origin,owner,raw,sourceUnit:unit?unitLabel(unit):source==='none'?'dimensionless':'not resolved',unitSource:source,unitId:unit?.id??null,normalized,normalizedUnit:normalized===null?null:dimension?unit.si:q.kind==='IfcQuantityCount'?'count':'number',groupable:!!text(set.Name)&&!!text(q.Name)&&[set.Name,q.Name,set.MethodOfMeasurement].every(v=>typeof v?.value!=='string'||v.value.length<=240)};
  };
  const makeProperty=(p,set,origin,owner)=>{
    let values=null,kind=p.kind,measure='';
    if(kind==='IfcPropertySingleValue'){values=scalar(p.NominalValue);measure=short(p.NominalValue?.name);}
    else if(kind==='IfcPropertyEnumeratedValue'||kind==='IfcPropertyListValue'){
      const list=kind==='IfcPropertyEnumeratedValue'?p.EnumerationValues:p.ListValues;
      if(Array.isArray(list)){if(list.length>limits.refs)throw Error('IFC property value budget exceeded.');values=list.map(scalar);measure=short(list[0]?.name);}
    }
    else if(kind==='IfcPropertyBoundedValue'){
      values=[scalar(p.LowerBoundValue),scalar(p.UpperBoundValue),scalar(p.SetPointValue)];measure=short(p.LowerBoundValue?.name||p.UpperBoundValue?.name);
    }
    const explicit=p.Unit!=null?unitFor(p,propertyDimensions[measure]):null;
    const enumerated=kind==='IfcPropertyEnumeratedValue'?read(id(p.EnumerationReference)):null;
    const u=explicit||((enumerated?.Unit!=null)?unitFor(enumerated,propertyDimensions[measure]):unitFor(p,propertyDimensions[measure]));
    return {setId:set.expressID,setName:text(set.Name),id:p.expressID,name:text(p.Name),kind,origin,owner,value:values,measure,unit:u.source==='none'?'':unitLabel(u.unit),unitSource:u.source,unsupported:!['IfcPropertySingleValue','IfcPropertyEnumeratedValue','IfcPropertyListValue','IfcPropertyBoundedValue'].includes(kind)};
  };
  const collectMaterial=(n,origin,owner)=>{
    const seen=new Set(),out=[];
    const visit=(x,depth)=>{
      if(!x||seen.has(x))return;
      if(depth>limits.depth||seen.size>=limits.refs)throw Error('IFC material traversal budget exceeded.');
      seen.add(x);const r=read(x);if(!r)return;
      const name=text(r.Name)||text(r.LayerSetName)||text(r.ProfileSetName);
      out.push({id:x,kind:r.kind,name,origin,owner});
      for(const field of ['Material','Materials','ForLayerSet','MaterialLayers','ForProfileSet','MaterialProfiles','MaterialConstituents']){
        for(const child of refs(r[field],limits.refs))visit(child,depth+1);
      }
    };
    visit(n,0);return out;
  };
  const collectClass=(n,origin,owner)=>{
    const chain=[],seen=new Set();let cursor=n;
    while(cursor&&!seen.has(cursor)){
      if(seen.size>=limits.depth)throw Error('IFC classification traversal budget exceeded.');
      seen.add(cursor);const r=read(cursor);if(!r)break;
      chain.push({id:cursor,kind:r.kind,name:text(r.Name),code:text(r.Identification)||text(r.ItemReference),origin,owner});
      cursor=id(r.ReferencedSource);
    }return chain;
  };
  const output=[];
  for(const e of wanted){
    const data={id:e,types:[],properties:[],quantities:[],materials:[],classifications:[],unsupportedQuantities:0};
    let rows=0,elementChars=0;
    const charge=()=>{if(++rows>limits.perElement||++totalRows>limits.rows)throw Error('IFC semantic row budget exceeded; select a smaller IFC model.');};
    const push=(k,r)=>{
      charge();const size=JSON.stringify(r).length;payloadChars+=size;elementChars+=size;
      if(payloadChars>limits.payloadChars||elementChars>limits.elementChars)throw Error('IFC semantic payload budget exceeded; select a smaller IFC model.');
      data[k].push(r);
    };
    const collectSets=(setIds,origin,owner)=>{
      for(const s of new Set(setIds)){
        const set=read(s);if(!set)continue;
        if(set.kind==='IfcPropertySet')for(const p of refs(set.HasProperties,limits.refs)){const r=read(p);if(r)push('properties',makeProperty(r,set,origin,owner));}
        if(set.kind==='IfcElementQuantity')for(const q of refs(set.Quantities,limits.refs)){
          const r=read(q),v=r?makeQuantity(r,set,origin,owner):null;
          if(v)push('quantities',v);else{charge();data.unsupportedQuantities++;}
        }
      }
    };
    const collectAssociations=(origin,owner)=>{
      for(const m of mats.get(owner)||[])for(const r of collectMaterial(m,origin,owner))push('materials',r);
      for(const c of classes.get(owner)||[])for(const r of collectClass(c,origin,owner))push('classifications',r);
    };
    collectSets(psets.get(e)||[],'occurrence',e);collectAssociations('occurrence',e);
    for(const t of byType.get(e)||[]){const r=read(t);if(!r)continue;push('types',{id:t,kind:r.kind,name:text(r.Name)});collectSets(refs(r.HasPropertySets,limits.refs),'type',t);collectAssociations('type',t);}
    output.push(data);
  }
  return {elements:output,rows:totalRows};
}
