import numpy as np, scipy.sparse as sp, scipy.sparse.linalg as sla
def weld(P,tol=5):
    u,first,inv=np.unique(np.round(P,tol),axis=0,return_index=True,return_inverse=True); return P[first],inv.ravel()
class Surf:
    """Superficie triangulada: laplaciano cotangente, geodesica (metodo do calor), harmonicas."""
    def __init__(s,V,F):
        s.V,s.F=V,F; n=len(V); s.n=n
        a,b,c=V[F[:,0]],V[F[:,1]],V[F[:,2]]
        fn=np.cross(b-a,c-a); dA=np.linalg.norm(fn,axis=1)+1e-14; s.fN=fn/dA[:,None]; s.fA=dA/2
        def cot(p,q,r): u,v=q-p,r-p; return (u*v).sum(1)/dA
        ca,cb,cc=cot(a,b,c),cot(b,c,a),cot(c,a,b)
        I=np.r_[F[:,1],F[:,2],F[:,0]];J=np.r_[F[:,2],F[:,0],F[:,1]];W=np.r_[ca,cb,cc]*.5; W=np.clip(W,1e-3,50)
        L=sp.coo_matrix((np.r_[W,W],(np.r_[I,J],np.r_[J,I])),shape=(n,n)).tocsr(); s.W=L
        s.L=sp.diags(np.asarray(L.sum(1)).ravel())-L
        s.M=np.bincount(F.ravel(),np.repeat(s.fA/3,3),n); s.cots=(ca,cb,cc)
        e=np.linalg.norm(np.r_[a-b,b-c,c-a],axis=1); s.h=e.mean(); s.a,s.b,s.c=a,b,c
        s.lu=sla.splu((sp.diags(s.M)+max(s.h**2*2,.24**2)*s.L).tocsc()); s.lp=sla.splu((s.L+1e-9*sp.diags(s.M+1e-12)).tocsc())
    def geod(s,src):
        d=np.zeros(s.n); d[src]=1; u=s.lu.solve(d); F=s.F
        g=(np.cross(s.fN,s.c-s.b)*u[F[:,0],None]+np.cross(s.fN,s.a-s.c)*u[F[:,1],None]+np.cross(s.fN,s.b-s.a)*u[F[:,2],None])
        X=-g/(np.linalg.norm(g,axis=1,keepdims=True)+1e-30)
        ca,cb,cc=s.cots; dot=lambda p,q:(p*q).sum(1); a,b,c=s.a,s.b,s.c
        div=np.zeros(s.n)
        np.add.at(div,F[:,0],.5*(cc*dot(b-a,X)+cb*dot(c-a,X)))
        np.add.at(div,F[:,1],.5*(ca*dot(c-b,X)+cc*dot(a-b,X)))
        np.add.at(div,F[:,2],.5*(cb*dot(a-c,X)+ca*dot(b-c,X)))
        phi=s.lp.solve(-(div-div.mean()*0)); phi=phi-phi[src].min() if np.ndim(src) else phi-phi[src]
        return np.maximum(phi,0)
    def harmonic(s,fixed,vals,reg=None,power=1):
        """resolve L^power x=0 com x[fixed]=vals"""
        L=s.L.tocsr()
        if power==2: L=(L@sp.diags(1/np.maximum(s.M,1e-9))@L).tocsr()
        m=np.zeros(s.n,bool); m[fixed]=1; fr=np.where(~m)[0]; x=np.zeros((s.n,)+np.shape(vals)[1:]); x[fixed]=vals
        x[fr]=sla.splu(L[fr][:,fr].tocsc()).solve(-(L[fr][:,fixed]@x[fixed])); return x
    def loops(s,f,iso):
        """linhas de nivel f=iso -> lista de (pontos ordenados?, comprimento, centro, triangulos)"""
        F=s.F; d=f[F]-iso; pos=d>0; k=pos.sum(1); t=np.where((k==1)|(k==2))[0]
        if len(t)==0: return []
        segs=[];key=[]
        for ti in t:
            p=[];ks=[]
            for i in range(3):
                a,b=F[ti][i],F[ti][(i+1)%3]; fa,fb=f[a]-iso,f[b]-iso
                if (fa>0)!=(fb>0): u=fa/(fa-fb); p.append(s.V[a]*(1-u)+s.V[b]*u); ks.append((min(a,b),max(a,b)))
            segs.append(p); key.append(ks)
        par={}
        def find(x):
            while par.setdefault(x,x)!=x: par[x]=par[par[x]]; x=par[x]
            return x
        for a,b in key: par[find(a)]=find(b)
        g={}
        for (a,b),p,ti in zip(key,segs,t): g.setdefault(find(a),[]).append((p,ti))
        o=[]
        for L in g.values():
            A=np.array([x[0] for x in L]); l=np.linalg.norm(A[:,0]-A[:,1],axis=1); mid=A.mean(1)
            o.append(dict(len=l.sum(),c=(mid*l[:,None]).sum(0)/(l.sum()+1e-12),tris=np.array([x[1] for x in L]),pts=A))
        return o
