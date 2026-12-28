"""Separa joelho, canela e pe da barriga quando a escultura original os trouxe soldados.
   O corte segue o vinco concavo entre pata e tronco (corte minimo em grafo) e os dois lados sao fechados com pele."""
import numpy as np, scipy.sparse as sp
from scipy.sparse.csgraph import maximum_flow,breadth_first_order
nrm=lambda v:v/(np.linalg.norm(v,axis=-1,keepdims=True)+1e-15)
def segt(P,a,b):
    d=b-a; t=np.clip(((P-a)@d)/(d@d),0,1); return np.linalg.norm(P-(a+t[:,None]*d),axis=1),t
def vizinhos(F,nv):
    e=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]); f=np.tile(np.arange(len(F)),3); lo,hi=e.min(1),e.max(1); key=lo.astype(np.int64)*nv+hi; o=np.argsort(key,kind='stable'); k=key[o]; same=np.where(k[1:]==k[:-1])[0]
    return f[o[same]],f[o[same+1]],lo[o[same]],hi[o[same]]
def solta(m,J,r,own,extra,prox=.5,nome='',tex=None):
    """m: malha (V,F,C,A); own: peso da pata por vertice; extra: lista de vetores por vertice a estender"""
    V,F=m.V,m.F; J=np.array(J); cen=V[F].mean(1); lw=own[F].mean(1); n=nrm(np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]))
    d0,t0=segt(cen,J[0],J[1]); dl=np.min([segt(cen,J[1],J[2])[0],segt(cen,J[2],J[3])[0],segt(cen,J[3],J[4])[0]],axis=0)
    prx=(d0<=dl)&(t0<prox)&(lw>.12); dist=np.minimum(dl,np.where(t0>=prox,d0,9))
    src=~prx&(lw>.72)&(dist<1.5*r); snk=~prx&((lw<.22)|(dist>2.4*r)); perto=~prx&(dist<4.2*r)
    a,b,u,v=vizinhos(F,len(V)); q=perto[a]&perto[b]; a,b,u,v=a[q],b[q],u[q],v[q]
    L=np.linalg.norm(V[u]-V[v],axis=1); ang=np.degrees(np.arccos(np.clip((n[a]*n[b]).sum(1),-1,1))); conc=((cen[b]-cen[a])*n[a]).sum(1)>0
    w=L*np.where(conc,np.exp(-ang/16.),1.+ang/60.)+1e-4; cap=np.maximum(1,(w*20000).astype(np.int64)).astype(np.int32)
    N=len(F)+2; s,t=len(F),len(F)+1; S=np.where(src)[0]; T=np.where(snk&perto)[0]; big=2**30-1
    if len(S)==0 or len(T)==0: return extra,0
    G=sp.csr_matrix((np.r_[cap,cap,np.full(len(S),big),np.full(len(T),big)].astype(np.int32),(np.r_[a,b,np.full(len(S),s),T],np.r_[b,a,S,np.full(len(T),t)])),shape=(N,N)); fl=maximum_flow(G,s,t); R=G-fl.flow; R.data=np.maximum(R.data,0); R.eliminate_zeros()
    lado=np.zeros(N,bool); lado[breadth_first_order(R,s,return_predecessors=False)]=1; D=lado[:-2]&~prx
    cut=(D[a]!=D[b]); cu,cv=u[cut],v[cut]
    if len(cu)==0: print('  ',nome,'ja solta'); return extra,0
    # componentes do corte e cadeias ordenadas
    deg=np.bincount(np.r_[cu,cv],minlength=len(V)); viz={}
    for x,y in zip(cu,cv): viz.setdefault(x,[]).append(y); viz.setdefault(y,[]).append(x)
    vis=set(); cad=[]
    for ini in sorted(viz,key=lambda x:(deg[x]!=1)):
        if ini in vis: continue
        c=[ini]; vis.add(ini); x=ini
        while True:
            nx=[y for y in viz[x] if y not in vis]
            if not nx: break
            x=nx[0]; vis.add(x); c.append(x)
        cad.append((c,c[0] in viz[c[-1]] and len(c)>2))
    inner=np.where(deg>=2)[0]; dup=np.full(len(V),-1); dup[inner]=len(V)+np.arange(len(inner)); 
    # todas as faces da parte solta (e proximais que so tocam o vertice) usam a copia
    usaT=np.zeros(len(V),bool); FF=F.copy(); rep=D[:,None]&(dup[F]>=0); FF[rep]=dup[F][rep]
    V2=np.vstack([V,V[inner]]); A2=np.vstack([m.A,m.A[inner]]); ex=[np.r_[e,e[inner]] for e in extra]
    # quem fica do lado do tronco nao tem peso de pata e vice-versa
    lad=np.zeros(len(V2),np.int8); lad[np.unique(FF[D])]=1; tr=np.unique(FF[~D&~prx&perto]); lad[tr[lad[tr]==0]]=2; lad[inner]=5   # borda do tronco
    newF=[FF];newC=[m.C]; k=len(V2)
    ar3=np.linalg.norm(np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]),axis=1)/2; U=m.C[:,:,:2]; e1,e2=U[:,1]-U[:,0],U[:,2]-U[:,0]; aruv=np.abs(e1[:,0]*e2[:,1]-e1[:,1]*e2[:,0])/2; uc=U.mean(1)
    # mapa de ilhas do atlas: margem livre (em texels) em torno de cada ponto
    from PIL import Image,ImageDraw; from scipy.ndimage import distance_transform_edt,minimum_filter,maximum_filter
    from scipy.sparse.csgraph import connected_components
    TX=1024; ku=np.round(U.reshape(-1,2)*8192).astype(np.int64); _,iu=np.unique(ku[:,0]*100003+ku[:,1],return_inverse=True); iu=iu.reshape(-1,3); g_=sp.coo_matrix((np.ones(len(iu)*2),(np.r_[iu[:,0],iu[:,1]],np.r_[iu[:,1],iu[:,2]])),shape=(iu.max()+1,)*2); _,li=connected_components(g_,False); ilha=li[iu[:,0]]+1
    im=Image.new('I',(TX,TX),0); dr=ImageDraw.Draw(im)
    for f in range(len(F)): dr.polygon([tuple(p_) for p_ in (U[f]%1.0)*TX],fill=int(ilha[f]))
    im=np.asarray(im); marg=distance_transform_edt((minimum_filter(im,3)==maximum_filter(im,3))&(im>0)); px=lambda q:(np.clip((q[...,1]%1*TX).astype(int),0,TX-1),np.clip((q[...,0]%1*TX).astype(int),0,TX-1))
    cor=tex[px(uc)] if tex is not None else np.zeros((len(F),3))
    def retalho(mask,ce,fora,R,sd):
        """area continua do atlas, do mesmo lado do corte e com a cor da pele vizinha, para vestir a tampa"""
        q=np.where(mask&(np.linalg.norm(cen-ce,axis=1)<5.*r))[0]; ref=np.median(cor[np.where(mask&(np.linalg.norm(cen-ce,axis=1)<2.*r))[0]],axis=0) if sd==0 else np.median(cor[np.where(mask&(np.linalg.norm(cen-J[1],axis=1)<2.2*r)&((n*fora).sum(1)>.2))[0]],axis=0); best=None
        for f in q[::max(1,len(q)//700)]:
            loc=np.linalg.norm(cen-cen[f],axis=1)<.5*r; sc=np.sqrt(aruv[loc].sum()/max(ar3[loc].sum(),1e-9)); m_=marg[px(uc[f])]/TX; k_=min(1.,m_/(sc*R)); nota=k_-np.abs(cor[f]-ref).mean()/70.-.02*np.linalg.norm(cen[f]-ce)/r
            if best is None or nota>best[0]: best=(nota,uc[f],sc*k_*.97,k_)
        print('     retalho escala %.2f'%best[3]); return best[1],best[2]
    addV=[];addA=[];addE=[[] for _ in ex];addL=[]; AN=(1.,.82,.60,.36,.14)
    for c,fech in cad:
        if len(c)<4: continue
        c=np.array(c); P=V[c]; ce=P.mean(0); K=len(c); R=np.linalg.norm(P-ce,axis=1).max(); lat=np.array([np.sign(J[1][0]),0,0.])
        for sd in (0,1):   # 0: tampa do tronco, 1: tampa da pata
            mask=D if sd else ~D; ids=np.array([dup[x] if (sd and dup[x]>=0) else x for x in c]); alvo=-lat if sd else lat
            nn=sum(np.cross(P[i]-ce,P[(i+1)%K]-ce) for i in range(K)); inv=(nn@alvo)<0; nn=nrm(nn)*(-1 if inv else 1); h=(.12 if sd else .05)*R
            tu=nrm(np.cross(nn,[0,1.,0])); tv=np.cross(nn,tu); arc=np.r_[0,np.cumsum(np.linalg.norm(np.diff(np.vstack([P,P[:1]]),axis=0),axis=1))]; te=2*np.pi*arc[:-1]/arc[-1]*(-1 if inv else 1)   # angulo por comprimento de borda: a textura nao achata onde a superficie e ingreme
            RL=max(np.linalg.norm(P-ce,axis=1).max(),arc[-1]/(2*np.pi)); rl=.5*np.linalg.norm(P-ce,axis=1)+.5*arc[-1]/(2*np.pi); uv0,sc=retalho(mask&perto&~prx,ce,lat,RL,sd)
            Q=[P]+[ce+a*(P-ce)+nn*h*(1-a*a) for a in AN[1:]]+[(ce+nn*h)[None]]; base=k; 
            for A_ in Q[1:]:
                for v_ in A_: addV.append(v_); addA.append(m.A[c].mean(0)); addL.append(4 if sd else 3); k+=1
                for q_,e in enumerate(ex): addE[q_]+=[e[c].mean()]*len(A_)
            idx=[ids]+[np.arange(base+K*j,base+K*(j+1)) for j in range(len(AN)-1)]; topo=base+K*(len(AN)-1); tri=[]
            for j in range(len(AN)-1):
                for i in range(K):
                    i2=(i+1)%K; a_,b_,c_,d_=idx[j][i],idx[j][i2],idx[j+1][i],idx[j+1][i2]; tri+=[(a_,b_,c_,(j,i),(j,i2),(j+1,i)),(b_,d_,c_,(j,i2),(j+1,i2),(j+1,i))]
            for i in range(K): i2=(i+1)%K; tri.append((idx[-1][i],idx[-1][i2],topo,(len(AN)-1,i),(len(AN)-1,i2),(len(AN),0)))
            pos=lambda t:Q[t[0]][t[1]]; Nn={}
            for t in tri:
                g_=np.cross(pos(t[4])-pos(t[3]),pos(t[5])-pos(t[3]))*(-1 if inv else 1)
                for q_ in t[3:]: Nn[q_]=Nn.get(q_,0)+g_
            def canto(q_):
                p_=pos(q_)-ce; N_=nrm(Nn[q_]); 
                if q_[0]==0:
                    f_,i_=np.where((F==c[q_[1]])&mask[:,None]); N_=nrm(N_*.5+(m.C[f_,i_,2:5].mean(0) if len(f_) else 0))
                r_=(AN[q_[0]]*rl[q_[1]] if q_[0]<len(AN) else 0.); t_=te[q_[1]] if q_[0]<len(AN) else 0.; return np.r_[uv0+sc*r_*np.array([np.cos(t_),np.sin(t_)]),N_]
            for t in tri:
                o_=(0,2,1) if inv else (0,1,2); newF.append(np.array([[t[q_] for q_ in o_]])); newC.append(np.array([[canto(t[3+q_]) for q_ in o_]]))
    m.V=np.vstack([V2]+[np.array(addV)]) if addV else V2; m.A=np.vstack([A2,np.array(addA)]) if addA else A2; m.F=np.vstack(newF); m.C=np.vstack(newC); lad=np.r_[lad,np.array(addL,np.int8)]
    ex=[np.r_[e,np.array(x)] if x else e for e,x in zip(ex,addE)]
    print('  ',nome,'corte: arestas',len(cu),'cadeias',[(len(c),f) for c,f in cad][:6],'tampas',len(addV),'faces soltas',int(D.sum())); return ex,lad
