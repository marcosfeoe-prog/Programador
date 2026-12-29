import sys
from lat import *; from scipy.ndimage import gaussian_filter1d as gf
LIP={'sentinel':dict(zc=5.55,L=[(5.0,1.12),(5.5,1.12),(5.7,1.165),(5.85,1.13),(5.95,1.04),(6.05,.96),(6.2,.90),(6.35,.90),(6.45,.89),(6.55,.84),(6.7,.83),(6.8,.88),(6.9,.88),(7.0,.86),(7.1,.90),(7.2,.92)]),
     'alligator':dict(zc=3.75,L=[(3.2,1.36),(3.7,1.37),(4.0,1.35),(4.2,1.30),(4.35,1.25),(4.6,1.25),(4.8,1.21),(5.0,1.20),(5.15,1.25),(5.3,1.25),(5.5,1.23),(5.7,1.23)]),
     'pampa':dict(zc=4.12,L=[(3.8,.52),(4.1,.50),(4.3,.48),(4.6,.48),(4.9,.49),(5.15,.50)])}
def planform(n,V):
    """contorno (x,z) do focinho na altura do labio, para cada lado -> polilinha + comprimento de arco (u=0 na frente)"""
    l=np.array(LIP[n]['L']); ly=np.interp(V[:,2],l[:,0],l[:,1]); q=(np.abs(V[:,1]-ly)<.11)&(V[:,2]>l[0,0]-.05); P=V[q]; zc=l[0,0]; cz=P[:,2].max()-.32
    # polar em torno de um eixo recuado
    out={}
    th=np.degrees(np.arctan2(P[:,0],P[:,2]-cz)); r=np.hypot(P[:,0],P[:,2]-cz); f=P[:,2]>cz-.02
    ang=np.linspace(-90,90,61); rr=[]
    for a in ang:
        s=f&(np.abs(th-a)<7); rr.append(np.percentile(r[s],75) if s.any() else np.nan)
    rr=np.array(rr); b=np.isfinite(rr); rr=gf(np.interp(ang,ang[b],rr[b]),1.2); front=np.c_[rr*np.sin(np.radians(ang)),cz+rr*np.cos(np.radians(ang))]
    zz=np.arange(cz-.04,zc,-.05); side={}
    for sd in (1,-1):
        xs=[]
        for z in zz:
            s=(np.abs(P[:,2]-z)<.07)&(P[:,0]*sd>0); xs.append(np.percentile(P[s,0]*sd,75) if s.any() else np.nan)
        xs=np.array(xs); b=np.isfinite(xs); side[sd]=np.c_[sd*gf(np.interp(-zz,-zz[b],xs[b]),1.0),zz]
    pl=np.vstack([side[-1][::-1],front,side[1]]); d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(pl,axis=0),axis=1))]
    i0=len(side[-1])+30; g=np.arange(d[0]-d[i0],d[-1]-d[i0],.01); pl=np.stack([np.interp(g+d[i0],d,pl[:,k]) for k in(0,1)],1); return g,pl
def proj(V,g,pl):
    from scipy.spatial import cKDTree
    i=cKDTree(pl).query(V[:,[0,2]])[1]; T=np.gradient(pl,axis=0); T/=np.linalg.norm(T,axis=1,keepdims=True); d=V[:,[0,2]]-pl[i]; u=g[i]+(d*T[i]).sum(1); N=np.c_[-T[:,1],T[:,0]]; o=(d*N[i]).sum(1); return u,o
if __name__=='__main__':
    for n,(v0,v1,sc) in {'sentinel':(.7,1.25,900),'alligator':(1.0,1.45,900)}.items():
        d=pickle.load(open(f'{n}_neutral.pkl','rb')); V=d['V'][d['inv']]; F=d['mesh']['F']; UV=d['mesh']['UV']; g,pl=planform(n,V); u,o=proj(V,g,pl)
        zc=LIP[n]['zc']; q=(V[F][:,:,2].min(1)>zc-.3)&(V[F][:,:,1].max(1)>v0-.3)&(V[F][:,:,1].min(1)<v1+.3)&(np.ptp(u[F],axis=1)<.4); 
        s=1 if o[(np.abs(u)<.1)].mean()>-9 else 1
        # sinal "para fora": centro da cabeca deve ter o<0
        c=proj(np.array([[0,1,pl[:,1].max()-.3]]),g,pl)[1][0]; sg=-np.sign(c)
        X=np.c_[u,V[:,1],o*sg]; tex=Image.open(f'in/{n}_base.png').convert('RGB'); T=1.5 if n=='sentinel' else 1.75
        print(n,'u range',g[0].round(2),g[-1].round(2),'corner u',[np.interp(zc,pl[pl[:,0]>.05][::-1,1],g[pl[:,0]>.05][::-1]).round(3)])
        for a,b,nm in ((-T,-T+.62,'a'),(-T+.6,-.25,'b'),(-.5,.5,'c'),(.25,T-.6,'d'),(T-.62,T,'e')):
            im=raster(X,UV,F[q],tex,np.array([1.,0,0]),np.array([0,1.,0]),np.array([0,0,1.]),a,v0,sc*1.6,int((b-a)*sc*1.6),int((v1-v0)*sc*1.6)); grid(im,a,v0,sc*1.6,False,.05).save(f'unr_{n}_{nm}.png')
