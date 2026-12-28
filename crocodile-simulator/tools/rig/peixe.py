"""Esqueleto do Mawsonia: tronco, cabeca, mandibula, branquias, 8 segmentos de cauda e nadadeiras independentes."""
import sys,io,numpy as np
from glb import *; from geo import *; from glbw import write; from PIL import Image
def sstep(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
n='mawsonia'; COMP=2.5
m=mesh(f'in/{n}.glb'); V,inv=weld(m['P']); F=inv[m['F']]; S=Surf(V,F); sc=COMP/np.ptp(V[:,2]); Y0=.92
B=[('corpo',(0,Y0,.45),None),('cabeca',(0,Y0-.06,1.00),'corpo'),('mandibula',(0,.62,1.32),'cabeca'),('branquias',(0,.68,1.12),'cabeca')]
NT=8; zt=np.linspace(.10,-1.62,NT+1); 
for i in range(NT): B.append((f'cauda_{i+1:02d}',(0,Y0-.05*i/NT,zt[i]),f'cauda_{i:02d}' if i else 'corpo'))
# nadadeira: base, ponta, comprimento ate a base (geodesico), osso pai
N={'dorsal_1':((0,1.36,.62),(0,1.90,.46),.56,'corpo'),'dorsal_2':((0,1.26,-.18),(0,1.73,-.62),.62,'cauda_02'),'peitoral_E':((.27,.62,.72),(.31,.65,.23),.47,'corpo'),'peitoral_D':((-.27,.62,.72),(-.31,.65,.23),.47,'corpo'),
   'pelvica':((0,.36,.56),(0,.01,.09),.52,'corpo'),'anal':((0,.42,-.24),(0,.10,-.70),.50,'cauda_02')}
for k,(b,_,_,p) in N.items(): B.append((k,b,p))
idx={b[0]:i for i,b in enumerate(B)}; W=np.zeros((len(V),len(B))); z=V[:,2]
seq=['cauda_%02d'%i for i in range(NT,0,-1)]+['corpo','cabeca']; bd=np.r_[zt[1:NT][::-1],.10,1.00]; hw=np.r_[np.full(NT,.11),.16]
up=[np.ones(len(V))]+[sstep(b-h,b+h,z) for b,h in zip(bd,hw)]+[np.zeros(len(V))]
for k,nm in enumerate(seq): W[:,idx[nm]]=up[k]-up[k+1]
# mandibula: boca esculpida aberta
h=np.array([.62,1.32]); th=np.degrees(np.arctan2(V[:,1]-h[0],z-h[1])); fr=z>1.53; one=fr&(th<-7); zero=(fr&(th>=-7))|(z<1.02)|((z<=1.53)&(V[:,1]>.66)); fx=np.where(one|zero)[0]; jaw=np.clip(S.harmonic(fx,one[fx].astype(float)),0,1); W*=(1-jaw)[:,None]; W[:,idx['mandibula']]+=jaw
# branquias (abrem para os lados ao respirar)
g=.75*np.exp(-((z-1.08)/.17)**2)*np.exp(-((V[:,1]-.70)/.24)**2)*sstep(.10,.24,np.abs(V[:,0]))*(1-jaw); W*=(1-g)[:,None]; W[:,idx['branquias']]+=g
for k,(b,t,L,p) in N.items():
    tip=int(np.argmin(np.linalg.norm(V-np.array(t),axis=1))); d=S.geod(tip); w=1-sstep(L-.16,L+.05,d); W*=(1-w)[:,None]; W[:,idx[k]]+=w; print(k,'ponta',V[tip].round(2),'verts',(w>.5).sum())
W/=W.sum(1,keepdims=True)
def top4(W):
    o=np.argsort(-W,axis=1)[:,:4]; w=np.take_along_axis(W,o,1); w[w<.01]=0; w/=w.sum(1,keepdims=True); q=np.round(w*255).astype(int); q[:,0]+=255-q.sum(1); return np.where(q>0,o,0).astype(np.uint8),q.astype(np.uint8)
j,w=top4(W[inv]); nodes=[];ibm=[]; c0=np.array([0,Y0,0])
for nm,p,pa in B:
    p=np.array(p,float); q=p-(np.array(B[idx[pa]][1]) if pa else 0); nodes.append(dict(name=nm,translation=(q*sc).round(6).tolist())); I=np.eye(4); I[3,:3]=-p*sc; ibm.append(I.ravel())
for i,(nm,p,pa) in enumerate(B):
    if pa: nodes[idx[pa]].setdefault('children',[]).append(i)
nodes[0]['extras']=dict(nome=n,escala=sc,comprimento=COMP,altura_eixo=Y0*sc,ventre=float((Y0-.36)*sc),dorso=float((1.36-Y0)*sc),focinho=[0,.72*sc,float(z.max()*sc)],boca_repouso=26,altura=float(np.ptp(V[:,1])*sc)); nodes.append(dict(name='malha',mesh=0,skin=0))
def tex(k,size,q): b=io.BytesIO(); Image.open(f'in/{n}_{k}.png').convert('RGB').resize((size,size),Image.LANCZOS).save(b,'WEBP',quality=q,method=6); return b.getvalue()
im=[(tex('base',1024,86),'image/webp','cor'),(tex('normal',1024,86),'image/webp','normal'),(tex('mr',512,80),'image/webp','rugosidade')]
Nn=m['N']/np.linalg.norm(m['N'],axis=1,keepdims=True)
write(f'out/{n}.glb',[dict(attrs=dict(POSITION=(m['P']*sc).astype(np.float32),NORMAL=Nn.astype(np.float32),TEXCOORD_0=m['UV'].astype(np.float32),JOINTS_0=j,WEIGHTS_0=w),idx=m['F'],material=0)],nodes=dict(nodes=nodes,roots=[0,len(nodes)-1]),skin=dict(joints=list(range(len(B))),ibm=np.array(ibm)),images=im,materials=[dict(name='pele',doubleSided=True,pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),metallicRoughnessTexture=dict(index=2),metallicFactor=0,roughnessFactor=1),normalTexture=dict(index=1))])
import os; print('OK ossos',len(B),'MB %.2f'%(os.path.getsize(f'out/{n}.glb')/1e6),'escala',sc)
