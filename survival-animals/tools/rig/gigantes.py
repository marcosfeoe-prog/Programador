"""Tubarão-amarelo e Dangion: esqueleto próprio, boca de verdade e pesos suaves.
uso: python3 gigantes.py <Golden_Reef_Guardian.glb> <Whiskered_River_Giant.glb> <pasta-de-saida>
Tubarão: remove duas hastes soltas no dorso, desenrola a cauda (veio dobrada para o lado), recorta a fenda da boca e cria céu, assoalho, garganta e dentes.
Dangion: remove os barbilhões fundidos, abre os lábios pelo vinco esculpido e refaz seis barbilhões simétricos com ossos próprios."""
import sys,io,os
from collections import defaultdict
import numpy as np, scipy.sparse as sp, scipy.sparse.csgraph as cg
from scipy.interpolate import UnivariateSpline, CubicSpline
from PIL import Image
from glb import *; from geo import *; from glbw import write
ENT={}
def seg(P,a,b): a=np.array(a);b=np.array(b); t=np.clip(((P-a)@(b-a))/((b-a)@(b-a)),0,1); return np.linalg.norm(P-(a+t[:,None]*(b-a)),axis=1)
def viz(F,n):
    import scipy.sparse as sp; E=np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]; return sp.coo_matrix((np.ones(len(E)),(E[:,0],E[:,1])),shape=(n,n)).tocsr()
def tira_hastes(V,F):
    base=(-.112,1.455,-.040); d=np.minimum(seg(V,base,(-.124,1.785,-.088)),seg(V,base,(-.127,1.782,-.224)))
    ok=(d<.038)&(V[:,1]>1.462); A=viz(F,len(V)); A=A+A.T; sel=np.zeros(len(V),bool); fr=[4652,4533]; sel[fr]=1
    while len(fr):
        nb=np.unique(A[fr].indices); nb=nb[ok[nb]&~sel[nb]]; sel[nb]=1; fr=list(nb)
    return sel
def sstep(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def limpa(m):
    """remove as hastes e fecha o furo; devolve posições por vértice de desenho"""
    V,inv=weld(m['P']); F0=m['F']; F=inv[F0]; s=tira_hastes(V,F); s|=(np.bincount(F.ravel(),s[F].any(1).repeat(3),len(V))>0); k=s[F].sum(1); fica=k==0; borda=F0[(k>0)]
    anel=[v for v in np.unique(borda) if not s[inv[v]]]
    # ordena o anel pela borda aberta
    e={}
    for t in F[fica]:
        for a,b in ((t[0],t[1]),(t[1],t[2]),(t[2],t[0])): e[(a,b)]=1
    ab=[(a,b) for (a,b) in e if (b,a) not in e]; prox={b:a for a,b in ab}; ini=ab[0][0]; L=[ini]
    while prox[L[-1]]!=ini: L.append(prox[L[-1]])
    rep={}; 
    for t0,t in zip(F0[fica],F[fica]):
        for v0,v in zip(t0,t): rep.setdefault(v,v0)
    P=m['P'].copy(); N=m['N'].copy(); U=m['UV'].copy(); c=V[L].mean(0); P=np.r_[P,[c]]; N=np.r_[N,[N[[rep[v] for v in L]].mean(0)]]; U=np.r_[U,[U[rep[L[0]]]]]; ci=len(P)-1
    nf=[]; 
    for i in range(len(L)):
        a,b=L[i],L[(i+1)%len(L)]; nf.append((rep[a],rep[b],ci))
    F1=np.r_[F0[fica],np.array(nf)]
    # uvs do leque: todos com a cor do vizinho (evita atravessar a costura)
    us,first,iv=np.unique(F1.ravel(),return_index=True,return_inverse=True); return dict(P=P[us],N=N[us],UV=U[us],F=iv.reshape(-1,3))
def centro_x(S,V,z,topo=None):
    L=max(S.loops(V[:,2],z),key=lambda l:l['len']); p=L['pts'].reshape(-1,3); return (p[:,0].min()+p[:,0].max())/2
def endireita(V,F,z0,passes=3,z1=3.4):
    """desenrola a curva lateral: cada fatia perpendicular à linha central vira uma fatia reta"""
    V=V.copy()
    for k in range(passes):
        S=Surf(V,F); zmin=V[:,2].min(); zs=np.linspace(z1,zmin+.06,60); C=np.array([[centro_x(S,V,z),z] for z in zs]); C[:,0]*=sstep(-z0-.35,-z0+.55,-C[:,1]); w=np.where(C[:,1]>z0,8.,1.)
        # suaviza (nadadeiras pélvicas mexem um pouco no centro)
        sp=UnivariateSpline(-C[:,1],C[:,0],w=w*60,k=4,s=len(zs)*1.0); t=np.linspace(-z1,-zmin+.10,900); x=sp(t)*sstep(-z0-.35,-z0+.55,t)
        X=np.c_[x,-t]; T=np.gradient(X,axis=0); l=np.linalg.norm(T,axis=1); T/=l[:,None]; s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(X,axis=0),axis=1))]; Nn=np.c_[-T[:,1],T[:,0]]  # normal: +x quando anda para -z
        q=V[:,[0,2]]; o=np.empty(len(V)); r=np.empty(len(V)); fora=q[:,1]>=z1
        for a in range(0,len(q),2000):
            d=((q[a:a+2000,None]-X[None])**2).sum(2); i=d.argmin(1); dd=q[a:a+2000]-X[i]; o[a:a+2000]=s[i]+(dd*T[i]).sum(1); r[a:a+2000]=(dd*Nn[i]).sum(1)
        V[~fora,0]=r[~fora]; V[~fora,2]=z1-o[~fora]; print('passe',k,'desvio max',np.abs(x).max().round(3),'comprimento',(V[:,2].max()-V[:,2].min()).round(3))
    return V
