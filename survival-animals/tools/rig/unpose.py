import sys
from glb import *; from geo import *; from config_rig import CFG
from scipy.interpolate import splprep,splev,UnivariateSpline
from scipy.spatial import cKDTree
from scipy.optimize import minimize
import json,pickle
nrm=lambda v:v/(np.linalg.norm(v,axis=-1,keepdims=True)+1e-15)
def sstep(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def frames(T,roll=None):
    Y=np.array([0,1.,0]); X=nrm(np.cross(Y,T)); U=np.cross(T,X); return np.stack([X,U,T],-1)   # colunas = eixos
def seg(P,a,b):
    d=b-a; t=np.clip(((P-a)@d)/(d@d),0,1); q=a+t[:,None]*d; return np.linalg.norm(P-q,axis=1),t
def headsym(V,c0):
    """plano de simetria da cabeca por ICP espelhado: retorna yaw, roll, deslocamento x"""
    P=V[V[:,2]>c0[2]+.15]; 
    def cost(p):
        yaw,roll,x0=p; n=np.array([np.cos(yaw)*np.cos(roll),np.sin(roll),-np.sin(yaw)*np.cos(roll)]); o=np.array([x0,c0[1],c0[2]])
        d=(P-o)@n; Q=P-2*d[:,None]*n; r=cKDTree(P).query(Q)[0]; return np.minimum(r,.15).mean()
    best=min((minimize(cost,[y,0,c0[0]+dx],method='Nelder-Mead',options=dict(xatol=1e-4,fatol=1e-6,maxiter=400)) for y in np.radians([-35,-20,-8,8,20]) for dx in (-.1,.1)),key=lambda r:r.fun)
    return best
def refine(V,c,C,sg,Fr,s_lo,s_hi,it=4):
    """recentra a linha da coluna ajustando elipses robustas as secoes do tronco (sem vertices de patas)"""
    from scipy.optimize import least_squares
    limb=np.full(len(V),9.)
    for k,J in c['legs'].items():
        J=np.array(J); rr=c['leg_r'][k[0]]
        for q in range(4): limb=np.minimum(limb,seg(V,J[q],J[q+1])[0]/(rr[q]*(1.25 if q else 1.15)))
    ok=limb>1; ds=sg[1]
    for _ in range(it):
        T=nrm(np.gradient(C,axis=0)); T=np.where(np.isfinite(T),T,0); Fr=frames(T); st=np.linspace(s_lo,s_hi,int((s_hi-s_lo)/.12)); off=[];wt=[]
        for a in st:
            i=int(a/ds); L=(V-C[i])@Fr[i]; q=ok&(np.abs(L[:,2])<.16)&(np.hypot(L[:,0],L[:,1])<1.25); x,y=L[q,0],L[q,1]
            if q.sum()<14: off.append([0,0]);wt.append(1e-3);continue
            fun=lambda p:np.r_[np.sqrt(((x-p[0])/p[2])**2+((y-p[1])/p[3])**2)-1,.25*(p[2]/p[3]-1.05),.1*p[0],.1*p[1]]
            r=least_squares(fun,[0,0,.6,.6],loss='soft_l1',f_scale=.08,bounds=([-.6,-.6,.15,.15],[.6,.6,1.4,1.4])); 
            cov=len(np.unique(((np.arctan2(y-r.x[1],x-r.x[0])+np.pi)/(2*np.pi)*24).astype(int)%24))/24
            off.append(np.clip(r.x[:2],-.35,.35)); wt.append(cov**6/(np.median(np.abs(r.fun))+.03)+1e-3)
        off=np.array(off); wt=np.array(wt); g=lambda o:UnivariateSpline(st,o,w=wt/wt.mean()*20,s=len(st)*.25,k=3)(np.clip(sg,s_lo,s_hi)); e=np.minimum(sstep(s_lo-.1,s_lo+.5,sg),1-sstep(s_hi-.4,s_hi+.1,sg))
        dx,dy=g(off[:,0])*e,g(off[:,1])*e; C=C+dx[:,None]*Fr[:,:,0]+dy[:,None]*Fr[:,:,1]; print('   refino: max desloc %.3f'%np.hypot(dx,dy).max())
        from scipy.ndimage import gaussian_filter1d as gf
        C=gf(C,.18/ds,axis=0,mode='nearest')*e[:,None]+C*(1-e[:,None])
    return C
def run(n):
    c=CFG[n]; m=mesh(f'in/{n}.glb'); V,inv=weld(m['P']); F=inv[m['F']]; S=Surf(V,F)
    raw=np.array(json.load(open('spine_raw.json'))[n]); ok=np.ones(len(raw),bool)
    for a,b in c['skip']: ok&=~((raw[:,0]>a)&(raw[:,0]<b))
    raw=raw[ok][::-1]; pts=raw[:,1:4]                      # da ponta da cauda ao focinho
    body=pts[pts[:,2]<c['head_z']-.05] if True else pts
    k=np.argmin(np.abs(pts[:,2]-c['head_z'])); occ=pts[k].copy()
    r=headsym(V,occ); yaw,roll,x0=r.x; print(n,'simetria da cabeca: yaw %.1f roll %.1f x0 %.3f erro %.4f'%(np.degrees(yaw),np.degrees(roll),x0,r.fun))
    occ[0]=x0; pit=np.radians(c['head_pitch']); hd=np.array([np.sin(yaw)*np.cos(pit),np.sin(pit),np.cos(yaw)*np.cos(pit)])
    snout=V[c['snout']]; Lh=(snout-occ)@hd
    tip=V[c['tail']]; path=np.vstack([tip,body[2:],occ])
    w=np.ones(len(path)); w[0]=w[-1]=30
    tck,u=splprep(path.T,w=w,s=len(path)*.0016,k=3)
    uu=np.linspace(0,1,3000); C=np.array(splev(uu,tck)).T
    C=np.vstack([C,occ+hd*np.linspace(.002,Lh,800)[:,None]])
    d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(C,axis=0),axis=1))]; sg=np.linspace(0,d[-1],4000); C=np.stack([np.interp(sg,d,C[:,i]) for i in range(3)],1)
    socc=np.interp(1.,[0,1],[0,d[2999]])
    if c.get('refine'):
        a,b=c['refine']; C=refine(V,c,C,sg,None,a*socc,socc-b)
        d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(C,axis=0),axis=1))]; ks=np.interp(socc,sg,d); sg=np.linspace(0,d[-1],4000); C=np.stack([np.interp(sg,d,C[:,i]) for i in range(3)],1); socc=ks
    ds=sg[1]; T=nrm(np.gradient(C,axis=0)); 
    # suaviza a tangente no encontro pescoco/cabeca, mantendo a cabeca rigida
    from scipy.ndimage import gaussian_filter1d
    Ts=nrm(gaussian_filter1d(T,.22/ds,axis=0,mode='nearest')); mix=sstep(socc-.05,socc+.25,sg)[:,None]; T=nrm(Ts*(1-mix)+hd*mix)
    Fr=frames(T)
    # torcao (roll) da cabeca
    rl=roll*sstep(socc-.9,socc+.05,sg)
    if c.get('torce_cauda'): a,b,g_=c['torce_cauda']; rl=rl-np.radians(g_)*(1-sstep(a,b,sg))      # crista torcida na escultura: volta a ficar em pe
    R=Fr.copy(); R[:,:,0]=Fr[:,:,0]*np.cos(rl)[:,None]+Fr[:,:,1]*np.sin(rl)[:,None]; R[:,:,1]=np.cross(R[:,:,2],R[:,:,0]); Fr=R
    f=S.geod(c['snout'])-S.geod(c['tail']); f=(f-f.min())/(f.max()-f.min())
    # s de cada vertice: projecao com tangente, iniciando pelo campo geodesico
    fs=np.interp(sg/sg[-1],np.linspace(0,1,2),[1,0])
    lv=np.array(json.load(open('spine_raw.json'))[n]); lv=lv[ok]; tr=cKDTree(C); sl=sg[tr.query(lv[:,1:4])[1]]
    o=np.argsort(lv[:,0]); sf=np.maximum.accumulate(sl[o][::-1])[::-1]; s0=np.interp(f,lv[o,0],sf)
    s=s0.copy()
    for it in range(60):
        i=np.clip((s/ds).astype(int),0,len(sg)-1); e=((V-C[i])*T[i]).sum(1); s=np.clip(s+.6*e,s0-1.0,s0+1.0); s=np.clip(s,-.5,sg[-1]+.5)
    # ---- pesos dos membros por difusao de calor com distancia normalizada pelo raio
    i=np.clip((s/ds).astype(int),0,len(sg)-1); rad=np.linalg.norm(V-C[i]-((V-C[i])*T[i]).sum(1)[:,None]*T[i],axis=1)
    # raio local do tronco (mediana por faixa, excluindo patas)
    def raio(sv,rv,mask):
        g=np.linspace(0,sg[-1],90); 
        o=[]
        for a in g:
            q=mask&(np.abs(sv-a)<.18); o.append(np.percentile(rv[q],60) if q.sum()>6 else np.nan)
        o=np.array(o); b=np.isfinite(o); return np.interp(sv,g[b],o[b])
    far=np.ones(len(V),bool); dl={}
    for k,J in c['legs'].items():
        J=np.array(J); rr=c['leg_r'][k[0]]; D=[seg(V,J[q],J[q+1])[0]/rr[q] for q in range(4)]; dl[k]=np.array(D); far&=(dl[k].min(0)>1.6)
    R0=raio(s,rad,far)
    # distancia normalizada ao tronco: secao eliptica (largura x altura) medida pelos anais livres de patas
    dt=rad/np.maximum(R0,.05)
    names=['tronco']+[f'{k}{q}' for k in c['legs'] for q in range(4)]
    DN=np.vstack([dt]+[dl[k] for k in c['legs']])
    DN[0]*=1.0
    near=DN.argmin(0); dm=DN.min(0)
    # conectividade: vertice so pode pertencer a uma pata se estiver geodesicamente ligado a ela
    toeV={k:np.argmin(np.linalg.norm(V-np.array(J[4]),axis=1)) for k,J in c['legs'].items()}
    G={k:S.geod(t) for k,t in toeV.items()}
    for ki,k in enumerate(c['legs']):
        J=np.array(c['legs'][k]); L=np.linalg.norm(np.diff(J,axis=0),axis=1).sum()
        bad=(near>=1+4*ki)&(near<5+4*ki)&(G[k]>L+.75); near[bad]=0
        other=min(G[q] for q in G if q!=k) if False else None
    P=np.zeros((len(V),len(names))); P[np.arange(len(V)),near]=1
    H=sp.diags(S.M*np.clip(1/np.maximum(dm,.35)**2,.15,8)*c.get('heat',22.))
    Wm=sla.splu((S.L+H).tocsc()).solve(H@P); Wm=np.clip(Wm,0,None); Wm/=Wm.sum(1,keepdims=True)
    # ---- pose neutra: eixo reto em Z, pescoco conserva parte da elevacao, cabeca nivelada
    sp_=lambda k:np.mean([sg[tr.query(np.array(c['legs'][k+a][0]))[1]] for a in 'LR'])
    sh,ss=sp_('H'),sp_('F'); print('  comprimento %.2f  quadril s=%.2f ombro s=%.2f nuca s=%.2f'%(sg[-1],sh,ss,socc))
    pitch=np.arcsin(np.clip(T[:,1],-1,1)); keep=sstep(ss,ss+.5,sg)*(1-sstep(socc-.35,socc+.15,sg))*.55
    pt=pitch*keep; Tt=np.stack([0*pt,np.sin(pt),np.cos(pt)],1); Ct=np.zeros_like(C); Ct[1:]=np.cumsum((Tt[1:]+Tt[:-1])/2*ds,axis=0)
    H0=np.interp(sh,sg,C[:,1]); ih=int(sh/ds); Ct-=Ct[ih]; Ct[:,1]+=H0; Frt=frames(Tt)
    # deforma tronco (continuo) e patas (rigidas no referencial da cintura)
    def warp(P,s):
        x=np.clip(s/ds,0,len(sg)-1.001); i=x.astype(int); a=(x-i)[:,None]; c0=C[i]*(1-a)+C[i+1]*a; c1=Ct[i]*(1-a)+Ct[i+1]*a
        A=Fr[i]*(1-a[...,None])+Fr[i+1]*a[...,None]; B=Frt[i]*(1-a[...,None])+Frt[i+1]*a[...,None]
        M=np.einsum('nij,nkj->nik',B,A); return c1+np.einsum('nij,nj->ni',M,P-c0),M
    X,M=warp(V,s); Xn=X*Wm[:,:1]; Mn=M*Wm[:,0][:,None,None]; J1={}
    for ki,k in enumerate(c['legs']):
        J=np.array(c['legs'][k]); sk=np.full(1,sg[tr.query(J[0])[1]]); w=Wm[:,1+4*ki:5+4*ki].sum(1)
        q,Mk=warp(V,np.full(len(V),sk[0])); Xn+=q*w[:,None]; Mn+=Mk*w[:,None,None]; J1[k]=warp(J,np.full(5,sk[0]))[0]
    # alisa o perfil dorsal (remove corcovas residuais da pose original)
    tm=(Wm[:,0]>.9)&(s<socc-.1); g=np.linspace(.3,socc-.2,70); top=[]
    for a in g:
        q=tm&(np.abs(s-a)<.16)&(np.abs(Xn[:,0])<.22); top.append(np.percentile(Xn[q,1],70) if q.sum()>3 else np.nan)
    top=np.array(top); b=np.isfinite(top); kn=np.polynomial.chebyshev.Chebyshev.fit(g[b],top[b],5); from scipy.ndimage import gaussian_filter1d as gf
    dd=gf(np.interp(g,g[b],kn(g[b])-top[b]),2.2)*sstep(.3,1.2,g)*(1-sstep(socc-1.0,socc-.3,g)); dd*=c.get('dorsal',0); print('  dorso: ajuste max %.3f'%np.abs(dd).max())
    dv=np.interp(s,g,dd,left=0,right=0)*Wm[:,0]
    for ki,k in enumerate(c['legs']):
        o=np.interp(sg[tr.query(np.array(c['legs'][k][0]))[1]],g,dd); dv+=o*Wm[:,1+4*ki:5+4*ki].sum(1); J1[k][:,1]+=o
    Xn[:,1]+=dv
    # pata esculpida virada para tras: gira o pe para a frente distribuindo a torcao ao longo da canela
    for k,gr in c.get('gira_pe',{}).items():
        J=J1[k]; ax=nrm(J[2]-J[1]); Ls=np.linalg.norm(J[2]-J[1]); Lf=np.linalg.norm(J[3]-J[2])+np.linalg.norm(J[4]-J[3])+.10; g_=G[k]; pe=1-sstep(Lf-.12,Lf+.12,g_); fi=np.radians(gr)
        def gira(P,o,e,a):
            a=np.broadcast_to(a,(len(P),))[:,None]; q=P-o; return o+q*np.cos(a)+np.cross(np.broadcast_to(e,q.shape),q)*np.sin(a)+e*(q@e)[:,None]*(1-np.cos(a))
        t=1-sstep(Lf-.05,Lf+Ls*.95,g_); A=gira(Xn,J[1],-ax,fi*t); Bq=gira(Xn,J[2],np.array([0,1.,0]),np.full(len(Xn),fi)); m_=(g_<Lf+Ls); Z=A*(1-pe[:,None])+Bq*pe[:,None]; Xn=np.where(m_[:,None],Z,Xn); J1[k][3:]=gira(J[3:],J[2],np.array([0,1.,0]),np.full(2,fi))
        an=fi*np.maximum(t,pe)*m_; ca,sa=np.cos(an),np.sin(an); R=np.zeros((len(Xn),3,3)); R[:,0,0]=ca; R[:,0,2]=sa; R[:,1,1]=1; R[:,2,0]=-sa; R[:,2,2]=ca; Mn=np.einsum('nij,njk->nik',R,Mn); print('  pe',k,'girado',gr)
    out=dict(name=n,cfg=c,V0=V,F=F,inv=inv,mesh={k:m[k] for k in('N','UV','F')},V=Xn,M=Mn,s=s,W=Wm,names=names,sg=sg,Ct=Ct,Tt=Tt,sh=sh,ss=ss,socc=socc,J=J1,R0=R0,C=C)
    pickle.dump(out,open(f'{n}_neutral.pkl','wb'))
    print('  bbox neutra',Xn.min(0).round(2),Xn.max(0).round(2)); 
    for k in J1: print('  ',k,J1[k].round(2).tolist())
    return out
if __name__=='__main__':
    for n in sys.argv[1:] or CFG: run(n)
