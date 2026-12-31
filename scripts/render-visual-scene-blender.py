"""Render reviewed, self-contained ArchiStudio visualization scene GLBs locally.
Invoke Blender with --factory-startup --disable-autoexec --python-exit-code 1.
Supports only this original scene recipe, not arbitrary external GLBs/scripts.
"""
import argparse, hashlib, json, math, struct, sys, time
from pathlib import Path
import bpy
from mathutils import Vector
p=argparse.ArgumentParser(description=__doc__);p.add_argument('scene',type=Path);p.add_argument('output',type=Path)
p.add_argument('--samples',type=int,default=160);p.add_argument('--width',type=int,default=1200);p.add_argument('--height',type=int,default=800);p.add_argument('--shot',type=int,help='Optional 1-based shot index')
p.add_argument('--cinematic',action='store_true',help='Render an embedded bounded 24 fps camera sequence to numbered PNG frames')
args=p.parse_args(sys.argv[sys.argv.index('--')+1:])
def require(condition,message):
 if not condition:raise ValueError(message)
def finite(v,a,b):return type(v) in (int,float) and math.isfinite(v) and a<=v<=b
def xyz(v):return isinstance(v,list) and len(v)==3 and all(finite(n,-10100,10100) for n in v) and finite(v[2],-.2,80)
def parse_scene(src):
 require(src.is_file() and 28<=src.stat().st_size<=48*1024*1024,'GLB file budget')
 raw=src.read_bytes();magic,ver,size,jlen,jtag=struct.unpack_from('<5I',raw)
 require((magic,ver,size,jtag)==(0x46546c67,2,len(raw),0x4e4f534a) and 0<jlen<=8*1024*1024 and 28+jlen<=len(raw),'GLB header')
 blen,btag=struct.unpack_from('<2I',raw,20+jlen);require(btag==0x004e4942 and 28+jlen+blen==len(raw),'GLB BIN chunk')
 g=json.loads(raw[20:20+jlen]);nodes=g.get('nodes',[]);access=g.get('accessors',[]);images=g.get('images',[])
 require(len(nodes)<=4000 and len(access)<=20000 and len(images)<=12 and len(g.get('materials',[]))<=50,'Scene table budget')
 require(len(g.get('buffers',[]))==1 and g['buffers'][0].get('byteLength',-1)<=blen and all('uri' not in b for b in g['buffers']),'Only embedded buffer')
 require(all(i.get('mimeType')=='image/png' and isinstance(i.get('bufferView'),int) and 'uri' not in i for i in images),'Only embedded PNG images')
 require(not any(g.get(key) for key in ('animations','skins','cameras')) and not g.get('extensionsRequired'),'Unsupported GLB content')
 require(all(type(a.get('count')) is int and 0<=a['count']<=1_500_000 and 'sparse' not in a for a in access) and sum(a['count'] for a in access)<=8_000_000,'Accessor budget')
 views=g.get('bufferViews',[])
 require(all(v.get('buffer')==0 and type(v.get('byteLength')) is int and type(v.get('byteOffset',0)) is int and 0<=v.get('byteOffset',0)<=blen and 0<=v['byteLength']<=blen-v.get('byteOffset',0) for v in views),'Buffer-view bounds')
 # Validate dimensions before Blender decodes the embedded PNGs.
 for i in images:
  index=i['bufferView'];require(0<=index<len(views),'Image buffer view');v=views[index];o=28+jlen+v.get('byteOffset',0);require(v['byteLength']>=33 and raw[o:o+8]==b'\x89PNG\r\n\x1a\n' and struct.unpack_from('>2I',raw,o+16)==(256,256),'Original texture dimensions')
 roots=[n['extras']['archistudioVisualScene'] for n in nodes if isinstance(n.get('extras'),dict) and 'archistudioVisualScene' in n['extras']]
 require(len(roots)==1,'Exactly one ArchiStudio scene recipe');r=roots[0]
 require(r.get('format')=='archistudio-visual-scene' and r.get('version')==1 and isinstance(r.get('sourceSHA256'),str) and len(r['sourceSHA256'])==64 and all(c in '0123456789abcdef' for c in r['sourceSHA256']),'Recipe version/source hash')
 require(isinstance(r.get('objects'),list) and len(r['objects'])<=40 and isinstance(r.get('shots'),list) and 1<=len(r['shots'])<=4,'Scene recipe limits')
 for q in r['shots']:
  require(isinstance(q,dict) and isinstance(q.get('name'),str) and 1<=len(q['name'])<=60 and xyz(q.get('eye')) and xyz(q.get('target')) and math.dist(q['eye'],q['target'])>=.1 and finite(q.get('lens'),18,85) and q.get('mood') in ('day','golden','night') and q.get('fill') in ('none','soft'),'Camera recipe invalid')
 # Source/staging roles must be explicit; inspect imported mesh counts after import.
 source=[n for n in nodes if 'mesh' in n and n.get('extras',{}).get('sourceRole') in ('wall','floor','ceiling','opening-frame','glazing')]
 staging=[n for n in nodes if 'mesh' in n and n.get('extras',{}).get('visualOnly') is True]
 require(1<=len(source)<=2000 and len(source)+len(staging)<=3500 and len(source)+len(staging)==sum('mesh' in n for n in nodes),'Explicit source / staging roles')
 cinematic=[n['extras']['archistudioCinematic'] for n in nodes if isinstance(n.get('extras'),dict) and 'archistudioCinematic' in n['extras']]
 require(len(cinematic)<=1,'At most one cinematic recipe')
 return raw,r,len(source),len(staging),cinematic[0] if cinematic else None
