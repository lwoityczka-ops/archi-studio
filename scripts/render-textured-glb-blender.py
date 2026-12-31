"""Local Blender 4.x offline proof for the ORIGINAL synthetic concept shell.
No scripts run from the GLB, no external assets, only existing Blender/Cycles.
Invoke blender -b --factory-startup --disable-autoexec --python ... -- GLB OUTPUT.
Not an automated renderer for arbitrary customer buildings.
"""
import bpy, math, json, sys, hashlib, time
from pathlib import Path
from mathutils import Vector
args=sys.argv[sys.argv.index('--')+1:]
src,out=Path(args[0]).resolve(),Path(args[1]).resolve();out.mkdir(parents=True,exist_ok=True)
assert src.is_file() and src.stat().st_size<=32*1024*1024
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(src))
meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
assert meshes
points=[o.matrix_world @ Vector(c) for o in meshes for c in o.bound_box]
bounds=[[min(p[i] for p in points) for i in range(3)],[max(p[i] for p in points) for i in range(3)]]
expected=[[-2,-2,-.1],[10,8,2.75]]
assert all(abs(bounds[a][b]-expected[a][b])<1e-4 for a in range(2) for b in range(3)),bounds
materials=[]
for m in bpy.data.materials:
 if not m.use_nodes:continue
 nodes=m.node_tree.nodes
 textures=[{'name':n.image.name,'size':list(n.image.size),'colorSpace':n.image.colorspace_settings.name} for n in nodes if n.type=='TEX_IMAGE' and n.image]
 types=[n.type for n in nodes]
 bsdf=next((n for n in nodes if n.type=='BSDF_PRINCIPLED'),None)
 materials.append({'name':m.name,'textures':textures,'nodeTypes':types,'alpha':float(bsdf.inputs['Alpha'].default_value) if bsdf else None})
mapped=[m for m in materials if m['textures']]
assert len(mapped)==2,mapped
for m in mapped:
 assert len(m['textures'])==2 and 'NORMAL_MAP' in m['nodeTypes'],m
 assert all(t['size']==[256,256] for t in m['textures']),m
 assert {t['colorSpace'] for t in m['textures']}=={'sRGB','Non-Color'},m
assert any(m['alpha'] is not None and abs(m['alpha']-.28)<.001 for m in materials),materials
assert all(o.data.uv_layers for o in meshes)
# Independent geometric opening probe. Camera/lighting below are illustrative additions,
# not exported or represented as building elements. Blender's +Z is up.
def ray(origin,direction,distance):
 hit,loc,n,index,obj,matrix=bpy.context.scene.ray_cast(bpy.context.evaluated_depsgraph_get(),Vector(origin),Vector(direction),distance=distance)
 return obj.name if hit else None
# Front door passes at center, solid wall stops the ray at 0.5 m.
door=ray((2,-.5,1),(0,1,0),1);solid=ray((.7,-.5,1),(0,1,0),1)
assert door is None and solid is not None,(door,solid)
scene=bpy.context.scene
scene.render.engine='CYCLES';scene.cycles.device='CPU';scene.cycles.samples=160;scene.cycles.use_denoising=False # installed Blender lacks OIDN
scene.render.resolution_x=960;scene.render.resolution_y=640;scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG';scene.render.film_transparent=False
scene.view_settings.view_transform='AgX'
scene.world=bpy.data.worlds.new('Illustrative sky');scene.world.use_nodes=True
world=scene.world.node_tree.nodes;bg=world.get('Background');bg.inputs['Color'].default_value=(.64,.75,1,1);bg.inputs['Strength'].default_value=.35
def area(name,pos,target,energy,size,color):
 data=bpy.data.lights.new(name,'AREA');data.energy=energy;data.shape='DISK';data.size=size;data.color=color
 ob=bpy.data.objects.new(name,data);scene.collection.objects.link(ob);ob.location=pos;ob.rotation_euler=(Vector(target)-ob.location).to_track_quat('-Z','Y').to_euler();return ob
def camera(name,pos,target,focal):
 d=bpy.data.cameras.new(name);d.lens=focal;d.clip_end=500;ob=bpy.data.objects.new(name,d);scene.collection.objects.link(ob);ob.location=pos;ob.rotation_euler=(Vector(target)-ob.location).to_track_quat('-Z','Y').to_euler();return ob
sun_data=bpy.data.lights.new('Illustrative sunlight','SUN');sun_data.energy=2.2;sun_data.angle=math.radians(8)
sun=bpy.data.objects.new('Illustrative sunlight',sun_data);scene.collection.objects.link(sun);sun.rotation_euler=(math.radians(35),math.radians(-25),math.radians(-30))
# No new architecture/furniture, only camera and visual lights.
fill=area('Illustrative interior fill',(4,3.1,2.35),(4,3.1,0),110,1.5,(1,.88,.72));fill.hide_render=True
shots=[('ArchiStudio-Example-Cycles-Exterior.png',(13,-10,4.6),(4,3,1.0),33,False),
       ('ArchiStudio-Example-Cycles-Interior.png',(1.1,4.8,1.55),(5.6,.6,1.25),23,True)]
renders=[]
for name,pos,target,lens,inside in shots:
 scene.camera=camera(name,pos,target,lens);fill.hide_render=not inside
 scene.render.filepath=str(out/name);start=time.monotonic();bpy.ops.render.render(write_still=True)
 renders.append({'file':name,'seconds':round(time.monotonic()-start,2),'camera':pos,'target':target,'lensMm':lens})
evidence={'source':src.name,'sourceSHA256':hashlib.sha256(src.read_bytes()).hexdigest(),'blender':bpy.app.version_string,'engine':scene.render.engine,'device':scene.cycles.device,'samples':scene.cycles.samples,'denoise':scene.cycles.use_denoising,'resolution':[960,640],'meshObjects':len(meshes),'boundsMetresZUp':bounds,'openingProbe':{'emptyDoor':door,'solidWall':solid},'materials':materials,'renders':renders,'scope':'Independent import and CPU Cycles example on one synthetic shell; illustrative cameras/lights, not exact browser render, calibrated daylight or certified model.'}
(out/'blender-evidence.json').write_text(json.dumps(evidence,indent=2))
print('ARCHISTUDIO_OFFLINE_EVIDENCE',json.dumps(evidence))
