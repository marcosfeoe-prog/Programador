import json,struct,numpy as np
def write(path,prims,nodes=None,skin=None,images=(),materials=None,extras=None,textures=None):
    """prims: lista de dict(attrs={nome:array},idx,material)"""
    buf=bytearray(); bv=[]; ac=[]
    def add(a,target=None,mm=False):
        while len(buf)%4: buf.append(0)
        a=np.ascontiguousarray(a); bv.append(dict(buffer=0,byteOffset=len(buf),byteLength=a.nbytes,**({'target':target} if target else {}))); buf.extend(a.tobytes())
        ct={'f':5126,'B':5121,'H':5123,'I':5125,'b':5120,'h':5122}[a.dtype.char]; ty={1:'SCALAR',2:'VEC2',3:'VEC3',4:'VEC4',16:'MAT4'}[1 if a.ndim==1 else a.shape[1]]
        d=dict(bufferView=len(bv)-1,componentType=ct,count=len(a),type=ty)
        if mm: d['min']=a.min(0).tolist(); d['max']=a.max(0).tolist()
        ac.append(d); return len(ac)-1
    P=[]
    for p in prims:
        at={}
        for k,a in p['attrs'].items():
            i=add(a,34962,k=='POSITION'); at[k]=i
            if a.dtype.char in 'Bbh' and k not in('JOINTS_0',): ac[i]['normalized']=True
        P.append(dict(attributes=at,indices=add(p['idx'].ravel().astype(np.uint16 if p['idx'].max()<65535 else np.uint32),34963),material=p.get('material',0)))
    j=dict(asset=dict(version='2.0',generator='crocodile-simulator rig pipeline'),scene=0,meshes=[dict(name='corpo',primitives=P)],accessors=ac,bufferViews=bv)
    if nodes is None: j['nodes']=[dict(mesh=0)]; j['scenes']=[dict(nodes=[0])]
    else:
        j['nodes']=nodes['nodes']; j['scenes']=[dict(nodes=nodes['roots'])]; ibm=add(skin['ibm'].astype(np.float32)); j['skins']=[dict(joints=skin['joints'],inverseBindMatrices=ibm,skeleton=skin['joints'][0])]
    if images:
        j['images']=[]; 
        for data,mt,nm in images:
            while len(buf)%4: buf.append(0)
            bv.append(dict(buffer=0,byteOffset=len(buf),byteLength=len(data))); buf.extend(data); j['images'].append(dict(bufferView=len(bv)-1,mimeType=mt,name=nm))
        j['samplers']=[dict(magFilter=9729,minFilter=9987)]; j['textures']=textures or [dict(source=i,sampler=0) for i in range(len(images))]
        if any(mt=='image/webp' for _,mt,_ in images):
            j['extensionsUsed']=['EXT_texture_webp']; j['extensionsRequired']=['EXT_texture_webp']; j['textures']=[dict(sampler=0,extensions=dict(EXT_texture_webp=dict(source=i))) for i in range(len(images))]
    j['materials']=materials or [dict(name='m')]
    if extras: j['extras']=extras
    while len(buf)%4: buf.append(0)
    j['buffers']=[dict(byteLength=len(buf))]; js=json.dumps(j,separators=(',',':')).encode(); js+=b' '*(-len(js)%4)
    open(path,'wb').write(struct.pack('<III',0x46546C67,2,28+len(js)+len(buf))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(buf),0x004E4942)+bytes(buf))