def camera_frames(c,r):
 require(isinstance(c,dict) and c.get('format')=='archistudio-cinematic' and c.get('version')==1 and c.get('fps')==24 and c.get('interpolation')=='smoothstep' and c.get('cuts')=='hard','Cinematic format')
 h=c.get('sceneSHA256');require(isinstance(h,str) and len(h)==64 and all(x in '0123456789abcdef' for x in h),'Scene hash')
 clips=c.get('clips');require(isinstance(clips,list) and 1<=len(clips)<=4,'Clip budget')
 frames=[]
 for j,clip in enumerate(clips):
  require(isinstance(clip,dict) and clip.get('start') in r['shots'] and clip.get('end') in r['shots'],'Clip endpoints must match authored cameras')
  a,b,n=clip['start'],clip['end'],clip.get('frames')
  require(type(n) is int and 12<=n<=240 and a['mood']==b['mood'] and a['fill']==b['fill'],'Clip length/mood')
  for i in range(n):
   t=i/(n-1);e=t*t*(3-2*t)
   v=lambda key:[x+(y-x)*e for x,y in zip(a[key],b[key])]
   eye,target=v('eye'),v('target')
   require(xyz(eye) and xyz(target) and math.hypot(eye[0]-target[0],eye[1]-target[1])>=.1 and eye[2]>=.15,'Frame camera orientation')
   frames.append({'name':a['name']+' → '+b['name'],'eye':eye,'target':target,'lens':a['lens']+(b['lens']-a['lens'])*e,'mood':a['mood'],'fill':a['fill'],'clip':j+1,'cut':i==0})
 require(type(c.get('frameCount')) is int and c['frameCount']==len(frames) and len(frames)<=480,'Frame budget/count')
 return frames
if args.cinematic:
 require(args.shot is None and 1<=args.samples<=64 and 320<=args.width<=1280 and 180<=args.height<=720 and args.width%2==args.height%2==0,'Cinematic sample/resolution budget')
