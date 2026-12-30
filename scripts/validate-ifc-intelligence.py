#!/usr/bin/env python3
"""Independent semantic comparison of local IFC files using IfcOpenShell.
Only aggregate counts and mismatch counts are emitted, not IFC source property text.
"""
import argparse
import hashlib
import json
import math
import subprocess
from pathlib import Path
import ifcopenshell
import ifcopenshell.util.element as elem
import ifcopenshell.util.unit as units

KINDS={"IfcQuantityLength":("LengthValue","METRE",None),"IfcQuantityArea":("AreaValue","SQUARE_METRE",None),"IfcQuantityVolume":("VolumeValue","CUBIC_METRE",None),"IfcQuantityWeight":("WeightValue","GRAM","KILO"),"IfcQuantityTime":("TimeValue","SECOND",None),"IfcQuantityCount":("CountValue",None,None),"IfcQuantityNumber":("NumberValue",None,None)}
def close(a,b):
    if isinstance(a,(int,float)) and not isinstance(a,bool) and isinstance(b,(int,float)) and not isinstance(b,bool):
        return math.isclose(a,b,rel_tol=1e-9,abs_tol=1e-9)
    return a==b

def compare(path):
    root=Path(__file__).resolve().parent.parent
    node="""
      import * as W from 'web-ifc';
      import {extractIFCGeometry} from './js/ifc-geometry.js';
      import {readFileSync} from 'node:fs';
      const api=new W.IfcAPI();await api.Init(undefined,true);
      try{const r=extractIFCGeometry(api,W,new Uint8Array(readFileSync(process.argv[1])));
      console.log(JSON.stringify(r.intelligence));}finally{api.Dispose();}
    """
    web=json.loads(subprocess.check_output(["node","--input-type=module","-e",node,str(path.resolve())],cwd=root,text=True))
    if not web["ok"]:raise RuntimeError("Browser engine metadata unavailable")
    f=ifcopenshell.open(str(path))
    result={"sha256":hashlib.sha256(path.read_bytes()).hexdigest(),"schema":f.schema_identifier,"rendered_elements":len(web["elements"]),"web_semantic_rows":web["rows"],"single_value_properties":0,"other_properties":0,"quantity_values":0,"occurrence_quantities":0,"type_quantities":0,"material_association_rows":0,"classification_association_rows":0,"property_mismatches":0,"quantity_mismatches":0,"association_mismatches":0}
    for m in web["elements"]:
        e=f.by_id(m["id"])
        expected_p,expected_q,expected_a={},{},set()
        t=elem.get_type(e)
        scopes=[("occurrence",e,[r.RelatingPropertyDefinition for r in getattr(e,"IsDefinedBy",()) if r.is_a("IfcRelDefinesByProperties")])]
        if t and t!=e:scopes.append(("type",t,list(t.HasPropertySets or [])))
        for origin,owner,sets in scopes:
            for definition in sets:
                for s in definition if isinstance(definition,(tuple,list)) else [definition]:
                    if s.is_a("IfcPropertySet"):
                        for p in s.HasProperties:
                            if p.is_a("IfcPropertySingleValue"):
                                v=p.NominalValue.wrappedValue if p.NominalValue else None
                                expected_p[(origin,s.id(),p.id())]=v[:240] if isinstance(v,str) else v
                    if s.is_a("IfcElementQuantity"):
                        for q in s.Quantities:
                            if q.is_a() not in KINDS:continue
                            field,target,prefix=KINDS[q.is_a()]
                            raw=getattr(q,field);unit=units.get_property_unit(q,f)
                            norm=raw if target is None and unit is None else None
                            if target and unit and (unit.is_a("IfcSIUnit") or unit.is_a()=="IfcConversionBasedUnit"):
                                norm=units.convert(raw,getattr(unit,"Prefix",None),unit.Name,prefix,target)
                            if raw<0:norm=None
                            expected_q[(origin,s.id(),q.id())]=(raw,norm,unit.id() if unit else None)
            for rel in getattr(owner,"HasAssociations",()):
                if rel.is_a("IfcRelAssociatesMaterial"):expected_a.add(("materials",origin,rel.RelatingMaterial.id()))
                if rel.is_a("IfcRelAssociatesClassification"):expected_a.add(("classifications",origin,rel.RelatingClassification.id()))
        got_p={(p["origin"],p["setId"],p["id"]):p["value"] for p in m["properties"] if p["kind"]=="IfcPropertySingleValue"}
        result["single_value_properties"]+=len(got_p);result["other_properties"]+=len(m["properties"])-len(got_p)
        result["property_mismatches"]+=len(set(expected_p)^set(got_p))+sum(not close(got_p[k],expected_p[k]) for k in set(expected_p)&set(got_p))
        got_q={(q["origin"],q["setId"],q["id"]):(q["raw"],q["normalized"],q["unitId"]) for q in m["quantities"]}
        result["quantity_values"]+=len(got_q);result["occurrence_quantities"]+=sum(k[0]=="occurrence" for k in got_q);result["type_quantities"]+=sum(k[0]=="type" for k in got_q)
        result["quantity_mismatches"]+=len(set(expected_q)^set(got_q))+sum(not all(close(a,b) for a,b in zip(got_q[k],expected_q[k])) for k in set(expected_q)&set(got_q))
        got_a={(key,r["origin"],r["id"]) for key in ("materials","classifications") for r in m[key]}
        result["material_association_rows"]+=len(m["materials"]);result["classification_association_rows"]+=len(m["classifications"])
        result["association_mismatches"]+=len(expected_a-got_a)
    return result

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("model",type=Path,nargs="+")
    p.add_argument("--output",type=Path)
    a=p.parse_args()
    report={v.name:compare(v) for v in a.model}
    result=json.dumps(report,indent=2)+"\n"
    if a.output:a.output.write_text(result)
    else:print(result,end="")
    if any(v[k] for v in report.values() for k in ("property_mismatches","quantity_mismatches","association_mismatches")):raise SystemExit("Independent semantic comparison found mismatches.")
