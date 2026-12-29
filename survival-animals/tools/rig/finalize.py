import sys
import pickle,io,json,numpy as np
from geo import *; from unpose import sstep,seg,nrm; from unroll import planform,proj; from mouth import *; from glbw import write
from solta import solta,exemplar; from config_rig import CFG,JUNTAS,RAIO,BOCA_ABERTA; from PIL import Image
from scipy.spatial import cKDTree
class M:
    """malha soldada + atributos por canto (uv, normal) + atributos por vertice"""
    def __init__(s,V,F,C,A): s.V,s.F,s.C,s.A=V,F,C,A     # C: (nf,3,k)  A: (nv,m)
    def edges(s):
        e=np.concatenate([s.F[:,[0,1]],s.F[:,[1,2]],s.F[:,[2,0]]]); lo,hi=e.min(1),e.max(1); k=lo*len(s.V)+hi; u,inv=np.unique(k,return_inverse=True); return u//len(s.V),u%len(s.V),inv.reshape(3,-1).T
    def split(s,flag,t=None,disp=None):
        """divide as arestas marcadas na fracao t (a->b com a<b); mantem conformidade"""
        a,b,fe=s.edges(); t=np.full(len(a),.5) if t is None else t; ix=np.where(flag)[0]; new=np.full(len(a),-1); new[ix]=len(s.V)+np.arange(len(ix))
        w=t[ix][:,None]; P=s.V[a[ix]]*(1-w)+s.V[b[ix]]*w
        if disp is not None: P=P+disp[ix]
        A=s.A[a[ix]]*(1-w)+s.A[b[ix]]*w; F2=[];C2=[]
        ne=new[fe]; cnt=(ne>=0).sum(1); keep=cnt==0; F2.append(s.F[keep]); C2.append(s.C[keep])
        def mid(f,i):  # atributo de canto no ponto da aresta i (i->i+1)
            j=(i+1)%3; e=fe[f,i]; r=np.where(s.F[f,i]==a[e],t[e],1-t[e])[:,None]; return s.C[f,i]*(1-r)+s.C[f,j]*r
        for r in range(3):
            f=np.where((cnt==1)&(ne[:,r]>=0))[0]
            if len(f):
                i,j,k=r,(r+1)%3,(r+2)%3; m=ne[f,r]; cm=mid(f,r)
                F2+= [np.c_[s.F[f,i],m,s.F[f,k]],np.c_[m,s.F[f,j],s.F[f,k]]]; C2+=[np.stack([s.C[f,i],cm,s.C[f,k]],1),np.stack([cm,s.C[f,j],s.C[f,k]],1)]
            f=np.where((cnt==2)&(ne[:,r]<0))[0]   # aresta r intacta; divididas: j->k e k->i
            if len(f):
                i,j,k=r,(r+1)%3,(r+2)%3; m1,m2=ne[f,j],ne[f,k]; c1,c2=mid(f,j),mid(f,k)
                F2.append(np.c_[m2,m1,s.F[f,k]][:,[1,2,0]]); C2.append(np.stack([c1,s.C[f,k],c2],1))
                F2+= [np.c_[s.F[f,i],s.F[f,j],m1],np.c_[s.F[f,i],m1,m2]]; C2+=[np.stack([s.C[f,i],s.C[f,j],c1],1),np.stack([s.C[f,i],c1,c2],1)]
        f=np.where(cnt==3)[0]
        if len(f):
            m=ne[f]; c=[mid(f,i) for i in range(3)]; v=s.F[f]
            for T,Q in (((v[:,0],m[:,0],m[:,2]),(s.C[f,0],c[0],c[2])),((m[:,0],v[:,1],m[:,1]),(c[0],s.C[f,1],c[1])),((m[:,2],m[:,1],v[:,2]),(c[2],c[1],s.C[f,2])),((m[:,0],m[:,1],m[:,2]),(c[0],c[1],c[2]))): F2.append(np.stack(T,1)); C2.append(np.stack(Q,1))
        s.V=np.vstack([s.V,P]); s.A=np.vstack([s.A,A]); s.F=np.vstack(F2); s.C=np.vstack(C2); return new[ix]
def vnormals(V,F):
    a,b,c=V[F[:,0]],V[F[:,1]],V[F[:,2]]; f=np.cross(b-a,c-a); n=np.zeros_like(V)
    for i in range(3): np.add.at(n,F[:,i],f)
    return nrm(n)
def smooth_refine(m,ang,lmin,rounds,zone=None):
    for r in range(rounds):
        N=vnormals(m.V,m.F); a,b,_=m.edges(); d=m.V[b]-m.V[a]; L=np.linalg.norm(d,axis=1); cs=(N[a]*N[b]).sum(1); fl=(cs<np.cos(np.radians(ang)))&(L>lmin)
        if zone is not None: fl&=zone(m.V[a],m.V[b])
        # tesselacao de Phong, limitada para nao inflar quinas vivas
        k=.55*np.clip((cs-.2)/.5,0,1)[:,None]; mid=d/2; disp=-k*(((mid)*N[a]).sum(1)[:,None]*N[a]+((-mid)*N[b]).sum(1)[:,None]*N[b])/1.0*.5; q=np.linalg.norm(disp,axis=1); disp*=np.minimum(1,.12*L/(q+1e-9))[:,None]
        m.split(fl,None,disp); print('   suavizacao',r,'tris',len(m.F))