# esqueleto do Tubarão-amarelo
COMP=10.0
def top4(W):
    o=np.argsort(-W,axis=1)[:,:4]; w=np.take_along_axis(W,o,1); w[w<.008]=0; w/=w.sum(1,keepdims=True); q=np.round(w*255).astype(int); q[:,0]+=255-q.sum(1); return np.where(q>0,o,0).astype(np.uint8),q.astype(np.uint8)
def normais(V,F):
    n=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); N=np.zeros_like(V)
    for k in range(3): np.add.at(N,F[:,k],n)
    return N/(np.linalg.norm(N,axis=1,keepdims=True)+1e-12)
def cadeia(z,zt,zc,hw,nc,idx,W):
    """corpo em segmentos ao longo de z, com transição suave"""
    NT=len(zt)-1; seq=['cauda_%02d'%i for i in range(NT,0,-1)]+['corpo','cabeca']; bd=np.r_[zt[1:NT][::-1],zt[0],zc]
    up=[np.ones(len(z))]+[sstep(b-h,b+h,z) for b,h in zip(bd,hw)]+[np.zeros(len(z))]
    for k,nm in enumerate(seq): W[:,idx[nm]]=up[k]-up[k+1]
def grava(R,out,tam=(2048,2048,1024),prim2=None):
    B,idx,V,W,inv,m,sc=R['B'],R['idx'],R['V'],R['W'],R['inv'],R['m'],R['sc']; nodes=[];ibm=[]
    for nm,p,pa in B:
        p=np.array(p,float); q=p-(np.array(B[idx[pa]][1]) if pa else 0); nodes.append(dict(name=nm,translation=(q*sc).round(6).tolist())); I=np.eye(4); I[3,:3]=-p*sc; ibm.append(I.ravel())
    for i,(nm,p,pa) in enumerate(B):
        if pa: nodes[idx[pa]].setdefault('children',[]).append(i)
    zf=float(V[:,2].max()); nodes[0]['extras']=dict(nome=R['nome'],escala=sc,altura_eixo=R['Y0']*sc,focinho=[0,.9*sc,zf*sc],altura=float(np.ptp(V[:,1])*sc),**R['meta']); nodes.append(dict(name='malha',mesh=0,skin=0))
    def tex(k,size,q): b=io.BytesIO(); Image.open(io.BytesIO(m[k])).convert('RGB').resize((size,size),Image.LANCZOS).save(b,'WEBP',quality=q,method=6); return b.getvalue()
    im=[(tex('base',tam[0],88),'image/webp','cor'),(tex('normal',tam[1],88),'image/webp','normal'),(tex('mr',tam[2],82),'image/webp','rugosidade')]; j,w=top4(W[inv]); N=R['N'][inv]
    # normais: média da malha girada junto com o corpo, mantendo o relevo fino da textura
    prims=[dict(attrs=dict(POSITION=(V[inv]*sc).astype(np.float32),NORMAL=N.astype(np.float32),TEXCOORD_0=m['UV'].astype(np.float32),JOINTS_0=j,WEIGHTS_0=w),idx=m['F'],material=0)]
    mats=[dict(name='pele',doubleSided=True,pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),metallicRoughnessTexture=dict(index=2),metallicFactor=0,roughnessFactor=1),normalTexture=dict(index=1))]
    if prim2: j2,w2=top4(prim2['W']); prims.append(dict(attrs=dict(POSITION=(prim2['V']*sc).astype(np.float32),NORMAL=prim2['N'].astype(np.float32),COLOR_0=(np.c_[np.clip(prim2['C'],0,1)**2.2,np.ones(len(prim2['V']))]*255).round().astype(np.uint8),JOINTS_0=j2,WEIGHTS_0=w2),idx=prim2['F'],material=1)); mats.append(dict(name='boca',doubleSided=True,pbrMetallicRoughness=dict(metallicFactor=0,roughnessFactor=.45)))
    write(out,prims,nodes=dict(nodes=nodes,roots=[0,len(nodes)-1]),skin=dict(joints=list(range(len(B))),ibm=np.array(ibm)),images=im,materials=mats); import os; print('OK',out,'ossos',len(B),'MB %.2f'%(os.path.getsize(out)/1e6),'escala %.4f'%sc)
