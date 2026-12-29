"""Leão sem juba: acha os pelos da juba pela cor e pelo relevo, refaz o pescoço por baixo deles e devolve o deslocamento de cada ponto.
O jogo mistura as duas formas (leoas e filhotes sem juba; machos jovens com a juba crescendo)."""
import io; import numpy as np; import scipy.sparse as sp, scipy.sparse.linalg as sla; from scipy.sparse.csgraph import connected_components; from PIL import Image,ImageFilter
def suave(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def sem_juba(m,V,F,inv,nrm):
    n=len(V); x,y,z=V.T; T=np.asarray(Image.open(io.BytesIO(m['base'])).convert('RGB').filter(ImageFilter.GaussianBlur(5))).astype(float)/255; h,w=T.shape[:2]; uv=m['UV']%1; C=np.zeros((n,3)); C[inv]=T[np.clip((uv[:,1]*h).astype(int),0,h-1),np.clip((uv[:,0]*w).astype(int),0,w-1)]
    e=np.unique(np.sort(np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]),1),axis=0); A=sp.coo_matrix((np.ones(2*len(e)),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(n,n)).tocsr(); M=sp.diags(1/np.asarray(A.sum(1)).ravel())@A
    mx,mn=C.max(1),C.min(1); sat=(mx-mn)/(mx+1e-6); N=nrm(V,F); rug=1-np.linalg.norm(M@N,axis=1); rug=M@(M@rug)
    # 1. máscara: pelo mais saturado que o corpo ou superfície em pontas, fora do rosto
    face=(z>1.85+.10*np.clip((y-1.38)/.12,0,1)-.02*np.clip((1.0-y)/.1,0,1))&(y<1.60); k=(((sat>.435)|(rug>.10))&(z>.50)&(y>.62)&~face).astype(float); k[(z>1.05)&(z<1.86)&(y>.74)&~face&(sat>.40)]=1; tufo=(z>.62)&(z<1.10)&(y<.62)&(y>.30)&((sat>.42)|(rug>.10))
    for _ in range(10): k=np.where(face,0,.5*k+.5*(M@k))
    k=(k>.42).astype(float)
    for _ in range(6): k=.5*k+.5*(M@k)
    k=(k>.5)&~face
    def partes(s): i=np.where(s)[0]; _,l=connected_components(A[i][:,i],False); return i,l,np.bincount(l)
    i,l,c=partes(k); juba=np.zeros(n,bool); juba[i[c[l]>60]]=1; i,l,c=partes(~juba); juba[i[c[l]<400]]=1; juba&=~((z<1.0)&(y<1.15)); mm=juba|tufo
    orel=np.zeros(n,bool)
    for s in (1,-1): orel|=(np.hypot((x*s-.29)/.12,(y-1.575)/.105)**2+((z-1.70)/.105)**2<1)
    orel&=juba; fixo=~mm|orel; T_=V.copy(); sg=np.sign(x); T_[orel]+=np.c_[-sg[orel]*.13,np.full(orel.sum(),-.10),np.full(orel.sum(),.06)]
    # 2. pele por baixo: superfície mais lisa possível entre o rosto, os ombros, o peito e a cernelha
    L=sp.identity(n)-M; B=(L.T@L).tocsr(); fr=np.where(~fixo)[0]; i=np.where(fixo)[0]; X=T_.copy(); X[fr]=sla.splu((B[fr][:,fr]+1e-9*sp.identity(len(fr))).tocsc()).solve(-(B[fr][:,i]@T_[i]))
    # 3. perfil de leoa: linha do pescoço e largura
    I=np.interp; zs=np.arange(.45,2.0,.03); al=X[:,1]>.55; sm=lambda a:np.convolve(np.r_[a[:2],a,a[-2:]],[.1,.2,.4,.2,.1],'valid'); hh=sm(np.array([X[al&(np.abs(X[:,2]-q)<.035),1].max() for q in zs])); ww=sm(np.array([np.abs(X[al&(X[:,1]>1.0)&~orel&(np.abs(X[:,2]-q)<.035),0]).max() for q in zs]))
    H=lambda q:np.minimum(I(q,zs,hh),I(q,[.45,.7,.95,1.2,1.45,1.65,1.80,1.92,2.0],[1.52,1.53,1.555,1.51,1.485,1.52,1.575,1.60,1.62])); W=lambda q:np.minimum(I(q,zs,ww),I(q,[.9,1.05,1.2,1.4,1.55,1.7,1.80,1.88,1.95,2.0],[.45,.42,.33,.235,.205,.215,.225,.235,.235,.3]))
    s=(mm&~orel)|((z>1.70)&(z<1.97)&(y>.88)&(np.abs(x)>.17)&~orel); a,b,c=X[s].T; yc=I(c,[.5,1.0,1.4,1.8,2.0],[1.1,1.05,1.12,1.2,1.2]); k=(H(c)-yc)/np.maximum(I(c,zs,hh)-yc,.05); b=np.where(b>yc,yc+(b-yc)*np.minimum(k,1),b); q=np.maximum(I(c,zs,ww),.05); a=a*(1-suave(.12,.24,np.abs(a)/q*.3)*(1-np.minimum(W(c)/q,1))); X[s]=np.c_[a,b,c]
    s2=(z>1.80)&(z<1.96)&(np.abs(X[:,0])>.225)&~orel; X[s2,0]=np.sign(X[s2,0])*(.225+(np.abs(X[s2,0])-.225)*.2); liso=((mm|s2)|((z>.60)&(z<1.25)&(y>1.12))|((z>1.86)&(z<2.04)&(y>1.47))|((z>.60)&(z<.95)&(y>.40)&(y<.80)&(np.abs(x)>.24)))&~orel
    for _ in range(22): X[liso]=.4*X[liso]+.6*(M@X)[liso]
    for s in (1,-1): # as orelhas pousam no crânio
        k=orel&(sg==s); viz=(A@k.astype(float)>0)&~k; X[k]=V[k]+X[viz&liso].mean(0)-V[viz&liso].mean(0)+[0,.035,0]; c=X[k].mean(0); X[k]=c+(X[k]-c)*[1.15,1.05,1.05]
    anel=(M@orel.astype(float)>.02)&~orel&liso
    for _ in range(6): X[anel]=.5*X[anel]+.5*(M@X)[anel]
    k=(mm|(liso&(np.linalg.norm(X-V,axis=1)>.05))).astype(float); k[orel]=.35
    for _ in range(3): k=.5*k+.5*(M@k)
    return X-V,nrm(X,F),np.clip(k,0,1)