def build(n):
    d=pickle.load(open(f'{n}_neutral.pkl','rb')); c=d['cfg']; inv=d['inv']; me=d['mesh']; F0=me['F']; Mr=d['M']
    Nn=nrm(np.einsum('nij,nj->ni',Mr[inv],me['N'])); C=np.concatenate([me['UV'][F0],Nn[F0]],2)
    m=M(d['V'].copy(),d['F'].copy(),C,np.c_[d['W'],d['s']]); nW=d['W'].shape[1]
    if n=='caravela': smooth_refine(m,15,.10,2)      # malha original com um terco dos vertices das outras
    if n in BOCA_ABERTA:
        bo=BOCA_ABERTA[n]; hinge=np.array(bo['eixo']); V=m.V; S=Surf(m.V,m.F); th=np.degrees(np.arctan2(V[:,1]-hinge[0],V[:,2]-hinge[1])); fr=V[:,2]>bo['canto']+.03
        one=fr&(th<bo['meio']); zero=(fr&(th>=bo['meio']))|(V[:,2]<hinge[1]-.42)|((V[:,2]<=bo['canto']+.03)&(V[:,1]>hinge[0]+.10)); fx=np.where(one|zero)[0]
        jaw=np.clip(S.harmonic(fx,one[fx].astype(float)),0,1); jaw=jaw*jaw*(3-2*jaw)*.6+jaw*.4; print('  mandibula (boca aberta)',int(one.sum()),int(zero.sum()))
        return esqueleto(n,m,d,c,nW,hinge,jaw,None)
    hinge=np.array(HINGE[n]); zc=hinge[1]
    if n=='sentinel': smooth_refine(m,19,.10,2,lambda a,b:(a[:,2]>4.6)|(np.abs(a[:,0])>.95))
    if n=='pampa': smooth_refine(m,17,.09,2,lambda a,b:(a[:,2]>3.0)|(np.abs(a[:,0])>.55))
    # ---------- corte da boca
    gu,gy,L=cutline(n); g,pl=planform(n,d['V'][inv]); lip=lambda u:np.interp(u,L[:,0],L[:,1]); cut=lambda u:np.interp(u,gu,gy); u0,u1=UC[n]
    cs=np.array([np.c_[gu,gy]])[0]; dens=np.vstack([np.c_[np.linspace(cs[i,0],cs[i+1,0],6),np.linspace(cs[i,1],cs[i+1,1],6)] for i in range(len(cs)-1)]); tr=cKDTree(dens)
    c_in=proj(np.array([[0,1,pl[:,1].max()-.3]]),g,pl)[1][0]; sg=-np.sign(c_in)
    def uv_(P): u,o=proj(P,g,pl); return u,o*sg
    front=lambda P:P[:,2]>zc-.05
    for r in range(9):
        a,b,_=m.edges(); L_=np.linalg.norm(m.V[a]-m.V[b],axis=1); mid=(m.V[a]+m.V[b])/2; u,o=uv_(mid); q=front(mid)&(u>u0-.1)&(u<u1+.1); dd=np.full(len(a),9.); dd[q]=tr.query(np.c_[u,mid[:,1]][q])[0]
        fl=q&(L_>(.032 if n=='sentinel' else .026)+.9*np.maximum(0,dd-.55*L_)); 
        if not fl.any(): break
        m.split(fl)
    print('  refino da faixa: tris',len(m.F))
    u,o=uv_(m.V); phi=m.V[:,1]-cut(u); phi[np.abs(phi)<.0012]=0; a,b,_=m.edges()
    q=front(m.V[a])&front(m.V[b])&(u[a]>u0-.05)&(u[a]<u1+.05)&(u[b]>u0-.05)&(u[b]<u1+.05)&(np.abs(u[a]-u[b])<.2); x=(phi[a]*phi[b]<0)&q; t=np.where(x,phi[a]/(phi[a]-phi[b]+1e-30),.5); uc=u[a]*(1-t)+u[b]*t; x&=(uc>u0)&(uc<u1)
    # evita lascas: encaixa vertices proximos na linha
    sn=np.zeros(len(m.V),bool)
    for e in np.where(x)[0]:
        if t[e]<.12 and not sn[a[e]] and not sn[b[e]]: sn[a[e]]=1; m.V[a[e]]=m.V[a[e]]*(1-t[e])+m.V[b[e]]*t[e]
        elif t[e]>.88 and not sn[a[e]] and not sn[b[e]]: sn[b[e]]=1; m.V[b[e]]=m.V[a[e]]*(1-t[e])+m.V[b[e]]*t[e]
    phi[sn]=0; x&=~(sn[a]|sn[b]); 
    for v in np.where(sn)[0]: pass
    x&=(phi[a]*phi[b]<0); t=np.where(x,phi[a]/(phi[a]-phi[b]+1e-30),.5); nv0=len(m.V); new=m.split(x,t); u,o=uv_(m.V); on=np.zeros(len(m.V),bool); on[new]=1; on|=np.r_[phi==0,np.zeros(len(m.V)-nv0,bool)]&(u>u0)&(u<u1)&front(m.V)
    cen=m.V[m.F].mean(1); fu,fo=uv_(cen); fphi=np.where(on[m.F],0,np.sign(m.V[m.F][:,:,1]-cut(u)[m.F])).sum(1); fphi=np.where(fphi==0,cen[:,1]-cut(fu),fphi)
    low=(fphi<0); mouth_f=front(cen)&(fu>u0-.3)&(fu<u1+.3)
    # duplica vertices da linha, exceto as pontas (cantos da boca)
    a,b,fe=m.edges(); isc=on[a]&on[b]; sidecnt=np.zeros((len(a),2),int)
    for i in range(3): np.add.at(sidecnt,(fe[:,i],low.astype(int)),1)
    isc&=(sidecnt[:,0]>0)&(sidecnt[:,1]>0); deg=np.bincount(np.r_[a[isc],b[isc]],minlength=len(m.V)); inner=np.where(deg>=2)[0]; print('  arestas de corte',isc.sum(),'verts duplicados',len(inner),'pontas',(deg==1).sum())
    dup=np.full(len(m.V),-1); dup[inner]=len(m.V)+np.arange(len(inner)); lowtri=low&mouth_f
    m.V=np.vstack([m.V,m.V[inner]]); m.A=np.vstack([m.A,m.A[inner]]); FF=m.F.copy(); rep=lowtri[:,None]&(dup[m.F]>=0); FF[rep]=dup[m.F][rep]; m.F=FF; u=np.r_[u,u[inner]]
    from scipy.sparse.csgraph import connected_components
    e=np.concatenate([m.F[:,[0,1]],m.F[:,[1,2]],m.F[:,[2,0]]]); nc,lb=connected_components(sp.coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(len(m.V),)*2),False); sz=np.bincount(lb); big_=sz[lb]>60; kf=big_[m.F[:,0]]
    m.F=m.F[kf]; m.C=m.C[kf]; low=low[kf]; mouth_f=mouth_f[kf]; lowtri=lowtri[kf]; rm=np.cumsum(big_)-1; m.F=rm[m.F]; m.V=m.V[big_]; m.A=m.A[big_]; u=u[big_]
    # ---------- peso da mandibula (harmonico na malha cortada)
    S=Surf(m.V,m.F); V=m.V; vlow=np.zeros(len(V),bool); vup=np.zeros(len(V),bool); vlow[m.F[lowtri].ravel()]=1; vup[m.F[mouth_f&~low].ravel()]=1; uu,_=uv_(V)
    inn=(uu>u0+.10)&(uu<u1-.10); zcorner=np.interp(u1,g,pl[:,1])
    jl=hinge[0]+(V[:,2]-zc)*(lip(u1)-hinge[0])/(zcorner-zc)       # linha articulacao -> canto da boca
    one=(vlow&~vup&inn&(V[:,2]>zcorner-.02))|((V[:,2]>zc+.12)&(V[:,1]<jl-.42*(1 if n=='sentinel' else .8))); zero=(vup&~vlow&inn&(V[:,2]>zcorner-.02))|(V[:,2]<zc-.55)|((V[:,2]<=zcorner+.05)&(V[:,1]>jl+.10))
    one&=~zero; fx=np.where(one|zero)[0]; jaw=S.harmonic(fx,one[fx].astype(float)); jaw=np.clip(jaw,0,1); jaw=jaw*jaw*(3-2*jaw)*.5+jaw*.5
    corte=dict(one=int(one.sum()),zero=int(zero.sum())); print('  mandibula',corte)
    return esqueleto(n,m,d,c,nW,hinge,jaw,dict(g=g,pl=pl,L=L,u0=u0,u1=u1,lip=lip,zcorner=zcorner,lowtri=lowtri,cut=cut,uv=uv_,mouth_f=mouth_f))
