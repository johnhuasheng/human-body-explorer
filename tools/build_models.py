"""Convert registered source surfaces to Y-up metre coordinates and two mesh LODs."""
from pathlib import Path
import json, re, struct, zipfile, hashlib
from collections import defaultdict
import numpy as np
import fast_simplification as simplify
from download import CACHE
ROOT=CACHE.parent
OUT=ROOT/'public'/'models'
RAW=CACHE/'glb'
RAW.mkdir(exist_ok=True);OUT.mkdir(parents=True,exist_ok=True)
groups=defaultdict(set)
for kind in ['isa','partof']:
    for row in (CACHE/f'{kind}_element_parts.txt').read_text().splitlines()[1:]:
        concept,name,element=row.split('\t');groups[name].add(element)
def classify(k,n):
    num=int(re.search(r'\d+',k)[0])
    if k.startswith('FMA'):return 'respiratory' if ('lobe' in n and 'lung' in n) else 'nervous' if 'spinal cord' in n else 'muscular'
    if 'interosseous membrane' in n or 'plantar ligament' in n:return 'skeletal'
    if num in range(2816,2825) or 'hepatic duct' in n or 'bile duct' in n:return 'digestive'
    if num in range(2417,2440) or k in groups['heart'] or 'artery' in n or 'aorta' in n or 'vena cava' in n or 'vein' in n or k in groups['cardiovascular system']:return 'cardiac'
    if num in [3129,3130,1795,1796]:return 'endocrine'
    if num in [2561,3150,3151]:return 'immune'
    if 3132<=num<=3143:return 'reproductive'
    if 3144<=num<=3149:return 'urinary'
    if num in range(2440,2542) or 'bronch' in n:return 'respiratory'
    if num in range(2563,2631) or num in range(2816,2825) or 'pancreas' in n or 'tongue'==n:return 'digestive'
    if k in groups['bone organ'] or (3152<=num<=3395) or 'costal cartilage' in n or 'tooth' in n:return 'skeletal'
    if 'nerve' in n or k in groups['brain'] or 1729<=num<=1842:return 'nervous'
    if 1284<=num<1383 and any(x in n for x in ['iris','lens','sclera','cornea','retina','vitreous']):return 'sensory'
    if num in [2810,2811,2812,2813,2814,2815]:return 'skin'
    if k in groups['muscle organ'] or 1383<=num<=1601 or num==3131:return 'muscular'
    return None
def parse_obj(s):
    v=np.fromstring(' '.join(re.findall(r'^v ([^\r\n]+)',s,re.M)),sep=' ',dtype=np.float32).reshape(-1,3)
    faces=re.findall(r'^f ([^\r\n]+)',s,re.M)
    f=np.fromstring(' '.join(re.sub(r'/[^\s]*','',r) for r in faces),sep=' ',dtype=np.int32).reshape(-1,3)-1
    return v,f
def normal(v,f):
    a,b,c=v[f[:,0]],v[f[:,1]],v[f[:,2]]
    ns=np.cross(b-a,c-a)
    N=np.zeros_like(v)
    for i in range(3):np.add.at(N,f[:,i],ns)
    return N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-12)
def weld(v,f):
    # OBJ exporters may repeat positions at hard seams. Weld only exact coincidences.
    v,remap=np.unique(v,axis=0,return_inverse=True)
    f=remap[f].astype(np.int32)
    keep=(f[:,0]!=f[:,1]) & (f[:,1]!=f[:,2]) & (f[:,2]!=f[:,0])
    return v,f[keep]

def surface_tone(v,f,n):
    # The signed one-ring displacement darkens existing concave folds.
    disp=np.zeros_like(v); lengths=np.zeros(len(v),dtype=np.float32)
    for a,b in [(0,1),(1,2),(2,0)]:
        i,j=f[:,a],f[:,b];delta=v[j]-v[i];length=np.linalg.norm(delta,axis=1)
        np.add.at(disp,i,delta);np.add.at(disp,j,-delta)
        np.add.at(lengths,i,length);np.add.at(lengths,j,length)
    curvature=np.sum(disp*n,axis=1)/np.maximum(lengths,1e-9)
    tone=np.clip(1-1.9*np.maximum(curvature,0),.64,1)
    return np.repeat((tone*255).round().astype('uint8')[:,None],3,axis=1)
def lod(v,f,cap):
    if len(f)>cap:
        v,f=simplify.simplify(v.astype('float64'),f,target_count=cap)
    return np.asarray(v,dtype='<f4'),f.astype('<u4')