def fatia(V,F,val,ax=0):
    """contorno ordenado do corte x=val (o maior)"""
    d=V[:,ax]-val; t=d[F]; pos=t>0; k=pos.sum(1); T=np.where((k==1)|(k==2))[0]; pts={}; viz={}
    for ti in T:
        ks=[]
        for i in range(3):
            a,b=F[ti][i],F[ti][(i+1)%3]
            if (d[a]>0)!=(d[b]>0): u=d[a]/(d[a]-d[b]); e=(min(a,b),max(a,b)); pts[e]=V[a]*(1-u)+V[b]*u; ks.append(e)
        viz.setdefault(ks[0],[]).append(ks[1]); viz.setdefault(ks[1],[]).append(ks[0])
    vis=set(); best=[]
    for s in viz:
        if s in vis: continue
        L=[s]; vis.add(s); c=s
        while True:
            n=[q for q in viz[c] if q not in vis]
            if not n: break
            c=n[0]; vis.add(c); L.append(c)
        if len(L)>len(best): best=L
    return np.array([pts[k] for k in best])
def bfs(F,n,sem,ok):
    A=viz(F,n); A=(A+A.T).tocsr(); s=np.zeros(n,bool); fr=[i for i in sem if ok[i]]; s[fr]=1
    while len(fr): nb=np.unique(A[fr].indices); nb=nb[ok[nb]&~s[nb]]; s[nb]=1; fr=list(nb)
    return s
def contorno(F,fica):
    """laços de borda abertos depois da remoção"""
    e=set()
    for t in F[fica]:
        for a,b in ((t[0],t[1]),(t[1],t[2]),(t[2],t[0])): e.add((a,b))
    prox=defaultdict(list)
    for a,b in e:
        if (b,a) not in e: prox[b].append(a)
    L=[]; vis=set()
    for s in list(prox):
        if s in vis: continue
        l=[s]; vis.add(s); c=s
        while True:
            n=[q for q in prox[c] if q not in vis]
            if not n: break
            c=n[0]; vis.add(c); l.append(c)
        L.append(l)
    return sorted(L,key=len,reverse=True)
def abre_boca(V,F,I,it=4):
    """retira as faces com vértices internos e devolve os dois lábios, do canto direito (-x) ao esquerdo (+x)"""
    rem=I[F].any(1)
    while True: # sem pontas soltas: vértice de borda repetido
        L=contorno(F,~rem); break
    print('lacos',[len(l) for l in L][:6],'faces retiradas',rem.sum()); l=L[0]; x=V[l,0]; a=int(np.argmin(x)); l=l[a:]+l[:a]; b=int(np.argmax(V[l,0])); A=l[:b+1]; B=[l[0]]+l[b:][::-1]
    yA,yB=V[A,1].mean(),V[B,1].mean(); zA,zB=V[A,2].mean(),V[B,2].mean(); inf,sup=(A,B) if (zA<zB) else (B,A); return rem,inf,sup
def alisa(V,arco,it,alvo=None,k=.5):
    P=V[arco].copy()
    for _ in range(it): P[1:-1]+=k*(.5*(P[:-2]+P[2:])-P[1:-1])
    return P
def compacta(V,F,inv,m,rem,arcos):
    """tira faces removidas e vértices órfãos; refaz os índices de desenho"""
    fica=~rem; F0=m['F'][fica]; us=np.unique(F0); mapa=-np.ones(len(m['P']),int); mapa[us]=np.arange(len(us)); w=np.unique(inv[us]); mw=-np.ones(len(V),int); mw[w]=np.arange(len(w))
    m2=dict(m); m2['F']=mapa[F0]; m2['UV']=m['UV'][us]; m2['P']=m['P'][us]; m2['N']=m['N'][us]; return V[w],mw[F[fica]],mw[inv[us]],m2,[mw[np.array(a)] for a in arcos]