def esqueleto(n,m,d,c,nW,hinge,jaw,bc):
    tx=np.asarray(Image.open(f'in/{n}_base.png').convert('RGB').resize((1024,1024),Image.LANCZOS)).astype(float); nF0=len(m.F); m.memb=[]; m.dobra=[]; m.ex=exemplar(m,JUNTAS[n]['HL'],RAIO[n]['H'],n,tx); solto=np.zeros((4,len(m.V)),np.int8)
    for ki,k in enumerate(('FL','FR','HL','HR')):
        hw=np.clip(m.A[:,:nW],0,None); hw=hw/hw.sum(1,keepdims=True); own=hw[:,1+4*ki:5+4*ki].sum(1)
        ex,lad=solta(m,JUNTAS[n][k],RAIO[n][k[0]],own,[jaw]+list(solto.astype(float)),nome=k,tex=tx)
        jaw=ex[0]; solto=np.array(ex[1:]); solto[ki]=np.maximum(solto[ki],lad) if np.ndim(lad) else solto[ki]
    if bc: x=len(m.F)-nF0; bc['lowtri']=np.r_[bc['lowtri'],np.zeros(x,bool)]; bc['mouth_f']=np.r_[bc['mouth_f'],np.zeros(x,bool)]
    V=m.V; S=Surf(m.V,m.F)
    # ---------- ossos
    sh,ss,so=d['sh'],d['ss'],d['socc']; sgd,Ct=d['sg'],d['Ct']; P_=lambda s:np.array([np.interp(s,sgd,Ct[:,k]) for k in range(3)])
    D=ss-sh; E=so-ss; NT=18; tb=sh-.30
    chain=[('quadril',sh),('lombar',sh+.27*D),('torax_1',sh+.54*D),('torax_2',sh+.79*D),('peito',ss),('pescoco_1',ss+.36*E),('pescoco_2',ss+.70*E),('cabeca',so)]
    tail=[(f'cauda_{i+1:02d}',tb*(1-i/NT)) for i in range(NT)]
    B=[]; par={}
    def bone(nm,p,pa): B.append((nm,np.array(p,float),pa))
    for i,(nm,s_) in enumerate(chain): bone(nm,P_(s_),chain[i-1][0] if i else None)
    bone('mandibula',[0,hinge[0],hinge[1]],'cabeca')
    tz=P_(sh+.62*D); bone('caixa_toracica',tz,'torax_1'); gz=P_(so-.12*E); 
    vent=V[(np.abs(V[:,2]-gz[2])<.15)&(np.abs(V[:,0])<.25),1].min(); bone('garganta',[0,vent+.22,gz[2]],'pescoco_2')
    for i,(nm,s_) in enumerate(tail): bone(nm,P_(s_),tail[i-1][0] if i else 'quadril')
    LN={'F':['braco','antebraco','mao','dedos_mao'],'H':['coxa','perna','pe','dedos_pe']}
    for k in ('FL','FR','HL','HR'):
        J=JUNTAS[n][k]; sd='_E' if k[1]=='L' else '_D'
        for q in range(4):
            pa=('peito' if k[0]=='F' else 'quadril') if q==0 else LN[k[0]][q-1]+sd
            bone(LN[k[0]][q]+sd,J[q],pa)
            if q<3: bone('meia_'+LN[k[0]][q]+sd,J[q],pa)      # metade da rotacao da junta: evita a pele torcer
    idx={b[0]:i for i,b in enumerate(B)}; W=np.zeros((len(V),len(B))); A=m.A; hw=np.clip(A[:,:nW],0,None); hw/=hw.sum(1,keepdims=True); s=A[:,nW]
    # tronco + cauda: transicoes suaves centradas nas juntas (2 influencias por vertice)
    seq=[(nm,s_) for nm,s_ in tail[::-1]]+chain; js=np.array([x[1] for x in seq]); js[0]=0
    # quadril comeca em tb (base da cauda) e vai ate lombar
    st=js.copy(); st[NT]=tb+ (0); st=np.r_[[js[i] for i in range(NT)],[tb],js[NT+1:]]
    # osso cauda_i ocupa [s_{i+1}, s_i]: em ordem crescente, seq[k] ocupa [k*tb/NT,(k+1)*tb/NT]
    bnd=np.r_[np.linspace(0,tb,NT+1),js[NT+1:]]; ln=np.diff(np.r_[bnd,bnd[-1]+1.2]); T=np.zeros((len(V),len(seq)))
    up=lambda k:sstep(bnd[k]-.5*min(ln[k-1],ln[k]),bnd[k]+.5*min(ln[k-1],ln[k]),s) if k>0 else np.ones(len(s))
    for k in range(len(seq)): T[:,k]=up(k)-(up(k+1) if k+1<len(seq) else 0)
    T=np.clip(T,0,1); trunk=hw[:,0]
    # ---------- patas: cada junta tem uma fracao cumulativa (0 = lado do corpo, 1 = lado da ponta), suavizada na superficie
    legs=('FL','FR','HL','HR'); lw=np.stack([hw[:,1+4*k:5+4*k].sum(1) for k in range(4)],1); best=lw.argmax(1); peso=np.zeros((len(V),0)); trunk=np.ones(len(V)); Lw=[]
    for ki,k in enumerate(legs):
        J=np.array(JUNTAS[n][k]); r=RAIO[n][k[0]]; own=np.where(best==ki,lw[:,ki],0); own=np.where(own<.04,0,own); lad=np.round(solto[ki]).astype(int); own=np.where((lad==1)|(lad==4),1,np.where((lad==2)|(lad==3)|(lad==5),0,own)); db=[q for q in m.dobra if lad[q[0]] in (3,4)]; dv=np.array([q[0] for q in db],int); da=np.array([q[1] for q in db],int); dp=np.array([q[2] for q in db],int); dt=np.array([q[3] for q in db]); own[dv]=np.where(own[da]==own[dp],own[da],dt)
        calc=J[2]+(J[2]-J[3])*np.array([1,0,1])*(.30 if k[0]=='H' else .12); calc[1]=.5*(J[2][1]+J[3][1])          # calcanhar acompanha o pe
        Ds=[seg(V,J[0],J[1])[0],seg(V,J[1],J[2])[0],np.minimum(seg(V,J[2],J[3])[0],seg(V,calc,J[3])[0]),seg(V,J[3],J[4])[0]]
        c1=sstep(-.55*r,.55*r,Ds[0]-np.minimum(np.minimum(Ds[1],Ds[2]),Ds[3])); c2=sstep(-.40*r,.40*r,np.minimum(Ds[0],Ds[1])-np.minimum(Ds[2],Ds[3]))
        f=nrm(J[4]-J[3]); L3=np.linalg.norm(J[4]-J[3]); c3=sstep(-.25*L3,.35*L3,(V-J[3])@f)*(Ds[3]<1.2*L3)
        c0=np.maximum(own,np.where(own>.25,c1,0)); viz=own>.02                                                             # fora da pata: zero
        c0=sstep(.04,.96,c0); c1=np.minimum(c1*viz,c0); c2=np.minimum(c2*viz,c1); c3=np.minimum(c3*viz,c2)
        def liso(x,h): return np.clip(sla.splu((sp.diags(S.M)+h*h*S.L).tocsc()).solve(S.M*x),0,1)
        c0=liso(c0,(.42 if k[0]=='H' else .34)*r); c1=np.minimum(liso(c1,.26*r),c0); c2=np.minimum(liso(c2,.20*r),c1); c3=np.minimum(liso(c3,.10*r),c2)
        if len(dv):
            for q in (c0,c1,c2,c3): q[dv]=q[da]*(1-dt)+q[dp]*dt                # dobra: mistura gradual entre as duas bordas
        c1,c2,c3=np.minimum(c1,c0),np.minimum(c2,c0),np.minimum(c3,c0)
        for q in (c0,c1,c2,c3): q[q<.015]=0
        Lw.append((c0,c1,c2,c3))
    # um vertice so pode pertencer a uma pata
    tot=np.stack([q[0] for q in Lw],1); dono=tot.argmax(1); Pa=lambda x:np.maximum(0,1-2*x); Me=lambda x:1-np.abs(2*x-1); Fi=lambda x:np.maximum(0,2*x-1)
    for ki in range(4): trunk*=np.where(dono==ki,Pa(Lw[ki][0]),1)
    for k,(nm,_) in enumerate(seq): W[:,idx[nm]]+=T[:,k]*trunk
    for ki,k in enumerate(legs):
        sd='_E' if k[1]=='L' else '_D'; N_=[x+sd for x in LN[k[0]]]; c0,c1,c2,c3=[q*(dono==ki) for q in Lw[ki]]
        W[:,idx['meia_'+N_[0]]]+=Me(c0)*(dono==ki); r0=Fi(c0); W[:,idx[N_[0]]]+=r0*Pa(c1); W[:,idx['meia_'+N_[1]]]+=r0*Me(c1); r1=r0*Fi(c1); W[:,idx[N_[1]]]+=r1*Pa(c2); W[:,idx['meia_'+N_[2]]]+=r1*Me(c2); r2=r1*Fi(c2); W[:,idx[N_[2]]]+=r2*(1-c3); W[:,idx[N_[3]]]+=r2*c3
    hd=W[:,idx['cabeca']]+W[:,idx['pescoco_2']]+W[:,idx['pescoco_1']]; jw=jaw*np.clip(hd,0,1)
    for nm in ('cabeca','pescoco_2','pescoco_1','peito'): W[:,idx[nm]]*=(1-jaw)
    W[:,idx['mandibula']]+=jw
    # caixa toracica (respiracao) e garganta (bomba gular)
    c0=tz; ry=(V[:,1]-c0[1]); mk=sstep(sh+.22*D,sh+.5*D,s)*(1-sstep(ss-.12*D,ss+.12*E,s))*(1-.75*sstep(.25,.75,ry))*trunk*.6
    W*=(1-mk)[:,None]; W[:,idx['caixa_toracica']]+=mk
    gm=.6*np.exp(-((V[:,2]-gz[2])/.42)**2)*(1-sstep(vent+.12,vent+.55,V[:,1]))*(1-.5*jaw)*trunk; W*=(1-gm)[:,None]; W[:,idx['garganta']]+=gm
    W/=W.sum(1,keepdims=True)
    # ---------- interior da boca: maxila, mandibula, lingua e dentes
    prim2=interior(n,bc['g'],bc['pl'],bc['L'],bc['u0'],bc['u1'],hinge,V,idx,len(B),bc['lip'],bc['zcorner']) if bc else None
    return m,W,B,idx,prim2,d,bc
