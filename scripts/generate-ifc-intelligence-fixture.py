#!/usr/bin/env python3
"""Enrich the independent navigation fixture using IfcOpenShell, not ArchiStudio's exporter."""
import argparse
import uuid
from pathlib import Path
import ifcopenshell
import ifcopenshell.api
import ifcopenshell.guid
from ifcopenshell.util.unit import convert_file_length_units

def build(source,output):
    f=convert_file_length_units(ifcopenshell.open(str(source)),"MILLIMETERS")
    def run(command,**kwargs):
        return ifcopenshell.api.run(command,f,**kwargs)
    walls={e.Name:e for e in f.by_type("IfcWall")}
    ground,upper,site=walls["Ground wall"],walls["Upper wall"],walls["Site wall"]
    floor=next(e for e in f.by_type("IfcBuildingStorey") if e.Name=="Ground")
    run("spatial.assign_container",products=[site],relating_structure=floor)
    site.Name="=Site wall"  # Exercise CSV injection protection with intentionally unsafe spreadsheet text.
    t=run("root.create_entity",ifc_class="IfcWallType",name="Synthetic wall type",predefined_type="STANDARD")
    run("type.assign_type",related_objects=[ground,upper,site],relating_type=t,should_map_representations=False)
    def pset(product,name,props):
        p=run("pset.add_pset",product=product,name=name)
        run("pset.edit_pset",pset=p,properties=props)
    pset(t,"Pset_WallCommon",{"FireRating":"60 min","IsExternal":True,"Reference":"Type-W01"})
    pset(ground,"Pset_WallCommon",{"FireRating":"90 min","Reference":"Occurrence-W01"})
    pset(ground,"ArchiStudio_Test",{"Note":"<fixture> & local only","TestLength":f.create_entity("IfcLengthMeasure",2000.)})
    m=run("material.add_material",name="Synthetic concrete",category="concrete")
    run("material.assign_material",products=[t],material=m)
    cls=run("classification.add_classification",classification="Synthetic classification")
    run("classification.add_reference",products=[ground],identification="W-01",name="Wall test",classification=cls)
    foot=run("unit.add_conversion_based_unit",name="foot")
    # Separate explicit area unit with a squared prefix, and project units for remaining values.
    mm_area=run("unit.add_si_unit",unit_type="AREAUNIT",prefix="MILLI")
    def qto(product,quantities,name="Qto_WallBaseQuantities",method="Synthetic measured source"):
        q=run("pset.add_qto",product=product,name=name)
        q.MethodOfMeasurement=method
        q.Quantities=tuple(quantities)
    def quantity(kind,name,value,unit=None):
        field={"IfcQuantityLength":"LengthValue","IfcQuantityArea":"AreaValue","IfcQuantityVolume":"VolumeValue","IfcQuantityCount":"CountValue"}[kind]
        return f.create_entity(kind,Name=name,Unit=unit,**{field:value})
    qto(ground,[quantity("IfcQuantityLength","Length",2000.),quantity("IfcQuantityArea","NetSideArea",5_000_000.,mm_area),quantity("IfcQuantityVolume","NetVolume",1.),quantity("IfcQuantityVolume","GrossVolume",1.2)])
    qto(site,[quantity("IfcQuantityLength","Length",2/.3048,foot),quantity("IfcQuantityArea","NetSideArea",5.),quantity("IfcQuantityVolume","NetVolume",1.)])
    qto(upper,[quantity("IfcQuantityLength","Length",2000.),quantity("IfcQuantityVolume","NetVolume",1.)])
    qto(t,[quantity("IfcQuantityLength","Length",9000.)])  # Type quantity must never appear in occurrence takeoff.
    for obj in f.by_type("IfcRoot"):
        obj.GlobalId=ifcopenshell.guid.compress(uuid.uuid5(uuid.NAMESPACE_URL,f"archistudio:intel-fixture:{obj.id()}").hex)
    f.header.file_name.name=output.name
    f.header.file_name.time_stamp="2026-12-30T00:00:00"
    f.header.file_name.author=("ArchiStudio",)
    f.header.file_name.organization=("Synthetic test",)
    f.write(str(output))

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("source",type=Path)
    p.add_argument("output",type=Path)
    a=p.parse_args()
    build(a.source,a.output)