def arcu(P): d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]; return d/d[-1]
def bolsa(Pi,Ps,wi,ws,garg,cores,cova,ceu,dentes,nb,jb,cb,wg=.45,lab=.035):
    """interior: assoalho e céu da boca que se encontram na garganta, mais dentes. garg(u)->ponto; wi/ws = peso de mandíbula na borda"""
    VV=[];FF=[];CC=[];WW=[]; n0=0; S_=np.array([0,.05,.13,.26,.45,.70,1.])
    def folha(P,wj,s):
        nonlocal n0
        u=arcu(P); G=np.array([garg(q) for q in u]); M=len(P); R=[]; lat=np.sin(np.pi*np.clip(u,0,1))**.6
        for q in S_:
            X=P*(1-q)+G*q; dob=np.clip(q/.13,0,1); prof=(1-np.clip((q-.13)/.87,0,1)**2); X=X.copy(); X[:,1]+=s*(cova if s<0 else ceu)*dob*prof*lat*(np.sin(np.pi*np.clip(q,.13,1)*.5+.6)); R.append(X)
        R=np.array(R); 
        for i,q in enumerate(S_):
            VV.append(R[i]); c=np.array(cores[0])*(1-min(1,q/.13))+np.array(cores[1])*min(1,q/.13) if q<.13 else np.array(cores[1])*(1-(q-.13)/.87)**1.3+np.array(cores[2])*(1-(1-(q-.13)/.87)**1.3); CC.append(np.repeat(c[None],M,0)); w=np.zeros((M,nb)); wjj=wj*(1-q**1.5)+wg*q**1.5; w[:,jb]=wjj; w[:,cb]=1-wjj; WW.append(w)
        for i in range(len(S_)-1):
            for k in range(M-1):
                a=n0+i*M+k; b=a+1; c=a+M; d=c+1; FF.extend([(a,b,c),(b,d,c)] if s<0 else [(a,c,b),(b,c,d)])
        n0+=len(S_)*M; return R,u
    Ri,ui=folha(Pi,wi,-1); Rs,us=folha(Ps,ws,1)
    def fila(R,u,wj,s,n,h0,rec,larg,ini):
        nonlocal n0
        for k in range(n):
            q=ini+(1-2*ini)*(k+.5)/n; P0=np.array([np.interp(q,u,R[0][:,c]) for c in range(3)]); P1=np.array([np.interp(q,u,R[2][:,c]) for c in range(3)]); dq=1e-2; T=np.array([np.interp(q+dq,u,R[0][:,c])-np.interp(q-dq,u,R[0][:,c]) for c in range(3)]); T/=np.linalg.norm(T); den=P1-P0; den[1]=0; den/=np.linalg.norm(den)+1e-9; b=P0+den*rec; b[1]-=s*h0*.22; hh=h0*(.45+.55*np.sin(np.pi*q)**.7)*(1-.13*((k*7)%3)); la=larg*(.6+.4*np.sin(np.pi*q)); ap=b+np.array([0,s*hh*1.2,0])+den*hh*.25; esp=den*la*.32
            pts=np.array([b-T*la/2,b-esp,b+T*la/2,b+esp,ap]); VV.append(pts); CC.append(np.array([[.74,.66,.52]]*4+[[.97,.95,.88]])); w=np.zeros((5,nb)); wj_=float(np.interp(q,u,wj)); w[:,jb]=wj_; w[:,cb]=1-wj_; WW.append(w)
            for i in range(4): FF.append((n0+i,n0+(i+1)%4,n0+4) if s<0 else (n0+(i+1)%4,n0+i,n0+4))
            n0+=5
    for (qual,n,h,rec,larg,ini) in dentes: fila(*( (Ri,ui,wi,1) if qual=='i' else (Rs,us,ws,-1)),n,h,rec,larg,ini)
    Vx=np.concatenate(VV); Fx=np.array(FF); N=normais(Vx,Fx); return dict(V=Vx,F=Fx,N=N,C=np.concatenate(CC),W=np.concatenate(WW))
def tubarao2():
    raw=mesh(ENT['tubarao.glb']); m=limpa(raw); m.update({k:raw[k] for k in('base','normal','mr')}); V,inv=weld(m['P']); F=inv[m['F']]; V=endireita(V,F,-.3); x,y,z=V.T; ax=np.abs(x)
    X=[0,.05,.1,.15,.2,.25,.28,.305]; zL=np.interp(ax,X,[3.44,3.43,3.40,3.36,3.30,3.20,3.12,3.06]); yL=np.interp(ax,X,[.597,.6,.597,.59,.572,.562,.55,.553]); zU=np.interp(ax,X,[3.49,3.485,3.46,3.42,3.365,3.26,3.17,3.08])
    ok=(ax<.312)&(z>2.95)&(z<zU)&(y>yL+.008)&(y<.73); I=bfs(F,len(V),np.where(ok&(ax<.05)&(z<3.1))[0],ok); N0=normais(V,F); rem,inf,sup=abre_boca(V,F,I); V,F,inv,m,(inf,sup)=compacta(V,F,inv,m,rem,(inf,sup))
    Pi=alisa(V,inf,5); Ps=alisa(V,sup,4); V[inf]=Pi; V[sup]=Ps; return V,F,inv,m,inf,sup