class GLB:
    def __init__(self):
        self.data=bytearray();self.d={'asset':{'version':'2.0','generator':'Lifeform museum importer'},'scene':0,'scenes':[{'nodes':[]}],'nodes':[],'meshes':[],'accessors':[],'bufferViews':[]}
    def accessor(self,a,typ,comp,bounds=False):
        d=self.d
        self.data.extend(bytes((-len(self.data))%4));off=len(self.data);buf=a.tobytes();self.data.extend(buf)
        i=len(d['bufferViews']);d['bufferViews'].append({'buffer':0,'byteOffset':off,'byteLength':len(buf)})
        ac={'bufferView':i,'componentType':comp,'count':len(a),'type':typ}
        if bounds:ac.update(min=a.min(0).tolist(),max=a.max(0).tolist())
        d['accessors'].append(ac);return len(d['accessors'])-1
    def add(self,k,v,f):
        normals=normal(v,f);p=self.accessor(v,'VEC3',5126,True);n=self.accessor(normals,'VEC3',5126);color=self.accessor(surface_tone(v,f,normals),'VEC3',5121);self.d['accessors'][color]['normalized']=True;idx=self.accessor(f.ravel().astype('<u2') if len(v)<65536 else f.ravel(),'SCALAR',5123 if len(v)<65536 else 5125)
        i=len(self.d['nodes']);self.d['scenes'][0]['nodes'].append(i);self.d['nodes'].append({'name':k,'mesh':i})
        self.d['meshes'].append({'name':k,'primitives':[{'attributes':{'POSITION':p,'NORMAL':n,'COLOR_0':color},'indices':idx}]})
    def save(self,p):
        self.data.extend(bytes((-len(self.data))%4));self.d['buffers']=[{'byteLength':len(self.data)}]
        b=json.dumps(self.d,separators=(',',':')).encode();b+=b' '*((-len(b))%4)
        p.write_bytes(struct.pack('<4sII',b'glTF',2,28+len(b)+len(self.data))+struct.pack('<I4s',len(b),b'JSON')+b+struct.pack('<I4s',len(self.data),b'BIN\0')+self.data)
def build():
    studies=defaultdict(GLB);glbs=defaultdict(GLB);catalog=[];seen=set()
    def add(k,n,concept,s,v,f):
        if k in seen:return
        seen.add(k)
        # Both archive revisions use patient-left +X, posterior +Y, superior +Z.
        v=v[:,[0,2,1]].copy()/1000;v[:,2]*=-1;v[:,2]-=.1
        bounds=[v.min(0).tolist(),v.max(0).tolist()]
        v,f=weld(v,f)
        if not len(f):raise ValueError(f'Empty topology for {k}')
        featured=k in ['FJ2428','FJ2438','FJ2439','FJ3200','FJ1781','FJ3131','FJ3413','FJ3411'] or k.startswith('FMA')
        cap=52000 if featured or n=='skin' else 12000 if s in ['muscular','nervous','skeletal'] else 5000
        lite_cap=10000 if n=='skin' else 4600 if featured else 1850 if s in ['skeletal','muscular'] else 1150
        v,f=lod(v,f,cap);glbs[s].add(k,v,f)
        number=int(re.search(r'\d+',k)[0])
        if k.startswith('FJ') and (2417<=number<=2439 or 2631<=number<=2737 or k in ['FJ3413','FJ3411','FJ2966']):studies['heart'].add(k,v,f)
        if k in ['FMA7333','FMA7337','FMA7370','FMA7371','FMA7383','FJ2450','FJ2539','FJ2541','FJ3131']:studies['lungs'].add(k,v,f)
        lv,lf=lod(v,f,min(lite_cap,max(60,int(len(f)*.56))));glbs[s+'-lite'].add(k,lv,lf)
        catalog.append(dict(id=k,name=n,fma=concept,sys=s,box=np.round(bounds,5).tolist(),tri=len(f),revision='3.0' if k.startswith('FMA') else '4.0'))
    for kind in ['isa','partof']:
        z=zipfile.ZipFile(CACHE/f'{kind}_BP3D_4.0_obj_99.zip')
        for file in z.namelist():
            if not file.endswith('.obj'):continue
            k=Path(file).stem
            if k in seen:continue
            with z.open(file) as stream:
                head=stream.read(1200).decode();m=re.search(r'# English name : ([^\r\n]+)',head)
                if not m:continue
                n=m[1].strip().lower();s=classify(k,n)
                if not s:continue
                v,f=parse_obj(head+stream.read().decode());add(k,n,re.search(r'# Concept ID : (\w+)',head)[1],s,v,f)
    for k,n in json.loads((CACHE/'v3/names.json').read_text()).items():
        buf=(CACHE/'v3'/f'{k}.stl').read_bytes()
        raw=np.frombuffer(buf,dtype=np.dtype([('n','<f4',3),('v','<f4',(3,3)),('a','<u2')]),offset=84)['v'].reshape(-1,3)
        v,indices=np.unique(raw,axis=0,return_inverse=True);add(k,n,k,classify(k,n),v,indices.reshape(-1,3))
    study_raw=CACHE/'study-glb';study_raw.mkdir(exist_ok=True)
    for name,model in studies.items():model.save(study_raw/(name+'.glb'))
    for s,b in glbs.items():b.save(RAW/(s+'.glb'))
    (OUT/'catalog.json').write_text(json.dumps(catalog,separators=(',',':')))
    hashes={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in CACHE.glob('*_99.zip')}
    (ROOT/'docs/source-hashes.json').write_text(json.dumps(hashes,indent=2))
    print(len(catalog),'elements,',sum(i['tri'] for i in catalog),'triangles')
if __name__=='__main__':build()

