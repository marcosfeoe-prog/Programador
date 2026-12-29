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
    V=V.copy()
    for c_,fe_ in cad:      # tira o serrilhado do vinco: a borda vira uma curva
        c_=np.array(c_)
        for _ in range(6):
            Z=V[c_].copy()
            if fe_: V[c_]=Z*.4+.3*(np.roll(Z,1,0)+np.roll(Z,-1,0))
            elif len(c_)>4: V[c_[1:-1]]=Z[1:-1]*.4+.3*(Z[:-2]+Z[2:])
    cen=V[F].mean(1)
    inner=np.where(deg>=2)[0]; dup=np.full(len(V),-1); dup[inner]=len(V)+np.arange(len(inner)); 
    # todas as faces da parte solta (e proximais que so tocam o vertice) usam a copia
    usaT=np.zeros(len(V),bool); FF=F.copy(); rep=D[:,None]&(dup[F]>=0); FF[rep]=dup[F][rep]
    V2=np.vstack([V,V[inner]]); A2=np.vstack([m.A,m.A[inner]]); ex=[np.r_[e,e[inner]] for e in extra]
    # quem fica do lado do tronco nao tem peso de pata e vice-versa
    lad=np.zeros(len(V2),np.int8); lad[np.unique(FF[D])]=1; tr=np.unique(FF[~D&~prx&perto]); lad[tr[lad[tr]==0]]=2; lad[inner]=5   # borda do tronco
    newF=[FF];newC=[m.C]; k=len(V2)
    ar3=np.linalg.norm(np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]),axis=1)/2; U=m.C[:,:,:2]; e1,e2=U[:,1]-U[:,0],U[:,2]-U[:,0]; aruv=np.abs(e1[:,0]*e2[:,1]-e1[:,1]*e2[:,0])/2; uc=U.mean(1)
    # cor da pele em volta do corte (media suave dos dois lados), para pintar a dobra
    pele_=U[:,:,1].max(1)<2; px=lambda q:(np.clip((q[...,1]*TX).astype(int),0,TX-1),np.clip((q[...,0]*TX).astype(int),0,TX-1)); TX=tex.shape[0]
    ok=np.where(perto&pele_)[0]; cor=np.zeros((len(F),3)); cor[ok]=tex[px(uc[ok])]
    def vizinhanca(v,mask,raio=.32):
        q=np.where(mask&pele_&(np.linalg.norm(cen-V[v],axis=1)<2.2*raio*r))[0]
        if len(q)<3: q=np.where(mask&pele_)[0]; q=q[np.argsort(np.linalg.norm(cen[q]-V[v],axis=1))[:6]]
        g_=np.exp(-(np.linalg.norm(cen[q]-V[v],axis=1)/(raio*r))**2)*ar3[q]+1e-12; return (cor[q]*g_[:,None]).sum(0)/g_.sum()
    def normal_em(v,mask):
        f_,i_=np.where((F==v)&(mask&pele_)[:,None]); return nrm(m.C[f_,i_,2:5].sum(0)) if len(f_) else np.zeros(3)
    addV=[];addA=[];addE=[[] for _ in ex];addL=[];addB=[]; lat=np.array([np.sign(J[1][0]),0,0.]); NB=12
    for c,fech in cad:
        if len(c)<3: continue
        c=np.array(c); P=V[c]; K=len(c); perna=np.array([dup[x] if dup[x]>=0 else x for x in c])
        Nt=np.array([normal_em(x,~D) for x in c]); Nl=np.array([normal_em(x,D) for x in c]); Ct=np.array([vizinhanca(x,~D) for x in c]); Cl=np.array([vizinhanca(x,D) for x in c])
        for _ in range(3):   # cor sem degraus ao longo da borda
            for q_ in (Ct,Cl): z=q_.copy(); q_[1:-1]=(z[:-2]+2*z[1:-1]+z[2:])/4
        if not fech:
            # dobra continua: sai da borda do tronco, vai ate a linha entre as duas pontas do corte e volta pela borda da pata
            sg=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]; La=sg[-1]; sg/=La; M_=P[0]+(P[-1]-P[0])*sg[:,None]; Am=m.A[c[0]]+(m.A[c[-1]]-m.A[c[0]])*sg[:,None]; R=np.linalg.norm(P-M_,axis=1).max(); abre=nrm((P-M_).mean(0)); bs=np.linspace(0,1,NB+1); g=np.zeros((NB+1,K),int); g[0]=c; g[-1]=perna; Q=np.zeros((NB+1,K,3)); base=k
            for l_,b_ in enumerate(bs):
                t=1-abs(2*b_-1); t=t*t*(3-2*t)*.5+t*.5; bu=np.sin(2*np.pi*b_)*(.05 if b_<.5 else .10)*R*np.sin(np.pi*np.clip(sg,0,1)); Q[l_]=P*(1-t)+M_*t+lat*bu[:,None]
                if 0<l_<NB:
                    for i in range(K):
                        if i in (0,K-1): g[l_,i]=c[i]; Q[l_,i]=P[i]; continue
                        g[l_,i]=k; k+=1; addV.append(Q[l_,i]); addA.append(m.A[c[i]]*(1-t)+Am[i]*t); addL.append(3 if b_<=.5 else 4); addB.append((g[0,i],g[-1,i],b_))
                        for q_,e in enumerate(ex): addE[q_].append(e[c].mean())
            nn=sum(np.cross(Q[l_,i+1]-Q[l_,i],Q[l_+1,i]-Q[l_,i]) for l_ in range(NB//2) for i in range(K-1)); inv=(nn@lat)<0
            def canto(l_,i):
                b_=bs[l_]; N_=nrm((Nt[i] if l_==0 else lat)*max(0,1-2*b_)+(Nl[i] if l_==NB else -lat)*max(0,2*b_-1)+abre*np.sin(np.pi*b_)*.9+(Nt[i]*(1-b_)+Nl[i]*b_)*.25); return np.r_[sg[i],10.*(len(m.memb)+1)+b_,N_]
            for l_ in range(NB):
                for i in range(K-1):
                    q4=[(l_,i),(l_,i+1),(l_+1,i),(l_+1,i+1)]
                    for t in ((0,1,2),(1,3,2)):
                        w=[q4[x] for x in ((t[0],t[2],t[1]) if inv else t)]; ids=[g[a_] for a_ in w]
                        if len(set(ids))<3: continue
                        newF.append(np.array([ids])); newC.append(np.array([[canto(*a_) for a_ in w]]))
            Wd=np.linalg.norm(np.diff(Q[:,1:-1],axis=0),axis=2).sum(0).mean() if K>2 else R
            m.memb.append(dict(tipo='dobra',sg=sg,Ct=Ct,Cl=Cl,La=La,Lm=np.linalg.norm(P[-1]-P[0]),Wd=Wd))
        else:
            ce=P.mean(0); R=np.linalg.norm(P-ce,axis=1).max(); arc=np.r_[0,np.cumsum(np.linalg.norm(np.diff(np.vstack([P,P[:1]]),axis=0),axis=1))]; te=2*np.pi*arc[:-1]/arc[-1]; AN=(1.,.80,.55,.28)
            for sd in (0,1):
                ids=perna if sd else c; alvo=-lat if sd else lat; nn=sum(np.cross(P[i]-ce,P[(i+1)%K]-ce) for i in range(K)); inv=(nn@alvo)<0; nn=nrm(nn)*(-1 if inv else 1); h=(.10 if sd else .05)*R; NN=Nl if sd else Nt
                Q=[P]+[ce+a*(P-ce)+nn*h*(1-a*a) for a in AN[1:]]; base=k; idx=[ids]
                for A_ in Q[1:]:
                    idx.append(np.arange(k,k+K))
                    for i,v_ in enumerate(A_): addV.append(v_); addA.append(m.A[c].mean(0)); addL.append(4 if sd else 3); addB.append((ids[i],ids[i],0.)); k+=1
                    for q_,e in enumerate(ex): addE[q_]+=[e[c].mean()]*K
                topo=k; k+=1; addV.append(ce+nn*h); addA.append(m.A[c].mean(0)); addL.append(4 if sd else 3); addB.append((ids[0],ids[K//2],.5)); [addE[q_].append(e[c].mean()) for q_,e in enumerate(ex)]
                def canto(j,i):
                    a_=AN[j] if j<len(AN) else 0.; N_=nrm(nn*(1.2-a_)+NN[i%K]*a_); return np.r_[.5+.5*a_*np.cos(te[i%K]),10.*(len(m.memb)+1)+.5+.5*a_*np.sin(te[i%K]),N_]
                for j in range(len(AN)):
                    for i in range(K):
                        i2=(i+1)%K
                        T_=[((j,i),(j,i2),(j+1,i)),((j,i2),(j+1,i2),(j+1,i))] if j<len(AN)-1 else [((j,i),(j,i2),(j+1,0))]
                        for t in T_:
                            w=(t[0],t[2],t[1]) if inv else t; newF.append(np.array([[idx[a_[0]][a_[1]] if a_[0]<len(AN) else topo for a_ in w]])); newC.append(np.array([[canto(*a_) for a_ in w]]))
                m.memb.append(dict(tipo='disco',te=te,C=Cl if sd else Ct,R=R))
    m.V=np.vstack([V2]+[np.array(addV)]) if addV else V2; m.A=np.vstack([A2,np.array(addA)]) if addA else A2; m.F=np.vstack(newF); m.C=np.vstack(newC); lad=np.r_[lad,np.array(addL,np.int8)]; n0=len(V2); m.dobra+=[(n0+i,int(a_),int(b_),float(t)) for i,(a_,b_,t) in enumerate(addB)]
    ex=[np.r_[e,np.array(x)] if x else e for e,x in zip(ex,addE)]
    print('  ',nome,'corte: arestas',len(cu),'cadeias',[(len(c),f) for c,f in cad][:6],'pele nova',len(addV),'faces soltas',int(D.sum())); return ex,lad
def exemplar(m,J,r,n_,tex):
    """trecho grande e continuo da pele do flanco: da o desenho das escamas da dobra"""
    from PIL import Image,ImageDraw; from scipy.ndimage import distance_transform_edt,minimum_filter,maximum_filter
    from scipy.sparse.csgraph import connected_components
    V,F=m.V,m.F; U=m.C[:,:,:2]; q=np.where(U[:,:,1].max(1)<2)[0]; F=F[q];U=U[q]; TX=1024; ku=np.round(U.reshape(-1,2)*8192).astype(np.int64); _,iu=np.unique(ku[:,0]*100003+ku[:,1],return_inverse=True); iu=iu.reshape(-1,3); g_=sp.coo_matrix((np.ones(len(iu)*2),(np.r_[iu[:,0],iu[:,1]],np.r_[iu[:,1],iu[:,2]])),shape=(iu.max()+1,)*2); _,li=connected_components(g_,False); ilha=li[iu[:,0]]+1
    im=Image.new('I',(TX,TX),0); dr=ImageDraw.Draw(im)
    for f in range(len(F)): dr.polygon([tuple(p_) for p_ in U[f]*TX],fill=int(ilha[f]))
    im=np.asarray(im); marg=distance_transform_edt((minimum_filter(im,3)==maximum_filter(im,3))&(im>0)); cen=V[F].mean(1); N=nrm(np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]])); e1,e2=U[:,1]-U[:,0],U[:,2]-U[:,0]; aruv=np.abs(e1[:,0]*e2[:,1]-e1[:,1]*e2[:,0]); ar3=np.linalg.norm(np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]),axis=1); uc=U.mean(1)
    J=np.array(J); s_=np.sign(J[1][0]); d=np.linalg.norm(cen-(J[0]+[s_*.2,0,.5]),axis=1); q=np.where((N[:,0]*s_>.35)&(d<7*r))[0]; mg=marg[np.clip((uc[q][:,1]*TX).astype(int),0,TX-1),np.clip((uc[q][:,0]*TX).astype(int),0,TX-1)]; sc=np.sqrt(aruv[q]/np.maximum(ar3[q],1e-9)); nota=np.minimum(mg/TX/np.median(sc),1.1*r)/r-.05*d[q]/r; b=q[np.argmax(nota)]
    mg=marg[int(uc[b][1]*TX),int(uc[b][0]*TX)]/TX; print('   exemplar',n_,'uv',uc[b].round(3),'margem px',round(mg*2048)); return uc[b],mg,float(np.median(sc))