def interior(n,g,pl,L,u0,u1,hinge,V,idx,nb,lip,zcorner):
    from scipy.ndimage import gaussian_filter1d as gf
    big=n=='sentinel'; zt=pl[:,1].max(); zb=hinge[1]-.12; ins=.030
    # meia largura interna x(z) para cada lado e altura do labio
    zz=np.r_[zt-.012-np.linspace(0,1,9)**2*.30,np.linspace(zt-.36,zb,22)]; zz=zz[zz<zt]
    hw={}
    for sd in (1,-1):
        o=[]
        for z in zz:
            yl=lip(np.interp(z,pl[g*sd>=0][np.argsort(pl[g*sd>=0][:,1]),1],g[g*sd>=0][np.argsort(pl[g*sd>=0][:,1])])); q=(np.abs(V[:,2]-z)<.05)&(V[:,0]*sd>.02)&(np.abs(V[:,1]-yl)<.05); p=pl[g*sd>=0]; k=np.argsort(p[:,1]); w=np.interp(z,p[k,1],np.abs(p[k,0]))
            o.append(min(w,np.percentile(np.abs(V[q,0]),12)) if q.sum()>3 else w)
        o=np.array(o); o[1:-1]=np.minimum(o[1:-1],(o[:-2]+o[2:])/2+.01); hw[sd]=gf(o,1.0) if len(o)>5 else o; hw[sd]=np.minimum(hw[sd],o+.004)
    def half(sd,z): return np.interp(-z,-zz,hw[sd])
    def ulip(sd,z):
        s=(g*sd>=0); p=pl[s]; o=np.argsort(p[:,1]); return np.interp(z,p[o,1],g[s][o])
    K=19; x=np.linspace(-1,1,K-2); x=np.sign(x)*np.abs(x)**.75; x=np.r_[-2,x,2]; Vv=[];Cc=[];Ww=[];Ff=[]
    gum=np.array([.66,.50,.44]); pal=np.array([.76,.65,.55]); thr=np.array([.17,.075,.065]); ton=np.array([.72,.58,.49]); ivory=np.array([.80,.75,.62])
    def add(P,Cl,Wt,F): Ff.append(F+sum(len(v) for v in Vv)); Vv.append(P);Cc.append(Cl);Ww.append(Wt)
    # espessura disponivel acima/abaixo do labio
    def thick(z,s):
        q=(np.abs(V[:,2]-z)<.09)&(np.abs(V[:,0])<.16); y=V[q,1]; yl=lip(ulip(1,z)); return (y.max()-yl) if s>0 else (yl-y.min())
    for s,bn in ((1,'cabeca'),(-1,'mandibula')):
        P=[];Cl=[];Wt=[]
        for i,z in enumerate(zz):
            xl,xr=half(1,z),half(-1,z); yl,yr=lip(ulip(1,z)),lip(ulip(-1,z)); t=np.clip((zcorner-z)/(zcorner-zb),0,1); sh=1-.42*t
            f=sstep(zt-.02,zt-.25,z); th=thick(z,s); h=min(.55*th,(.26 if s>0 else .22)*(1.25 if big else 1))*(.25+.75*f)
            for xx in x:
                if abs(xx)>1.5:   # aba que fecha o vao entre a gengiva e a pele
                    sd_=1 if xx>0 else -1; ws=max((xl if xx>0 else xr)-.006,.004)*(1-.55*t); P.append([sd_*ws,(yl if xx>0 else yr)+s*min(.095 if s<0 else .05,.5*th)*(1-t),z]); Cl.append(gum*.55); w_=np.zeros(nb); j=1.0 if s<0 else 0.; j=j if t<=0 else (j*(1-.5*t)+.5*t*(1 if s<0 else 0)); w_[idx['mandibula']]=j; w_[idx['cabeca']]=1-j; Wt.append(w_); continue
                side=xl if xx>0 else xr; w=max(side-ins,.004)*sh; yy=yl*(xx+1)/2+yr*(1-(xx+1)/2); pr=1-abs(xx)**5; e=abs(xx)
                y=yy+s*h*pr*(1-.12*(1-e)) + s*.004
                if s<0:   # lingua: relevo baixo e largo preso ao assoalho
                    tg=np.exp(-(xx/.62)**4)*sstep(zt-.38,zt-.75,z); y+=h*.52*tg
                P.append([xx*w,y,z]); dep=np.clip((zt-z)/(zt-zb),0,1); base=gum*(e>.80)+(pal if s>0 else ton*(e<.62)+pal*(e>=.62))*(e<=.80); cc=base*(1-sstep(.55,1.0,dep))+thr*sstep(.55,1.0,dep); cc=cc*(.72+.28*e**2 if e<.8 else .95)
                Cl.append(cc); w_=np.zeros(nb); j=1.0 if s<0 else 0.; j=j if t<=0 else (j*(1-.5*t)+.5*t*(1 if s<0 else 0)); w_[idx['mandibula']]=j; w_[idx['cabeca']]=1-j; Wt.append(w_)
        nr=len(zz); f=[]
        for i in range(nr-1):
            for k in range(K-1):
                a,b,c_,d_=i*K+k,i*K+k+1,(i+1)*K+k,(i+1)*K+k+1; q=[[a,b,c_],[b,d_,c_]]; f+=q if s<0 else [r[::-1] for r in q]
        add(np.array(P),np.array(Cl),np.array(Wt),np.array(f))
    # paredes laterais (bochechas) atras do canto da boca: ligam as bordas das duas cubas
    r0=np.where(zz<zcorner+.10)[0]; U0,L0=Vv[0].copy(),Vv[1].copy(); WU,WL=Ww[0].copy(),Ww[1].copy(); CU=Cc[0].copy()
    for k,flip in ((K-2,False),(1,True)):
        P=[];Wt=[];Cl=[];f=[]
        for q,i in enumerate(r0):
            a,b=U0[i*K+k],L0[i*K+k]; wa,wb=WU[i*K+k],WL[i*K+k]
            for m_ in (0,.33,.67,1): P.append(a*(1-m_)+b*m_-np.array([np.sign(a[0])*.05*np.sin(np.pi*m_),0,0])); Wt.append(wa*(1-m_)+wb*m_); Cl.append(CU[i*K+k]*.8)
        for q in range(len(r0)-1):
            for m_ in range(3): a,b,c_,d_=q*4+m_,q*4+m_+1,(q+1)*4+m_,(q+1)*4+m_+1; f+=[[a,b,c_],[b,d_,c_]] if not flip else [[a,c_,b],[b,c_,d_]]
        add(np.array(P),np.array(Cl),np.array(Wt),np.array(f))
    # fundo da garganta
    P0,P1=Vv[0][-K:],Vv[1][-K:]; mid=(P0+P1)/2; w0,w1=Ww[0][-K:],Ww[1][-K:]; R=np.vstack([P0,mid-[0,0,.03],P1]); f=[]
    for r in range(2):
        for k in range(K-1): a,b,c_,d_=r*K+k,r*K+k+1,(r+1)*K+k,(r+1)*K+k+1; f+=[[a,c_,b],[b,c_,d_]]
    add(R,np.tile(thr*.7,(len(R),1)),np.vstack([w0,(w0+w1)/2,w1]),np.array(f))
    # dentes conicos internos (fileiras inferior e superior), escondidos com a boca fechada
    rng=np.random.default_rng(7); T0=np.gradient(pl,axis=0); T0/=np.linalg.norm(T0,axis=1,keepdims=True)
    tz_=lambda uu:np.array([np.interp(uu,g,pl[:,0]),np.interp(uu,g,pl[:,1])])
    cen=np.array([0,zt-.5]); fan=[np.mean([p[0] for p in t]) for t in FANG[n]]
    for s,bn in ((-1,'mandibula'),(1,'cabeca')):
        nT=19 if not big else 17
        for sd in (1,-1):
            um=(u1 if sd>0 else -u0)*.80
            for k in range(nT):
                uu=sd*(.045+(um-.045)*((k+(.5 if s>0 else 0))/nT)); 
                if s<0 and any(abs(uu-f_)<.05 for f_ in fan): continue
                p=tz_(uu); q=tz_(uu+sd*.02)-tz_(uu-sd*.02); q/=np.linalg.norm(q)+1e-9; nn=np.array([-q[1],q[0]]); nn*=np.sign(np.dot(np.array([0,p[1]-.4])-p,nn)) or 1
                prof=.62+.38*np.sin(k*1.9+.8)+(.35 if k in (1,3,9) else 0); H=(.085 if big else .082)*prof*(1.0 if s<0 else .92)*(1-.35*k/nT); r=H*.30+.004; base=p+nn*(.052 if s<0 else .046); y0=lip(uu)-s*(-.030)*1.0
                y0=lip(uu)+s*.022; ns=6; ring=[];cl=[]
                for lv,(hh,rr) in enumerate(((0,1),(.45,.78),(.8,.40),(1,.04))):
                    for a in range(ns):
                        th=2*np.pi*a/ns; ox=np.cos(th)*r*rr; oz=np.sin(th)*r*rr*1.0; bend=nn*(.28*H*hh*hh); ring.append([base[0]+q[0]*ox+nn[0]*oz+bend[0],y0-s*H*hh*1.25,base[1]+q[1]*ox+nn[1]*oz+bend[1]]); cl.append(ivory*(.62+.42*hh))
                f=[]
                for lv in range(3):
                    for a in range(ns): b=(a+1)%ns; i0,i1,i2,i3=lv*ns+a,lv*ns+b,(lv+1)*ns+a,(lv+1)*ns+b; f+=[[i0,i2,i1],[i1,i2,i3]]
                f=np.array(f); ring=np.array(ring); fn=np.cross(ring[f[:,1]]-ring[f[:,0]],ring[f[:,2]]-ring[f[:,0]]); cc=ring[f].mean(1)-ring.mean(0)
                if (fn*cc)[:, [0,2]].sum()<0: f=f[:,::-1]
                w_=np.zeros((len(ring),nb)); w_[:,idx[bn]]=1; add(ring,np.array(cl),w_,f)
    P=np.vstack(Vv); F=np.vstack(Ff); return dict(V=P,F=F,C=np.vstack(Cc),W=np.vstack(Ww),N=vnormals(P,F))
