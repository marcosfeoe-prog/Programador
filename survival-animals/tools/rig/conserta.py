"""Reconstrói a parte perdida das texturas do lobo. O GLB recebido tem dois trechos zerados (2,49 MB na cor e 0,38 MB no relevo): as linhas depois deles
não abrem. O que chegou inteiro fica como veio; o que falta vem, nesta ordem, do outro lado do corpo (espelho), da cor dos vizinhos na pele e do pelo do
próprio modelo. Com o arquivo íntegro, nada disto roda: a textura abre inteira e segue o caminho normal."""
import io,zlib,struct,numpy as np
from PIL import Image
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix,diags
from scipy.ndimage import gaussian_filter as gf, distance_transform_edt as edt
import os; COR_ORIGEM=os.environ.get('ORIGEM')
def linhas(b):
    """abre o PNG até onde der: devolve a imagem e quantas linhas são boas"""
    W,H,bits,cor=struct.unpack('>IIBB',b[16:26]); n={2:3,6:4}[cor]; i=8; d=b''
    while i+8<=len(b):
        l,t=struct.unpack('>I4s',b[i:i+8]); 
        if t==b'IDAT': d+=b[i+8:i+8+l]
        elif not t.isalpha(): break
        i+=12+l
    furo=d.find(bytes(4096)); d=d[:furo] if furo>=0 else d; z=zlib.decompressobj(); o=bytearray() # para antes do trecho zerado: dali em diante sai ruído
    try:
        for q in range(0,len(d),64): o+=z.decompress(d[q:q+64])
    except zlib.error: pass
    s=W*n+1; k=H if len(o)>=s*H else max(0,len(o)//s-6); I=np.zeros((H,W*n),np.uint8); ant=np.zeros(W*n,int); A=np.frombuffer(bytes(o[:k*s]),np.uint8).reshape(k,s)
    for y in range(k):
        f=A[y,0]; r=A[y,1:].tolist()
        if f==2: L=(A[y,1:]+ant)&255
        elif f==0: L=A[y,1:]
        else:
            L=[0]*len(r); u=ant.tolist()
            for x in range(len(r)):
                a=L[x-n] if x>=n else 0; c=u[x-n] if x>=n else 0; w=u[x]
                if f==1: v=a
                elif f==3: v=(a+w)//2
                else: p=a+w-c; pa,pb,pc=abs(p-a),abs(p-w),abs(p-c); v=a if pa<=pb and pa<=pc else w if pb<=pc else c
                L[x]=(r[x]+v)&255
        ant=np.asarray(L,int); I[y]=ant
    return I.reshape(H,W,n)[...,:3],k
def rasteriza(uv,F,T,S):
    """para cada ponto da textura: triângulo e coordenadas baricêntricas"""
    tri=np.full((S,S),-1,np.int32); B=np.zeros((S,S,3),np.float32); P=uv[F]*S-.5
    for i,(a,b,c) in enumerate(P):
        x0,y0=np.maximum(np.floor(np.minimum(np.minimum(a,b),c)).astype(int)-1,0); x1,y1=np.minimum(np.ceil(np.maximum(np.maximum(a,b),c)).astype(int)+2,S); d=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])
        if abs(d)<1e-9 or x1<=x0 or y1<=y0: continue
        X,Y=np.meshgrid(np.arange(x0,x1),np.arange(y0,y1)); v=((X-a[0])*(c[1]-a[1])-(c[0]-a[0])*(Y-a[1]))/d; w=((b[0]-a[0])*(Y-a[1])-(X-a[0])*(b[1]-a[1]))/d; u=1-v-w; k=(np.minimum(np.minimum(u,v),w)>-.02); yy,xx=Y[k],X[k]; tri[yy,xx]=i; B[yy,xx]=np.stack([u[k],v[k],w[k]],1)
    return tri,B