else:require(8<=args.samples<=512 and 320<=args.width<=2400 and 240<=args.height<=1600 and args.width*args.height<=3_840_000,'Render sample/resolution budget')
src=args.scene.resolve();raw,recipe,nsource,nstaging,cinematic=parse_scene(src)
shots=camera_frames(cinematic,recipe) if args.cinematic else recipe["shots"]
name_for=lambda i:f"frame-{i+1:06}.png" if args.cinematic else f"view-{i+1:02}.png"
evidence_name="cinematic-frame-evidence.json" if args.cinematic else "scene-render-evidence.json"
out=args.output.resolve();out.mkdir(parents=True,exist_ok=True)
indices=list(range(len(shots))) if args.shot is None else [args.shot-1]
require(all(0<=i<len(shots) for i in indices),'Shot index')
for i in indices:require(not (out/name_for(i)).exists(),'Refusing to overwrite existing render; choose a new output directory')
require(not (out/evidence_name).exists(),'Refusing to overwrite existing evidence')
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(src))
scene=bpy.context.scene
source_mesh=[o for o in scene.objects if o.type=='MESH' and o.get('sourceRole') in ('wall','floor','ceiling','opening-frame','glazing')]
staged=[o for o in scene.objects if o.type=='MESH' and o.get('visualOnly')]
require(len(source_mesh)==nsource and len(staged)==nstaging,'Imported source / staging role count mismatch')
def bounds(objects):
 pts=[o.matrix_world @ Vector(c) for o in objects for c in o.bound_box]
 return [[min(v[i] for v in pts) for i in range(3)],[max(v[i] for v in pts) for i in range(3)]]
src_bounds=bounds(source_mesh);require(all(finite(v,-10100,10100) for row in src_bounds for v in row),'Imported coordinate bounds')
materials=[]
for m in bpy.data.materials:
 if not m.use_nodes:continue
 textures=[{'name':n.image.name,'size':list(n.image.size),'colorSpace':n.image.colorspace_settings.name} for n in m.node_tree.nodes if n.type=='TEX_IMAGE' and n.image]
 if textures:materials.append({'name':m.name,'textures':textures,'normalNode':any(n.type=='NORMAL_MAP' for n in m.node_tree.nodes)})
