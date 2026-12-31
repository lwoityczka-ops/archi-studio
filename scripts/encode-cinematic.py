#!/usr/bin/env python3
"""Verify local Cycles frame evidence and encode a silent constant-rate MP4.
Only reviewed local frames; no external input, shell, soundtrack or overwrite.
"""
import argparse, hashlib, json, math, struct, subprocess, tempfile
from fractions import Fraction
from pathlib import Path
def require(ok,why):
 if not ok:raise ValueError(why)
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('frames',type=Path);p.add_argument('output',type=Path);p.add_argument('--expected',type=Path,help='Optional independent JS frame plan');args=p.parse_args()
 root=args.frames.resolve();out=args.output.resolve();report=out.with_suffix('.evidence.json')
 require(out.suffix=='.mp4' and out.parent.is_dir() and not out.exists() and not report.exists(),'Choose a new MP4 and evidence path')
 manifest=root/'cinematic-frame-evidence.json';require(manifest.is_file() and manifest.stat().st_size<=2_000_000,'Frame evidence budget')
 e=json.loads(manifest.read_bytes());n=e['frameCount'];w,h=e['resolution']
 require(e['format']=='archistudio-cinematic-frame-evidence' and e['engine']=='CYCLES' and e['fps']==24 and type(n) is int and 12<=n<=480 and type(w) is int and type(h) is int and 320<=w<=1280 and 180<=h<=720 and w%2==h%2==0,'Frame format and budget')
 require(len(e['renders'])==n and len(list(root.glob('frame-*.png')))==n,'Frame count')
 expected=None
 if args.expected:
  require(args.expected.stat().st_size<=1_000_000,'Independent frame plan budget');expected=json.loads(args.expected.read_bytes());require(len(expected)==n,'Independent plan count')
 unique=set()
 for i,x in enumerate(e['renders'],1):
  name=f'frame-{i:06}.png';path=root/name
  require(x['frame']==i and x['file']==name and math.isclose(x['time'],(i-1)/24,abs_tol=1e-10),'Frame order/timing')
  require(path.is_file() and not path.is_symlink() and 33<=path.stat().st_size<=8_000_000,'Frame file budget')
  with path.open('rb') as f:head=f.read(24)
  require(head[:8]==b'\x89PNG\r\n\x1a\n' and struct.unpack('>2I',head[16:24])==(w,h) and digest(path)==x['sha256'],'Frame PNG dimensions/hash')
  unique.add(x['sha256'])
  if expected:
   q=expected[i-1];require(q['frame']==i and q['clip']==x['clip'] and q['cut']==x['cut'] and q['mood']==x['mood'] and math.isclose(q['time'],x['time'],abs_tol=1e-10) and math.isclose(q['lens'],x['lensMm'],abs_tol=1e-10) and all(math.isclose(a,b,abs_tol=1e-9) for key in ['eye','target'] for a,b in zip(q[key],x[key])),'Independent frame pose mismatch')
 # Work in a unique temporary directory; publish only after actual decoding and probe.
 with tempfile.TemporaryDirectory(dir=out.parent,prefix='.cinematic-') as d:
  tmp=Path(d)/'encoded.mp4'
  subprocess.run(['ffmpeg','-nostdin','-v','error','-n','-framerate','24','-start_number','1','-i',str(root/'frame-%06d.png'),'-frames:v',str(n),'-c:v','libx264','-threads','4','-pix_fmt','yuv420p','-crf','19','-movflags','+faststart','-an',str(tmp)],check=True,timeout=600)
  probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-count_frames','-show_streams','-show_format','-of','json',str(tmp)],timeout=120))
  require(len(probe['streams'])==1,'Expected a silent video-only stream');v=probe['streams'][0]
  require(v['codec_name']=='h264' and v['pix_fmt']=='yuv420p' and (v['width'],v['height'])==(w,h) and Fraction(v['avg_frame_rate'])==24 and Fraction(v['r_frame_rate'])==24 and int(v['nb_read_frames'])==n and abs(float(v['duration'])-n/24)<.001 and abs(float(probe['format']['duration'])-n/24)<.002,'Encoded stream verification')
  subprocess.run(['ffmpeg','-nostdin','-v','error','-xerror','-i',str(tmp),'-f','null','-'],check=True,timeout=120)
  # Hard link atomically fails if the target has appeared since validation.
  out.hardlink_to(tmp)
 r={'format':'archistudio-cinematic-video-evidence','version':1,'glbSHA256':e['glbSHA256'],'sourceSHA256':e['sourceSHA256'],'sceneSHA256':e['sceneSHA256'],'blender':e['blender'],'engine':e['engine'],'device':e['device'],'samples':e['samples'],'denoise':e['denoise'],'resolution':[w,h],'frames':n,'fps':24,'durationSeconds':n/24,'codec':'h264','pixelFormat':'yuv420p','audioStreams':0,'uniquePngHashes':len(unique),'independentPoseComparison':expected is not None,'decodedWithoutError':True,'renderSeconds':round(sum(r['seconds'] for r in e['renders']),2),'sourceMeshCount':e['sourceMeshCount'],'stagingMeshCount':e['stagingMeshCount'],'cutsAtFrames':[r['frame'] for r in e['renders'] if r['cut']],'firstFrameSHA256':e['renders'][0]['sha256'],'lastFrameSHA256':e['renders'][-1]['sha256'],'mp4SHA256':digest(out),'mp4Bytes':out.stat().st_size,'ffmpeg':subprocess.check_output(['ffmpeg','-version'],text=True).splitlines()[0],'ffprobe':subprocess.check_output(['ffprobe','-version'],text=True).splitlines()[0]}
 with report.open('x') as f:json.dump(r,f,indent=2)
 print(json.dumps(r,indent=2))
if __name__=='__main__':main()