def top4(W):
    o=np.argsort(-W,axis=1)[:,:4]; w=np.take_along_axis(W,o,1); w[w<.012]=0; w/=w.sum(1,keepdims=True); q=np.round(w*255).astype(int); q[:,0]+=255-q.sum(1); o=np.where(q>0,o,0); return o.astype(np.uint8),q.astype(np.uint8)
def atlas(n,m,FX=.11):
    """encolhe o atlas original em altura e pinta, na faixa livre de baixo, a pele das dobras: cor das bordas + escamas do exemplar"""
    from scipy.ndimage import gaussian_filter as gfi,map_coordinates as mc
    T=2048; H0=int(round(T*(1-FX))); I={k:np.asarray(Image.open(f'in/{n}_{k}.png').convert('RGB').resize((T,T),Image.LANCZOS)).astype(np.float32) for k in ('base','normal','mr')}
    O={k:np.zeros((T,T,3),np.float32) for k in I}
    for k in I: O[k][:H0]=np.asarray(Image.fromarray(I[k].astype(np.uint8)).resize((T,H0),Image.LANCZOS)); O[k][H0:]=O[k][H0-1:H0].mean(1,keepdims=True)
    uc,mg,sc=m.ex; Hx=max(12.,mg*T*.90); cx,cy=uc[0]*T,uc[1]*T; dens=sc*T; B=I['base']; x0,x1,y0,y1=[int(np.clip(q,0,T)) for q in (cx-Hx-2,cx+Hx+3,cy-Hx-2,cy+Hx+3)]; crop=B[y0:y1,x0:x1]; sg_=Hx*.30; raz=np.clip(crop/np.maximum(np.stack([gfi(crop[...,c],sg_,mode='reflect') for c in range(3)],-1),4),.35,2.2); Lx=crop.mean()
    am=lambda img,X,Y,ox=0,oy=0:np.stack([mc(img[...,c],[Y-oy,X-ox],order=1,mode='nearest') for c in range(3)],-1)
    esp=lambda x:(np.abs((x+Hx)%(4*Hx)-2*Hx)-Hx,np.sign((x+Hx)%(4*Hx)-2*Hx))        # repeticao espelhada, sem emenda
    alt=T-H0-10; tam=[]
    for q in m.memb: w,h=(q['La']*dens,q['Wd']*dens) if q['tipo']=='dobra' else (2*q['R']*dens,)*2; tam.append([max(24,w),max(24,min(h,alt))])
    tot=sum(t[0]+10 for t in tam); fe=min(1,(T-10)/max(tot,1)); x=6; rect=[]
    for q,(w,h) in zip(m.memb,tam):
        w=int(w*fe-(10*(1-fe))); h=int(h); rect.append((x,H0+5,w,h)); yy,xx=np.mgrid[-4:h+4,-4:w+4]; a=np.clip((xx+.5)/w,0,1); b=np.clip((yy+.5)/h,0,1)
        if q['tipo']=='dobra':
            t=1-np.abs(2*b-1); X=(a-.5)*(q['La']*(1-t)+q['Lm']*t)*dens; Y=(b-.5)*q['Wd']*dens; it=lambda C:np.stack([np.interp(a,q['sg'],C[:,c]) for c in range(3)],-1); s=(b*b*(3-2*b))[...,None]; low=it(q['Ct'])*(1-s)+it(q['Cl'])*s; low=low*(1-.10*np.sin(np.pi*b)**2)[...,None]
        else:
            dx,dy=a-.5,b-.5; r_=np.clip(2*np.hypot(dx,dy),0,1)[...,None]; te=np.arctan2(dy,dx)%(2*np.pi); X=dx*2*q['R']*dens; Y=dy*2*q['R']*dens; low=np.stack([np.interp(te,np.r_[q['te'],2*np.pi],np.r_[q['C'][:,c],q['C'][0,c]]) for c in range(3)],-1)*r_+q['C'].mean(0)*(1-r_)
        (mx,sx),(my,sy)=esp(X),esp(Y); ys,xs=slice(H0+1,H0+9+h),slice(x-4,x+w+4)
        O['base'][ys,xs]=np.clip(low*(1+(am(raz,cx+mx,cy+my,x0,y0)-1)*(1-.62*np.clip(abs(low.mean()-Lx)/60,0,1))),0,255); nn_=am(I['normal'],cx+mx,cy+my)/127.5-1; nn_[...,0]*=np.where(sx==0,1,sx)*.85; nn_[...,1]*=np.where(sy==0,1,sy)*.85; nn_/=np.linalg.norm(nn_,axis=-1,keepdims=True)+1e-6; O['normal'][ys,xs]=(nn_*.5+.5)*255; O['mr'][ys,xs]=am(I['mr'],cx+mx,cy+my); x+=w+10
    C=m.C; nova=C[:,:,1].max(1)>2; C[~nova,:,1]*=H0/T
    if nova.any():
        D=C[nova]; k=np.floor(D[:,:,1]/10).astype(int)-1; R_=np.array(rect,float)[k]; D[:,:,0]=(R_[...,0]+D[:,:,0]*R_[...,2])/T; D[:,:,1]=(R_[...,1]+(D[:,:,1]-10*(k+1))*R_[...,3])/T; C[nova]=D
    print('   dobras de pele',[(q['tipo'],r[2],r[3]) for q,r in zip(m.memb,rect)]); return O
