import json,struct,numpy as np
CT={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32}
NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def load(p):
    b=open(p,'rb').read(); l=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+l]); o=20+l; bl=struct.unpack('<I',b[o:o+4])[0]; return j,b[o+8:o+8+bl]
def acc(j,B,i):
    a=j['accessors'][i]; bv=j['bufferViews'][a['bufferView']]; o=bv.get('byteOffset',0)+a.get('byteOffset',0); n=NC[a['type']]; t=CT[a['componentType']]
    st=bv.get('byteStride',0); sz=np.dtype(t).itemsize*n
    if st and st!=sz: return np.stack([np.frombuffer(B,t,n,o+k*st) for k in range(a['count'])])
    r=np.frombuffer(B,t,a['count']*n,o); return r.reshape(-1,n) if n>1 else r
# modelos entregues em outra unidade: traz para a mesma ordem de grandeza dos demais (corpo ~10 unidades)
PRE={'pampa':.635,'austriaco':.605,'orodormeu':5.25}
SOBE={'orodormeu':.955}   # malha centrada na origem: põe o chão em y = 0
def mesh(p):
    import os; pre=PRE.get(os.path.basename(p)[:-4],1.)
    sobe=np.array([0,SOBE.get(os.path.basename(p)[:-4],0.),0]); j,B=load(p); pr=j['meshes'][0]['primitives'][0]; at=pr['attributes']
    im=[B[j['bufferViews'][i['bufferView']].get('byteOffset',0):][:j['bufferViews'][i['bufferView']]['byteLength']] for i in j['images']]
    m=j['materials'][0]; tx=lambda k:im[j['textures'][k]['source']]
    return dict(P=acc(j,B,at['POSITION']).astype(float)*pre+sobe,N=acc(j,B,at['NORMAL']).astype(float),UV=acc(j,B,at['TEXCOORD_0']).astype(float),F=acc(j,B,pr['indices']).astype(int).reshape(-1,3),
      normal=tx(m['normalTexture']['index']),base=tx(m['pbrMetallicRoughness']['baseColorTexture']['index']),mr=tx(m['pbrMetallicRoughness']['metallicRoughnessTexture']['index']))
