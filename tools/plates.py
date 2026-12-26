"""Render catalogue illustrations from the same GLB geometry with OpenGL."""
import json,struct,math
from pathlib import Path
import numpy as np,moderngl
from PIL import Image
from build_models import ROOT,RAW
out=ROOT/'public'/'plates';out.mkdir(exist_ok=True)
rows={i['id']:i for i in json.loads((ROOT/'public/models/catalog.json').read_text())}
ctx=moderngl.create_standalone_context()
prog=ctx.program(vertex_shader="""#version 330
in vec3 p; in vec3 n; uniform mat4 transform; uniform mat3 rot; out vec3 norm; out vec3 pos;
void main(){gl_Position=transform*vec4(p,1.);norm=rot*n;pos=p;}""",fragment_shader="""#version 330
in vec3 norm; in vec3 pos; uniform vec3 color; out vec4 frag;
void main(){vec3 N=normalize(norm);float d=max(dot(N,normalize(vec3(-.55,.8,1.))),0.);float rim=pow(1.-abs(N.z),3.);float l=.34+.8*d;frag=vec4(color*l+vec3(.13,.105,.085)*rim,1.);}""")
meshes={}
for sys in ['cardiac','nervous','muscular','skeletal','respiratory','digestive','urinary','immune','endocrine','skin','reproductive','sensory']:
 b=(RAW/(sys+'.glb')).read_bytes();size=struct.unpack_from('<I',b,12)[0];j=json.loads(b[20:20+size]);data=b[28+size:]
 def acc(i):
  a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];return np.frombuffer(data,dtype={5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']],count=a['count']*(3 if a['type']=='VEC3' else 1),offset=v['byteOffset'])
 for mesh in j['meshes']:
  pr=mesh['primitives'][0];k=mesh['name'];meshes[k]=(acc(pr['attributes']['POSITION']).reshape(-1,3),acc(pr['attributes']['NORMAL']).reshape(-1,3),acc(pr['indices']))
def plate(name,ids,angle=0,tilt=0):
 ids=[i for i in ids if i in meshes]
 if not ids:return
 co,si=np.cos(angle),np.sin(angle);ct,st=np.cos(tilt),np.sin(tilt)
 R=np.array([[co,0,si],[si*st,ct,-co*st],[-si*ct,st,co*ct]])
 points=np.concatenate([meshes[i][0] for i in ids]);pts=points@R.T
 lo,hi=pts.min(0),pts.max(0);center=(hi+lo)*.5;sc=1.86/max(hi[:2]-lo[:2])
 M=np.eye(4);M[:3,:3]=R;M[:3,3]=-center;M[:2]*=sc;M[2]*=-.8/max(.001,hi[2]-lo[2])
 fbo=ctx.simple_framebuffer((640,640),components=4);fbo.use();ctx.enable(moderngl.DEPTH_TEST);fbo.clear(0,0,0,0)
 prog['transform'].write(M.T.astype('f4').tobytes());prog['rot'].write(R.T.astype('f4').tobytes())
 for k in ids:
  v,n,idx=meshes[k];s=rows[k]['sys'];nm=rows[k]['name']
  c={'cardiac':'bd6250','respiratory':'bf8a83','nervous':'c49986','skeletal':'d9c7a8','digestive':'ae7463','urinary':'ad6652','muscular':'b57161','skin':'d4ad89','immune':'986981','endocrine':'bc9860','sensory':'cfbba8','reproductive':'ac7f75'}[s]
  if ('vein' in nm or 'vena cava' in nm):c='677d94'
  if 'artery' in nm or 'aorta' in nm:c='d17f64'
  if 'bronch' in nm or 'trachea' in nm:c='cdb4a2'
  prog['color'].value=tuple(int(c[i:i+2],16)/255 for i in (0,2,4))
  vb=ctx.buffer(np.column_stack((v,n)).astype('f4').tobytes());ib=ctx.buffer(idx.astype('u4').tobytes());vao=ctx.vertex_array(prog,[(vb,'3f 3f','p','n')],ib)
  vao.render();vao.release();ib.release();vb.release()
 im=Image.frombytes('RGBA',(640,640),fbo.read(components=4)).transpose(Image.Transpose.FLIP_TOP_BOTTOM)
 im.resize((448,448),Image.Resampling.LANCZOS).save(out/(name+'.webp'),quality=92);fbo.release()
def numeric(k):return int(k[2:]) if k.startswith('FJ') and k[2:].isdigit() else 0
heart=[k for k in rows if 2417<=numeric(k)<=2439 or 2631<=numeric(k)<=2737]
plate('heart',heart+['FJ3413','FJ3411'],.34,-.13)
brain=[k for k in rows if 1740<=numeric(k)<=1830 and rows[k]['sys']=='nervous']
plate('brain',brain,-1.12,.12)
lungs=[k for k in rows if k in ['FMA7333','FMA7337','FMA7370','FMA7371','FMA7383','FJ2541','FJ2450','FJ2539']]
plate('lungs',lungs,-.25)
plate('liver',[k for k in rows if 2816<=numeric(k)<=2824 and k!='FJ2817'],.25)
plate('skull',[k for k,v in rows.items() if v['sys']=='skeletal' and v['box'][0][1]>1.39],-.44)
for key in ['FJ2564','FJ3145','FJ3259','FJ3149','FJ2561','FJ1796','FJ3142','FJ2810','FJ1317','FJ1433','FJ2541','FJ2573','FJ3144','FJ2566','FJ1781','FJ1478','FJ3200','FJ2563','FJ2817','FJ3413']:
 plate(key,[key],.25)
print('Rendered',len(list(out.glob('*.webp'))),'plates')