def tex(img,size,q):
    b=io.BytesIO(); Image.fromarray(np.clip(img+.5,0,255).astype(np.uint8)).resize((size,size),Image.LANCZOS).save(b,'WEBP',quality=q,method=6); return b.getvalue()
def feet(n,d,m,W,idx):
    """orientacao plana de cada pata: o lado que ja esta apoiado (mais horizontal) serve de referencia para o outro"""
    o={}; ang=lambda v:np.arctan2(v[1],v[2]) if abs(np.arctan2(v[1],v[2]))>np.pi/2 else np.arctan2(v[1],np.hypot(v[0],v[2]))
    for a in 'FH':
        J={k:np.array(JUNTAS[n][a+k]) for k in 'LR'}; fi={k:ang(J[k][3]-J[k][2]) for k in 'LR'}; ta={k:ang(J[k][4]-J[k][3]) for k in 'LR'}; ref=max('LR',key=lambda k:fi[k]); v=J[ref][4]-J[ref][2]; fora=np.arctan2(v[0]*(1 if ref=='L' else -1),v[2])
        for k in 'LR':
            de=fi[k]-fi[ref]; yaw=fora*(1 if k=='L' else -1)
            q=J[k][4]-J[k][2]
            if abs(de)<.5 and q[2]>.3*np.hypot(q[0],q[1]): yaw=np.arctan2(q[0],q[2])      # pata esculpida dobrada para tras: usa a direcao da outra
            R=np.array([[np.cos(yaw),0,np.sin(yaw)],[0,1,0],[-np.sin(yaw),0,np.cos(yaw)]]); up=R@np.array([0,np.cos(de),-np.sin(de)]); fr=R@np.array([0,np.sin(de),np.cos(de)])
            sd='_E' if k=='L' else '_D'; nm=('mao' if a=='F' else 'pe')+sd; P=m.V[W[:,idx[nm]]>.5]; sola=np.percentile((P-J[k][2])@up,4); dd=(ta[k]-fi[k])-(ta[ref]-fi[ref])
            o[a+k]=dict(up=up.round(4).tolist(),frente=fr.round(4).tolist(),sola=float(sola),dedos0=float(dd),fora=float(np.degrees(yaw)*(1 if k=='L' else -1))); print('   pata',a+k,'up',up.round(2),'frente',fr.round(2),'sola %.3f dedos0 %.0f fora %.0f'%(sola,np.degrees(dd),o[a+k]['fora']),len(P))
    return {k:o[k] for k in ('FL','FR','HL','HR')}
