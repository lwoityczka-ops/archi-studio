#!/usr/bin/env python3
"""Compare actual mesh bounds and spatial assignment against IfcOpenShell locally.
Non-matching representations remain explicit; this is not IFC certification.
"""
import argparse
import hashlib
import json
import subprocess
from pathlib import Path
import ifcopenshell
import ifcopenshell.geom
import ifcopenshell.util.element
import numpy as np

def compare(path):
    root=Path(__file__).resolve().parent.parent
    web=json.loads(subprocess.check_output(["node",str(root/"scripts/compare-ifc-engines.mjs"),str(path.resolve())],text=True))
    assert web["sha256"]==hashlib.sha256(path.read_bytes()).hexdigest()
    model=ifcopenshell.open(str(path))
    settings=ifcopenshell.geom.settings()
    settings.set("use-world-coords",True)
    elements={}
    failures=[]
    for e in model.by_type("IfcProduct"):
        if not e.Representation or e.is_a("IfcOpeningElement") or e.is_a("IfcSpace"):
            continue
        try:
            shape=ifcopenshell.geom.create_shape(settings,e)
            verts=np.array(shape.geometry.verts).reshape((-1,3))
            if not len(verts):continue
            # Z-up IFC -> Y-up web-ifc extent order. Translation/reflection do not affect extents.
            lo=verts.min(axis=0)[[0,2,1]];hi=verts.max(axis=0)[[0,2,1]]
            storey=ifcopenshell.util.element.get_container(e,ifc_class="IfcBuildingStorey")
            elements[e.id()]={"storeyId":storey.id() if storey else None,"lo":lo,"hi":hi}
        except Exception:
            failures.append(e.id())
    source={e["id"]:e for e in web.pop("elements")}
    matched=sorted(set(source)&set(elements))
    storey_diffs=[i for i in matched if source[i]["storeyId"]!=elements[i]["storeyId"]]
    errors={i:float(np.max(np.abs(np.array(source[i]["dimensions"])-(elements[i]["hi"]-elements[i]["lo"])))) for i in matched}
    diffs=[i for i in matched if errors[i]>.01]
    bbox=(np.max([e["hi"] for e in elements.values()],axis=0)-np.min([e["lo"] for e in elements.values()],axis=0)).tolist() if elements else []
    return {"web_ifc":web,"ifcopenshell_version":ifcopenshell.version,"independent_shapes":len(elements),"matched_shape_ids":len(matched),"only_web_ifc":sorted(set(source)-set(elements)),"only_ifcopenshell":sorted(set(elements)-set(source)),"independent_shape_errors":sorted(failures),"storey_assignment_differences":storey_diffs,"dimensions_mismatch_over_1cm":diffs,"max_matched_dimension_error_m":max(errors.values(),default=None),"independent_dimensions":bbox}

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("model",type=Path,nargs="+")
    p.add_argument("--output",type=Path)
    p.add_argument("--strict",action="store_true",help="Fail on shape ID, storey or >1cm extent disagreements")
    args=p.parse_args()
    report={path.name:compare(path) for path in args.model}
    result=json.dumps(report,indent=2)+"\n"
    if args.output:args.output.write_text(result)
    else:print(result,end="")
    if args.strict and any(v["web_ifc"]["missing"] or v["only_web_ifc"] or v["only_ifcopenshell"] or v["independent_shape_errors"] or v["storey_assignment_differences"] or v["dimensions_mismatch_over_1cm"] for v in report.values()):
        raise SystemExit("Independent comparison found disagreements; inspect the report.")