require(all(len(m['textures'])==2 and m['normalNode'] and {t['colorSpace'] for t in m['textures']}=={'sRGB','Non-Color'} for m in materials),'PBR map import mismatch')
# Separate illustrative ground backdrop, not site terrain or a model element.
center=Vector([(src_bounds[0][i]+src_bounds[1][i])/2 for i in range(3)])
extent=max(src_bounds[1][0]-src_bounds[0][0],src_bounds[1][1]-src_bounds[0][1])
bpy.ops.mesh.primitive_plane_add(size=max(70,extent*7),location=(center.x,center.y,src_bounds[0][2]-.006));ground=bpy.context.object;ground.name='Illustrative ground backdrop';ground['visualOnly']=True
mat=bpy.data.materials.new('Illustrative dry garden backdrop');mat.use_nodes=True
nodes=mat.node_tree.nodes;links=mat.node_tree.links;bs=nodes.get('Principled BSDF');bs.inputs['Roughness'].default_value=.94
noise=nodes.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=4.5;noise.inputs['Detail'].default_value=3
coords=nodes.new('ShaderNodeTexCoord');links.new(coords.outputs['Object'],noise.inputs['Vector'])
ramp=nodes.new('ShaderNodeValToRGB');ramp.color_ramp.elements[0].position=.18;ramp.color_ramp.elements[0].color=(.085,.11,.055,1);ramp.color_ramp.elements[1].position=.8;ramp.color_ramp.elements[1].color=(.24,.25,.13,1)
links.new(noise.outputs['Fac'],ramp.inputs[0]);links.new(ramp.outputs['Color'],bs.inputs['Base Color'])
bump=nodes.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.18;bump.inputs['Distance'].default_value=.035;links.new(noise.outputs['Fac'],bump.inputs['Height']);links.new(bump.outputs['Normal'],bs.inputs['Normal']);ground.data.materials.append(mat)
scene.render.engine='CYCLES';scene.render.use_persistent_data=args.cinematic;scene.render.fps=24;scene.cycles.device='CPU';scene.cycles.samples=args.samples;scene.cycles.use_denoising=False
scene.cycles.use_adaptive_sampling=True;scene.cycles.adaptive_threshold=.016
scene.render.resolution_x=args.width;scene.render.resolution_y=args.height;scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG';scene.render.film_transparent=False;scene.view_settings.view_transform='AgX'
world=bpy.data.worlds.new('Illustrative scene sky');world.use_nodes=True;scene.world=world
wn=world.node_tree.nodes;bg=wn.get('Background');sky=wn.new('ShaderNodeTexSky');sky.sky_type='NISHITA';sky.sun_disc=False;world.node_tree.links.new(sky.outputs['Color'],bg.inputs['Color'])
sun_data=bpy.data.lights.new('Stylized sun','SUN');sun=bpy.data.objects.new('Stylized sun',sun_data);scene.collection.objects.link(sun);sun_data.angle=math.radians(7)
fill_data=bpy.data.lights.new('Illustrative soft fill','AREA');fill=bpy.data.objects.new('Illustrative soft fill',fill_data);scene.collection.objects.link(fill);fill_data.shape='DISK';fill_data.size=1.6
camera_data=bpy.data.cameras.new('Scene recipe camera');camera=bpy.data.objects.new('Scene recipe camera',camera_data);scene.collection.objects.link(camera);scene.camera=camera;camera_data.sensor_width=36;camera_data.clip_end=max(300,extent*8)
def look(o,target):o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
renders=[]
for i in indices:
 q=shots[i];camera.location=q['eye'];camera_data.lens=q['lens'];look(camera,q['target'])
 if q['mood']=='day':elev,az,strength,energy,col=42,228,.28,2.1,(1,.91,.78)
 elif q['mood']=='golden':elev,az,strength,energy,col=24,220,.22,2.0,(1,.73,.48)
 else:elev,az,strength,energy,col=5,260,.025,.06,(.55,.66,1)
 if not args.cinematic or q['cut']:
  sky.sun_elevation=math.radians(elev);sky.sun_rotation=math.radians(az);bg.inputs['Strength'].default_value=strength
 direction=Vector((math.cos(math.radians(elev))*math.cos(math.radians(az)),math.cos(math.radians(elev))*math.sin(math.radians(az)),math.sin(math.radians(elev))))
 sun.rotation_euler=(-direction).to_track_quat('-Z','Y').to_euler();sun_data.energy=energy;sun_data.color=col
 fill.hide_render=q['fill']=='none';fill.location=Vector(q['eye'])+Vector((0,0,.20));look(fill,q['target']);fill_data.energy=220 if q['mood']=='golden' else (100 if q['mood']=='day' else 300);fill_data.color=(1,.88,.75)
 path=out/name_for(i);scene.render.filepath=str(path);start=time.monotonic();bpy.ops.render.render(write_still=True)
 require(path.is_file() and path.stat().st_size>1000,'Render file missing')
 renders.append({'shot':i+1,'file':path.name,'name':q['name'],'eye':q['eye'],'target':q['target'],'lensMm':q['lens'],'mood':q['mood'],'seconds':round(time.monotonic()-start,2),'sha256':hashlib.sha256(path.read_bytes()).hexdigest()})
 if args.cinematic:renders[-1].update({'frame':i+1,'time':i/24,'clip':q['clip'],'cut':q['cut']})
evidence={'format':'archistudio-visual-scene-render-evidence','version':1,'glbSHA256':hashlib.sha256(raw).hexdigest(),'sourceSHA256':recipe['sourceSHA256'],'blender':bpy.app.version_string,'engine':'CYCLES','device':'CPU','resolution':[args.width,args.height],'samples':args.samples,'denoise':False,'sourceMeshCount':len(source_mesh),'stagingMeshCount':len(staged),'authoredObjectCount':len(recipe['objects']),'sourceBoundsMetresZUp':src_bounds,'materials':materials,'renders':renders,'limitations':'Illustrative environment, staging and lights only; no source geometry edits, geolocated terrain, calibrated daylight, engineering fit or client quality certification.'}
if args.cinematic:evidence.update({'format':'archistudio-cinematic-frame-evidence','fps':24,'frameCount':len(shots),'sceneSHA256':cinematic['sceneSHA256'],'sequence':cinematic})
(out/evidence_name).write_text(json.dumps(evidence,indent=2))
print('ARCHISTUDIO_SCENE_EVIDENCE',json.dumps(evidence))