def tubarao_final():
    V,F,inv,m,inf,sup=tubarao2(); S=Surf(V,F); N=normais(V,F); sc=COMP/np.ptp(V[:,2]); x,y,z=V.T; ax=np.abs(x)
    Y0=.92; ZC=.62; NT=8; zt=np.array([.05,-.45,-.95,-1.42,-1.86,-2.28,-2.72,-3.16,-3.62]); yt=[.92,.90,.86,.80,.76,.78,.92,1.10]
    B=[('corpo',(0,Y0,ZC),None),('cabeca',(0,.90,2.02),'corpo'),('mandibula',(0,.60,2.66),'cabeca'),('branquias',(0,.86,1.86),'corpo')]
    for i in range(NT): B.append((f'cauda_{i+1:02d}',(0,yt[i],zt[i]),f'cauda_{i:02d}' if i else 'corpo'))
    Nd={'dorsal_1':((0,1.36,-.46),(0,1.90,-.93),.66,.20,'cauda_01'),'dorsal_2':((0,1.12,-1.55),(0,1.31,-1.82),.42,.14,'cauda_04'),
        'peitoral_E':((.60,.74,1.36),(1.28,.0,.22),1.42,.34,'corpo'),'peitoral_D':((-.60,.74,1.36),(-1.28,.0,.22),1.42,.34,'corpo'),
        'pelvica_E':((.30,.46,-.40),(.55,.11,-.82),.56,.18,'cauda_01'),'pelvica_D':((-.30,.46,-.40),(-.55,.11,-.82),.56,.18,'cauda_01'),'anal':((0,.44,-1.55),(0,.08,-1.95),.46,.15,'cauda_04')}
    for k,(b,_,_,_,p) in Nd.items(): B.append((k,b,p))
    idx={b[0]:i for i,b in enumerate(B)}; W=np.zeros((len(V),len(B))); cadeia(z,zt,2.02,np.r_[np.full(NT-1,.21),.26,.34],0,idx,W)
    um=np.zeros(len(V),bool); um[inf[2:-2]]=1; um|=(ax<.27)&(y<.60)&(z>3.02)&(z<np.interp(ax,[0,.1,.2,.27],[3.44,3.40,3.30,3.14])+.004); zero=(z<2.42)|(y>.82); zero[sup[2:-2]]=1; zero|=(z>np.interp(ax,[0,.1,.2,.28,.34],[3.49,3.46,3.365,3.2,3.12])+.01)&(y<.9)&(z>3.1); um&=~zero
    fx=np.where(um|zero)[0]; jaw=np.clip(S.harmonic(fx,um[fx].astype(float)),0,1); W*=(1-jaw)[:,None]; W[:,idx['mandibula']]+=jaw; print('mandibula',um.sum(),zero.sum(),(jaw>.5).sum(),'cantos',jaw[[inf[0],inf[-1]]].round(2))
    g=.8*np.exp(-((z-1.86)/.24)**2)*np.exp(-((y-.86)/.30)**2)*sstep(.30,.55,ax)*(1-jaw); W*=(1-g)[:,None]; W[:,idx['branquias']]+=g
    for k,(b,t,L,h,p) in Nd.items():
        tip=int(np.argmin(np.linalg.norm(V-np.array(t),axis=1))); d=S.geod(tip); w=1-sstep(L-h,L+h*.35,d); W*=(1-w)[:,None]; W[:,idx[k]]+=w
    garg=lambda u:np.array([-.20*np.cos(np.pi*u),.69,2.62+.05*np.sin(np.pi*u)])
    p2=bolsa(V[inf],V[sup],jaw[inf],jaw[sup],garg,[(.62,.40,.32),(.42,.17,.20),(.05,.015,.02)],.085,.13,[('i',25,.074,.030,.044,.05),('i',21,.050,.075,.034,.09),('s',27,.078,.070,.046,.05),('s',22,.050,.115,.034,.09)],len(B),idx['mandibula'],idx['cabeca'])
    print('interior',len(p2['V']),len(p2['F'])); R=dict(nome='tubarao',V=V,F=F,N=N,B=B,idx=idx,W=W/W.sum(1,keepdims=True),m=m,inv=inv,sc=sc,Y0=Y0,meta=dict(comprimento=COMP,ventre=float((Y0-.28)*sc),dorso=float((1.52-Y0)*sc),boca_repouso=0)); return R,p2
def curvatura(S,V,N): H=-(S.L@V)/np.maximum(S.M,1e-9)[:,None]; return (H*N).sum(1)   # >0: côncavo
def caminho(V,F,custo,a,b):
    E=np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]; l=np.linalg.norm(V[E[:,0]]-V[E[:,1]],axis=1); w=l*(custo[E[:,0]]+custo[E[:,1]])/2; G=sp.coo_matrix((w,(E[:,0],E[:,1])),shape=(len(V),)*2).tocsr(); G=G.maximum(G.T); d,p=cg.dijkstra(G,indices=a,return_predecessors=True); L=[b]
    while L[-1]!=a: L.append(p[L[-1]])
    return L[::-1]
