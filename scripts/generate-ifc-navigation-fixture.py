#!/usr/bin/env python3
"""Original, deterministic multi-storey fixture authored through independent IfcOpenShell APIs."""
import argparse
import uuid
from pathlib import Path
import numpy as np
import ifcopenshell
import ifcopenshell.api
import ifcopenshell.guid

def build(path):
    f = ifcopenshell.api.run("project.create_file", version="IFC4")
    def run(command, **kwargs):
        return ifcopenshell.api.run(command, f, **kwargs)
    def entity(kind, name):
        return run("root.create_entity", ifc_class=kind, name=name)
    project=entity("IfcProject","ArchiStudio independent synthetic navigation")
    run("unit.assign_unit",length={"is_metric":True,"raw":"METERS"})
    model=run("context.add_context",context_type="Model")
    body=run("context.add_context",context_type="Model",context_identifier="Body",target_view="MODEL_VIEW",parent=model)
    site=entity("IfcSite","Site")
    building=entity("IfcBuilding","Building")
    ground=entity("IfcBuildingStorey","Ground")
    upper=entity("IfcBuildingStorey","Upper")
    room=entity("IfcSpace","Upper space")
    assembly=entity("IfcElementAssembly","Upper assembly")
    for parent,children in [(project,[site]),(site,[building]),(building,[ground,upper]),(upper,[room])]:
        run("aggregate.assign_object",products=children,relating_object=parent)
    run("spatial.assign_container",products=[assembly],relating_structure=upper)
    def place(obj,x,y,z):
        m=np.eye(4);m[:3,3]=[x,y,z]
        run("geometry.edit_object_placement",product=obj,matrix=m,is_si=True)
    for obj,z in [(site,0),(building,0),(ground,0),(upper,3),(room,3),(assembly,3)]:
        place(obj,0,0,z)
    ground.Elevation=0.;upper.Elevation=3.
    def element(kind,name,parent,x,y,z,aggregate=False):
        obj=entity(kind,name)
        if aggregate: run("aggregate.assign_object",products=[obj],relating_object=parent)
        else: run("spatial.assign_container",products=[obj],relating_structure=parent)
        rep=run("geometry.add_wall_representation",context=body,length=2,height=2.5,thickness=.2)
        run("geometry.assign_representation",product=obj,representation=rep)
        place(obj,x,y,z)
    element("IfcWall","Ground wall",ground,0,0,0)
    element("IfcWall","Upper wall",upper,0,0,3)
    element("IfcMember","Assembly member",assembly,2,1,3,True)
    element("IfcColumn","Space column",room,0,2,3)
    element("IfcWall","Site wall",site,4,0,0)
    # Stabilize IDs and header for repeatable testing; no external identities.
    for obj in f.by_type("IfcRoot"):
        obj.GlobalId=ifcopenshell.guid.compress(uuid.uuid5(uuid.NAMESPACE_URL,f"archistudio:nav-fixture:{obj.id()}").hex)
    f.header.file_name.name=path.name
    f.header.file_name.time_stamp="2026-12-30T00:00:00"
    f.header.file_name.author=("ArchiStudio",)
    f.header.file_name.organization=("Synthetic test",)
    f.write(str(path))

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("output",type=Path)
    build(p.parse_args().output)