def conserta(m,V,N,F,inv):
    from time import time; t0=time(); rel=lambda s: print('  %s %.0fs'%(s,time()-t0),flush=True)
    C,k=linhas(m['base']); R,kr=linhas(m['normal']); S=C.shape[0]
    if k>=S and kr>=S: return
    print('textura danificada: cor boa até a linha',k,'relevo até',kr,'de',S); f=m['F']; tri,B=rasteriza(m['UV'],f,None,S); ok=tri>=0; T=F[tri[ok]]; b=B[ok][...,None]; p=(V[T]*b).sum(1); n=(N[T]*b).sum(1); n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9
    yy,xx=np.where(ok); boa=yy<k; cor=C[yy,xx].astype(np.float32); E=np.array([-1,1,1]); q=np.c_[p,n*.035].astype(np.float32); qe=np.c_[p*E,n*E*.035].astype(np.float32); G=np.where(boa)[0]; M=np.where(~boa)[0]
    rel('textura aberta'); # 1) cor larga: média pelos vizinhos na pele, dos dois lados do corpo
    bl=np.stack([gf(np.where(ok&(np.arange(S)[:,None]<k),C[...,c],0).astype(np.float32),5)/np.maximum(gf((ok&(np.arange(S)[:,None]<k)).astype(np.float32),5),1e-3) for c in range(3)],-1); lar=bl[yy,xx]
    rg=np.random.default_rng(7); g=rg.choice(G,len(G)//14,replace=False); t=cKDTree(np.r_[q[g],qe[g]]); d,i=t.query(np.c_[V,N*.035].astype(np.float32),k=28,workers=4); w=1/(d+.004)**2.6; ge=np.r_[g,g]; pv=(lar[ge[i]]*w[...,None]).sum(1)/w.sum(1,keepdims=True); 
    # a cor larga assenta sobre a malha: parte dos vértices que têm cor de verdade e se espalha sem degrau
    j=np.full(len(V),-1); jt=T[G][np.arange(len(G)),b[G][...,0].argmax(1)]; fr=b[G][...,0].max(1)>.8; j[jt[fr]]=G[fr]; fix=j>=0; pv[fix]=lar[j[fix]]; e=np.unique(np.sort(np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]],1),axis=0); L=coo_matrix((np.ones(2*len(e)),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(len(V),)*2).tocsr(); L=diags(1/np.maximum(np.asarray(L.sum(1)).ravel(),1))@L; p0=pv.copy()
    for _ in range(60): pv=np.where(fix[:,None],p0,.04*p0+.96*(L@pv))
    baixa=(pv[T[M]]*b[M]).sum(1)
    rel('cor larga') # 2) ponto igual do outro lado: copia a cor com o pelo e tudo
    g=G; d=np.full(len(M),9.); i=np.zeros(len(M),int); pe=p[M]*E; chave=lambda X,v:(lambda c:(c[:,0]<<40)+(c[:,1]<<20)+c[:,2])(np.floor((X+4)/v).astype(np.int64))
    for v in (.0015,.003,.006,.012): # do cubinho menor para o maior: pega o ponto espelhado mais perto
        r_=np.where(d>v)[0]; u,pr=np.unique(chave(p[g],v),return_index=True); c=chave(pe[r_],v); a=np.searchsorted(u,c).clip(0,len(u)-1); z=u[a]==c; r_=r_[z]; j=pr[a[z]]; dd=np.linalg.norm(p[g[j]]-pe[r_],axis=1); dd=np.where((n[g[j]]*(n[M[r_]]*E)).sum(1)>.3,dd,9); h=dd<d[r_]; d[r_[h]]=dd[h]; i[r_[h]]=j[h]
    s=np.clip((.014-d)/.009,0,1); s=(s*s*(3-2*s))[:,None]; espelho=cor[g[i]]*np.clip((baixa+4)/(lar[g[i]]+4),.45,2.2) # só o pelo vem do espelho; o tom é o da vizinhança
    rel('espelho') # 3) pelo: detalhe fino tirado das linhas boas do próprio modelo, na mesma vizinhança da pele
    det=np.where(ok[...,None],C.astype(np.float32)-bl,0); esc=np.maximum(bl.mean(-1),14); fino=(det.mean(-1)/esc)*(edt(ok&(np.arange(S)[:,None]<k))>5); fonte=fino[k-420:k-40]; h=len(fonte); z=(edt(fino[k-420:k-40]!=0)>0); cheio=fonte.copy()
    for _ in range(3): cheio=np.where(cheio!=0,cheio,np.roll(cheio,(97,331),(0,1)))
    D=np.concatenate([cheio,cheio[::-1]]*4)[:S-k+8]; u=D[yy[M]-k,xx[M]]; pelo=baixa*(1+1.0*np.clip(u,-.5,.6))[:,None]
    C=C.copy(); C[yy[M],xx[M]]=np.clip(espelho*s+pelo*(1-s),0,255); 
    # margem em volta das ilhas
    j=edt(~ok,return_distances=False,return_indices=True); C=np.where(ok[...,None],C,C[j[0],j[1]]); print('cor: %.0f%% da pele como veio, %.0f%% do espelho, %.0f%% dos vizinhos'%(100*boa.mean(),100*s.sum()/len(yy),100*(1-s).sum()/len(yy)))
    rel('pelo')
    if COR_ORIGEM: C[yy,xx]=C[yy,xx]*.6+np.where(boa[:,None],[0,90,0],0); C[yy[M],xx[M]]+=(s*[0,0,110]+(1-s)*[110,0,0]).astype(C.dtype)
    if kr<S:
        r=S-kr; q_=R[kr-r:kr][::-1].astype(np.float32); q_-=np.stack([gf(q_[...,c],7) for c in range(3)],-1); q_[...,1]*=-1; R=R.copy(); R[kr:]=np.clip(np.array([128,128,250])+q_*[.8,.8,.3],0,255) # só o relevo fino: sem inclinar a luz
    for nome,I in (('base',C),('normal',R)): o=io.BytesIO(); Image.fromarray(I.astype(np.uint8)).save(o,'PNG'); m[nome]=o.getvalue()