def tampa(V,F,inv,m,sel):
    """retira vértices selecionados e fecha cada furo com um leque; cada fatia herda a cor da face vizinha"""
    sel=sel.copy()
    while True:
        k=sel[F].any(1); fica=~k; e=set()
        for t in F[fica]:
            for a,b in ((t[0],t[1]),(t[1],t[2]),(t[2],t[0])): e.add((a,b))
        sai=defaultdict(int)
        for a,b in e:
            if (b,a) not in e: sai[b]+=1
        ruim=[v for v,c in sai.items() if c>1]
        if not ruim: break
        sel[ruim]=1
    F0=m['F']; P,N,U=list(m['P']),list(m['N']),list(m['UV']); V=list(V); inv=list(inv); nf=[]; dono={}
    for t0,t in zip(F0[fica],F[fica]):
        for i in range(3): dono[(t[i],t[(i+1)%3])]=(t0[i],t0[(i+1)%3])
    for L in contorno(F,fica):
        if len(L)<3: continue
        c=np.mean([V[v] for v in L],0); nv=len(V); V.append(c)
        for i in range(len(L)):
            a,b=L[i],L[(i+1)%len(L)]; b0,a0=dono[(b,a)]; P.append(c); N.append((N[a0]+N[b0])/2); U.append((U[a0]+U[b0])/2); inv.append(nv); nf.append((a0,b0,len(P)-1))
    m=dict(m); m['P'],m['N'],m['UV']=np.array(P),np.array(N),np.array(U); m['F']=np.r_[F0[fica],np.array(nf)]; V=np.array(V); inv=np.array(inv); return compacta(V,inv[m['F']],inv,m,np.zeros(len(m['F']),bool),[])[:4]
def corta(V,F,inv,m,P):
    """abre a malha ao longo do caminho P (pontas inteiras): cópia de baixo e cópia de cima"""
    inc=defaultdict(list)
    for i,t in enumerate(F):
        for v in t: inc[v].append(i)
    dirE={}
    for i,t in enumerate(F):
        for a,b in ((t[0],t[1]),(t[1],t[2]),(t[2],t[0])): dirE[(a,b)]=i
    novo={}; troca=[]; V=list(V); nv0=len(V)
    for j in range(1,len(P)-1):
        p,v,n=P[j-1],P[j],P[j+1]; fs=inc[v]; ini=dirE[(p,v)]; g={ini}; fr=[ini]
        while fr:
            f=fr.pop(); 
            for w in F[f]:
                if w==v or w==p or w==n: continue
                for q in fs:
                    if q not in g and w in F[q]: g.add(q); fr.append(q)
        assert dirE[(v,n)] in g; novo[v]=len(V); V.append(V[v]); troca.append((v,g))
    V=np.array(V); F=F.copy(); m=dict(m); F0=m['F'].copy(); P0=list(m['P']); N0=list(m['N']); U0=list(m['UV']); inv=list(inv); cp={}
    for v,g in troca:
        for f in g:
            for c in range(3):
                if F[f,c]==v:
                    k=(F0[f,c],); 
                    if k not in cp: cp[k]=len(P0); P0.append(P0[k[0]]); N0.append(N0[k[0]]); U0.append(U0[k[0]]); inv.append(novo[v])
                    F0[f,c]=cp[k]
    m['P'],m['N'],m['UV'],m['F']=map(np.array,(P0,N0,U0,F0)); inv=np.array(inv); F=inv[F0]; a=[P[0]]+[novo[v] for v in P[1:-1]]+[P[-1]]; ya=np.mean([V[F[f]].mean(0)[1] for v,g in troca for f in g]); gs={v:g for v,g in troca}; yb=np.mean([V[F[f]].mean(0)[1] for v in gs for f in inc[v] if f not in gs[v]]); print('lado da cópia y %.3f, outro %.3f'%(ya,yb)); return (V,F,inv,m,a,list(P)) if ya<yb else (V,F,inv,m,list(P),a)
def barbas_sel(V,F,pontas=(2699,11370,9762,4862,10372,4647)):
    """barbilhões esculpidos: o que está colado à linha central de cada um, da ponta até a pele"""
    S=Surf(V,F); sel=np.zeros(len(V),bool)
    for t in pontas:
        d=S.geod(t); c=V[t]; pc=[c]; G=[]
        for iso in np.arange(.006,.46,.006):
            l=min(S.loops(d,iso),key=lambda l:np.linalg.norm(l['c']-c))
            if len(G)>3 and l['len']>max(.046,1.5*np.median(G[-5:])): break
            c=l['c']; pc.append(c); G.append(l['len'])
        pc=np.array(pc); u=pc[-1]-pc[-3]; u/=np.linalg.norm(u); pc=np.r_[pc,[pc[-1]+u*.003]]; dd=np.min([seg(V,pc[i],pc[i+1]) for i in range(len(pc)-1)],axis=0); r=np.percentile(G,85)/6.283; q=(dd<r*1.55)&(d<iso+.010); sel|=q; print('  barbilhão',t,'raio',round(float(r),4),'verts',q.sum(),'base',pc[-1].round(3))
    return sel
def resto(V,F):
    S=Surf(V,F); g=S.geod(int(np.argmin(np.linalg.norm(V-np.array([0,.1,.6]),axis=1)))); q=np.where((V[:,2]>.70)&(V[:,1]<-.095))[0]; return [int(q[np.argmax(g[q])])] if len(q) else []
def sem_barbas():
    raw=mesh(ENT['dangion.glb']); m=dict(raw); V,inv=weld(m['P']); F=inv[m['F']]; V,F,inv,m=tampa(V,F,inv,m,barbas_sel(V,F))
    for _ in range(4):
        t=resto(V,F)
        if not t: break
        V,F,inv,m=tampa(V,F,inv,m,barbas_sel(V,F,t))
    return V,F,inv,m