def export(n,path):
    m,W,B,idx,I,d,_=build(n); sc=CFG[n]['scale']; TX_=atlas(n,m); ft=feet(n,d,m,W,idx)
    # separa vertices por canto (uv/normal distintos)
    key=np.c_[m.F.reshape(-1,1),np.round(m.C.reshape(-1,5)*[8192,8192,200,200,200]).astype(int)]; u,first,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); vi=m.F.reshape(-1)[first]; C=m.C.reshape(-1,5)[first]; idxs=inv.ravel().reshape(-1,3)
    # copia invertida das abas dos dentes (visiveis por dentro)
    vi2=vi; C2=C; F=idxs
    j,w=top4(W[vi2]); N=nrm(C2[:,2:5]); 
    a1=dict(POSITION=(m.V[vi2]*sc).astype(np.float32),NORMAL=N.astype(np.float32),TEXCOORD_0=C2[:,:2].astype(np.float32),JOINTS_0=j,WEIGHTS_0=w)
    if I: j2,w2=top4(I['W']); a2=dict(POSITION=(I['V']*sc).astype(np.float32),NORMAL=I['N'].astype(np.float32),COLOR_0=(np.c_[np.clip(I['C'],0,1)**2.2,np.ones(len(I['V']))]*255).round().astype(np.uint8),JOINTS_0=j2,WEIGHTS_0=w2)
    nodes=[];ibm=[]
    for nm,p,pa in B:
        q=p-(B[idx[pa]][1] if pa else 0); nodes.append(dict(name=nm,translation=(q*sc).round(6).tolist())); I4=np.eye(4); I4[3,:3]=-p*sc; ibm.append(I4.ravel())
    for i,(nm,p,pa) in enumerate(B):
        if pa: nodes[idx[pa]].setdefault('children',[]).append(i)
    legs={k:dict(ft[k],sola=ft[k]['sola']*sc,ponta=(np.array(JUNTAS[n][k][4])*sc).round(5).tolist()) for k in ft}
    rg=np.random.default_rng(1); ar=np.linalg.norm(np.cross(m.V[m.F[:,1]]-m.V[m.F[:,0]],m.V[m.F[:,2]]-m.V[m.F[:,0]]),axis=1); fs=rg.choice(len(m.F),60000,p=ar/ar.sum()); bc=rg.dirichlet([1,1,1],60000); Q=(m.V[m.F[fs]]*bc[...,None]).sum(1); QW=(W[m.F[fs]]*bc[...,None]).sum(1); lim=[idx[x] for x in idx if x.endswith(('_E','_D'))]; tq=QW[:,lim].sum(1)<.05; mid_=tq&(np.abs(Q[:,2]-1.5)<.8); yb=Q[mid_&(np.abs(Q[:,0])<.25),1]
    meta=dict(nome=n,escala=sc,comprimento=float(np.ptp(m.V[:,2])*sc),patas=legs,altura_eixo=float(B[0][1][1]*sc),focinho=(np.array([0,0,m.V[:,2].max()])*sc).tolist(),ventre=float((B[0][1][1]-np.percentile(yb,2))*sc),dorso=float((np.percentile(yb,99.5)-B[0][1][1])*sc),meia_largura=float(np.percentile(np.abs(Q[mid_,0]),98)*sc))
    # raio vertical da cauda/tronco por osso (para contato com o chao)
    rb={}
    for nm,p,pa in B:
        q=tq&(np.abs(Q[:,2]-p[2])<.2)&(np.abs(Q[:,0])<.3)
        if q.sum()>4 and (nm.startswith(('cauda','torax','lombar','quadril','peito','pescoco'))): rb[nm]=round(float((p[1]-np.percentile(Q[q,1],3))*sc),4)
    meta['raio_ventral']=rb; meta['boca_repouso']=BOCA_ABERTA[n]['abertura'] if n in BOCA_ABERTA else 0; nodes[0]['extras']=meta
    nodes.append(dict(name='malha',mesh=0,skin=0)); S=2048
    imgs=[(tex(TX_['base'],S,86),'image/webp','cor'),(tex(TX_['normal'],S,88),'image/webp','normal'),(tex(TX_['mr'],1024,80),'image/webp','rugosidade')]
    mats=[dict(name='pele',doubleSided=True,pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),metallicRoughnessTexture=dict(index=2),metallicFactor=0,roughnessFactor=1),normalTexture=dict(index=1)),dict(name='boca',doubleSided=True,pbrMetallicRoughness=dict(metallicFactor=0,roughnessFactor=.5))]
    write(path,[dict(attrs=a1,idx=F,material=0)]+([dict(attrs=a2,idx=I['F'],material=1)] if I else []),nodes=dict(nodes=nodes,roots=[0,len(nodes)-1]),skin=dict(joints=list(range(len(B))),ibm=np.array(ibm)),images=imgs,materials=mats[:2 if I else 1])
    import os; print(n,'OK: ossos',len(B),'verts',len(vi2),'tris',len(F),'MB %.2f'%(os.path.getsize(path)/1e6),'comprimento %.2f m'%meta['comprimento'],'texturas',[len(i[0])//1024 for i in imgs],'ventre',meta['ventre'],'dorso',meta['dorso'])
    pickle.dump(dict(W=W,B=B,idx=idx,V=m.V,F=m.F),open(f'{n}_final.pkl','wb'))
if __name__=='__main__':
    import os; os.makedirs('out',exist_ok=True)
    for n in sys.argv[1:] or ['sentinel','alligator','asiatico','pampa','austriaco','rhino','hauro','caravela','mortheiro']: export(n,f'out/{n}.glb')