COMPD=5.0
def tubo(pts,r0,r1,n,lados,cor,nb,ossos,pai,base_peso=1.0):
    """barbilhão: tubo afinado ao longo de uma curva; ossos=[(índice, s inicial)]"""
    pts=np.array(pts,float); t=arcu(pts); cs=CubicSpline(t,pts); q=np.linspace(0,1,n); C=cs(q); T=cs(q,1); T/=np.linalg.norm(T,axis=1)[:,None]; up=np.array([0,1.,0]); VV=[];NN=[];WW=[];CC=[];FF=[]
    s0=np.array([s for _,s in ossos]+[1.0]); 
    for i in range(n):
        X=np.cross(up,T[i]); X/=np.linalg.norm(X); Y=np.cross(T[i],X); r=r0*(1-q[i])**.8+r1; w=np.zeros(nb)
        for k,(b,s) in enumerate(ossos):
            h=.10; a=sstep(s-h,s+h,q[i]) if k else (1. if q[i]>.0 else 1.); z=1-sstep(s0[k+1]-h,s0[k+1]+h,q[i]) if k<len(ossos)-1 else 1.; w[b]=a*z
        w[pai]=0; w/=w.sum()
        for j in range(lados): a=2*np.pi*j/lados; d=X*np.cos(a)+Y*np.sin(a); VV.append(C[i]+d*r); NN.append(d); WW.append(w); CC.append(np.array(cor)*(1.25-.45*q[i])*(.85+.3*(d[1]>0)))
        if i: 
            for j in range(lados): a=(i-1)*lados+j; b=(i-1)*lados+(j+1)%lados; c=a+lados; d=b+lados; FF+= [(a,c,b),(b,c,d)]
    VV.append(C[-1]+T[-1]*r1); NN.append(T[-1]); WW.append(WW[-1]); CC.append(CC[-1]); m=len(VV)-1; FF+=[((n-1)*lados+j,m,(n-1)*lados+(j+1)%lados) for j in range(lados)]
    return dict(V=np.array(VV),N=np.array(NN),W=np.array(WW),C=np.array(CC),F=np.array(FF))
def junta(L):
    n=0; F=[]; 
    for l in L: F.append(l['F']+n); n+=len(l['V'])
    return dict(V=np.concatenate([l['V'] for l in L]),N=np.concatenate([l['N'] for l in L]),W=np.concatenate([l['W'] for l in L]),C=np.concatenate([l['C'] for l in L]),F=np.concatenate(F))
def dangion():
    V,F,inv,m=sem_barbas(); S=Surf(V,F); N=normais(V,F); H=curvatura(S,V,N); custo=np.exp(-np.clip(H,-300,900)/260); pt=lambda p:int(np.argmin(np.linalg.norm(V-np.array(p),axis=1))); c=pt((-.004,-.012,.771)); L=[caminho(V,F,custo,c,pt((s*.076,-.059,.682))) for s in(-1,1)]; P=L[0][::-1]+L[1][1:]; print('corte',len(P),V[P[0]].round(3),V[P[-1]].round(3))
    V[P]=alisa(V,P,4); V,F,inv,m,inf,sup=corta(V,F,inv,m,P); S=Surf(V,F); N=normais(V,F); sc=COMPD/np.ptp(V[:,2]); x,y,z=V.T; ax=np.abs(x)
    Y0=.02; ZC=.17; NT=8; zt=np.array([.03,-.09,-.21,-.32,-.43,-.53,-.62,-.70,-.80]); yt=[.02,.02,.015,.01,.005,0,0,0]
    B=[('corpo',(0,Y0,ZC),None),('cabeca',(0,.015,.47),'corpo'),('mandibula',(0,-.052,.612),'cabeca'),('branquias',(0,-.01,.43),'corpo')]
    for i in range(NT): B.append((f'cauda_{i+1:02d}',(0,yt[i],zt[i]),f'cauda_{i:02d}' if i else 'corpo'))
    costas=lambda q:np.interp(q,[-.70,-.45,-.40,-.10,.10,.2],[.062,.098,.104,.168,.196,.2]); ventre=lambda q:np.interp(q,[-.70,-.62,-.38,-.2],[-.05,-.066,-.103,-.13])
    B+= [('dorsal_1',(0,.165,-.10),'cauda_01'),('dorsal_2',(0,.088,-.52),'cauda_05'),('anal',(0,-.082,-.48),'cauda_05'),('peitoral_E',(.125,-.072,.355),'corpo'),('peitoral_D',(-.125,-.072,.355),'corpo'),('pelvica_E',(.062,-.118,-.10),'cauda_01'),('pelvica_D',(-.062,-.118,-.10),'cauda_01')]
    fios={}
    for l,s in (('E',1),('D',-1)):
        fios['a_'+l]=([(s*.050,-.018,.758),(s*.083,-.030,.800),(s*.125,-.068,.800),(s*.155,-.112,.720),(s*.166,-.140,.600),(s*.168,-.150,.490)],.0066,.0011,4,'cabeca'); fios['b_'+l]=([(s*.053,-.064,.700),(s*.068,-.098,.700),(s*.084,-.134,.655),(s*.091,-.160,.570),(s*.092,-.170,.480)],.0054,.0010,3,'mandibula'); fios['c_'+l]=([(s*.033,-.058,.736),(s*.038,-.088,.730),(s*.042,-.116,.690),(s*.044,-.136,.625)],.0046,.0010,2,'mandibula')
    ob={}
    for k,(pts,r0,r1,n,pai) in fios.items():
        t=arcu(np.array(pts)); cs=CubicSpline(t,np.array(pts)); ob[k]=[]
        for i in range(n): nm=f'barba_{k}_{i+1}'; B.append((nm,tuple(cs(i/n)),pai if i==0 else f'barba_{k}_{i}')); ob[k].append((nm,i/n))
    idx={b[0]:i for i,b in enumerate(B)}; W=np.zeros((len(V),len(B))); cadeia(z,zt,.47,np.r_[np.full(NT-1,.05),.065,.07],0,idx,W)
    # mandíbula
    um=np.zeros(len(V),bool); um[inf[2:-2]]=1; zc=.682; quilha=(y<-.045)&(z>.70)&(ax<.040); um|=quilha&(N[:,1]<0)&~np.isin(np.arange(len(V)),sup); zero=(z<.585)|(y>.02); zero[sup[2:-2]]=1; zero|=(y>np.interp(z,[.68,.72,.75,.78],[-.045,-.035,-.02,-.004]))&(z>.67); um&=~zero; fx=np.where(um|zero)[0]; jaw=np.clip(S.harmonic(fx,um[fx].astype(float)),0,1); W*=(1-jaw)[:,None]; W[:,idx['mandibula']]+=jaw; print('mandibula',um.sum(),(jaw>.5).sum())
    g=.8*np.exp(-((z-.43)/.055)**2)*np.exp(-((y+.03)/.075)**2)*sstep(.07,.12,ax)*(1-jaw); W*=(1-g)[:,None]; W[:,idx['branquias']]+=g
    def nad(k,w): 
        W[:]*=(1-w)[:,None]; W[:,idx[k]]+=w; print(k,int((w>.5).sum()))
    nad('dorsal_1',sstep(.0,.050,y-costas(z))*sstep(-.405,-.36,z)*(1-sstep(.09,.13,z))*(ax<.05)); nad('dorsal_2',sstep(.0,.035,y-costas(z))*sstep(-.69,-.645,z)*(1-sstep(-.42,-.39,z))*(ax<.04)); nad('anal',sstep(.0,.040,ventre(z)-y)*sstep(-.66,-.62,z)*(1-sstep(-.40,-.36,z))*(ax<.04))
    for k,t,Lg,h in (('peitoral_E',(.265,-.154,.133),.235,.05),('peitoral_D',(-.265,-.154,.133),.235,.05),('pelvica_E',(.125,-.205,-.27),.165,.045),('pelvica_D',(-.125,-.205,-.27),.165,.045)):
        tip=int(np.argmin(np.linalg.norm(V-np.array(t),axis=1))); d=S.geod(tip); nad(k,1-sstep(Lg-h,Lg+h*.4,d))
    garg=lambda u:np.array([-.060*np.cos(np.pi*u),-.030,.575]); esc=1/4.4
    p2=[bolsa(V[inf],V[sup],jaw[inf],jaw[sup],garg,[(.60,.42,.38),(.50,.24,.25),(.07,.025,.03)],.020,.030,[('i',34,.0075,.010,.0052,.05),('i',30,.0060,.018,.0048,.07),('s',36,.0075,.010,.0052,.05),('s',32,.0060,.018,.0048,.07)],len(B),idx['mandibula'],idx['cabeca'])]
    for k,(pts,r0,r1,n,pai) in fios.items(): p2.append(tubo(pts,r0,r1,17,6,(.20,.20,.215),len(B),[(idx[nm],s) for nm,s in ob[k]],idx[pai]))
    R=dict(nome='dangion',V=V,F=F,N=N,B=B,idx=idx,W=W/W.sum(1,keepdims=True),m=m,inv=inv,sc=sc,Y0=Y0,meta=dict(comprimento=COMPD,ventre=float((Y0+.155)*sc),dorso=float((.20-Y0)*sc),boca_repouso=0)); return R,junta(p2)
if __name__=='__main__':
    ENT['tubarao.glb'],ENT['dangion.glb'],saida=sys.argv[1:4]; os.makedirs(saida,exist_ok=True)
    R,p2=tubarao_final(); grava(R,f'{saida}/tubarao.glb',prim2=p2)
    R,p2=dangion(); grava(R,f'{saida}/dangion.glb',tam=(2048,2048,1024),prim2=p2)
