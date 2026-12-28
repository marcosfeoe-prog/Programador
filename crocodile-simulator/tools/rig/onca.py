"""Onça-pintada: esqueleto próprio a partir do GLB esculpido em plena passada.
1. solda a malha e marca as articulações na pose original   2. rótulo por osso + difusão na superfície = pesos suaves
3. leva a malha para uma pose neutra (patas a prumo, cauda solta)   4. grava ossos, pesos e texturas
uso: python3 onca.py <Jungle_Stalker.glb> <saida.glb>"""
import sys,io; import numpy as np; from glb import mesh; from glbw import write; from PIL import Image
from scipy.sparse import coo_matrix,diags; from scipy.sparse.csgraph import dijkstra; from scipy.spatial import cKDTree
ESC=.48                                    # unidade do GLB -> metros (cernelha a 84 cm)
A=np.array; L_=('E','D')
# articulações na pose esculpida (+Z frente, +Y cima, +X esquerda do animal)
P0={'quadril':(0,1.44,-.74),'lombar':(0,1.50,-.30),'torax':(0,1.46,.18),'peito':(0,1.42,.70),'pescoco_1':(0,1.44,1.10),'pescoco_2':(0,1.50,1.38),'cabeca':(0,1.56,1.64),
 'mandibula':(0,1.377,1.705),'caixa_toracica':(0,1.20,.30),'orelha_E':(.20,1.62,1.66),'orelha_D':(-.20,1.62,1.66),
 'escapula_E':(.17,1.68,.70),'braco_E':(.235,1.27,1.00),'antebraco_E':(.20,.90,.70),'mao_E':(.115,.34,.665),'dedos_mao_E':(.125,.125,.76),
 'escapula_D':(-.17,1.68,.74),'braco_D':(-.235,1.26,1.10),'antebraco_D':(-.17,.84,1.33),'mao_D':(-.105,.42,1.72),'dedos_mao_D':(-.10,.22,1.90),
 'coxa_E':(.17,1.36,-.80),'perna_E':(.22,.83,-.70),'pe_E':(.175,.53,-1.21),'dedos_pe_E':(.19,.18,-1.42),
 'coxa_D':(-.17,1.36,-.78),'perna_D':(-.19,.86,-.44),'pe_D':(-.125,.37,-.60),'dedos_pe_D':(-.135,.11,-.32)}
FIM0={'cabeca':(0,1.33,2.20),'mandibula':(0,1.06,1.95),'orelha_E':(.27,1.86,1.62),'orelha_D':(-.27,1.86,1.62),'dedos_mao_E':(.13,.07,.94),'dedos_mao_D':(-.10,.17,2.10),'dedos_pe_E':(.20,.05,-1.52),'dedos_pe_D':(-.14,.07,-.12)}
CAU0=[(0,1.36,-1.08),(0,1.195,-1.275),(0,1.03,-1.505),(-.005,.95,-1.78),(-.009,.995,-2.026),(-.045,1.178,-2.155),(-.057,1.372,-2.14),(-.10,1.485,-2.005),(-.15,1.42,-1.79)]
for i in range(8): P0[f'cauda_{i+1:02d}']=CAU0[i]
FIM0['cauda_08']=CAU0[8]
PAI={'quadril':None,'lombar':'quadril','torax':'lombar','peito':'torax','pescoco_1':'peito','pescoco_2':'pescoco_1','cabeca':'pescoco_2','mandibula':'cabeca','caixa_toracica':'torax','orelha_E':'cabeca','orelha_D':'cabeca'}
for s in L_: PAI|={'escapula_'+s:'peito','braco_'+s:'escapula_'+s,'antebraco_'+s:'braco_'+s,'mao_'+s:'antebraco_'+s,'dedos_mao_'+s:'mao_'+s,'coxa_'+s:'quadril','perna_'+s:'coxa_'+s,'pe_'+s:'perna_'+s,'dedos_pe_'+s:'pe_'+s}
for i in range(8): PAI[f'cauda_{i+1:02d}']='quadril' if i==0 else f'cauda_{i:02d}'
# pose neutra: mesma coluna, patas a prumo e iguais dos dois lados, cauda solta
N0={k:v for k,v in P0.items() if not k.endswith(L_) or k.startswith('orelha')}; FIMN={k:v for k,v in FIM0.items()}
for s,x in (('E',1),('D',-1)):
    N0|={'escapula_'+s:(.17*x,1.68,.72),'braco_'+s:(.235*x,1.27,1.02),'antebraco_'+s:(.205*x,.905,.715),'mao_'+s:(.165*x,.335,.700),'dedos_mao_'+s:(.155*x,.118,.80),
      'coxa_'+s:(.17*x,1.36,-.79),'perna_'+s:(.205*x,.86,-.52),'pe_'+s:(.170*x,.46,-.91),'dedos_pe_'+s:(.165*x,.115,-.73)}
    FIMN|={'dedos_mao_'+s:(.155*x,.062,.99),'dedos_pe_'+s:(.165*x,.060,-.545)}
q=A(CAU0[0],float)
for i,a in enumerate((-42,-52,-50,-36,-18,0,14,24)):
    l=np.linalg.norm(A(CAU0[i+1])-A(CAU0[i])); N0[f'cauda_{i+1:02d}']=tuple(q); q=q+l*A([0,np.sin(np.radians(a)),-np.cos(np.radians(a))])
FIMN['cauda_08']=tuple(q)
DOBRA={'antebraco':'cot','mao':'pul','perna':'joe','pe':'jar'}      # ossos que ganham um meio-osso na junta
nomes=[k for k in PAI]; ix={k:i for i,k in enumerate(nomes)}; filhos={k:[c for c in nomes if PAI[c]==k] for k in nomes}
PROX={'quadril':None,'lombar':'torax','torax':'peito','peito':'pescoco_1','pescoco_1':'pescoco_2','pescoco_2':'cabeca'}
def fim(k,J,F):
    if k in F: return A(F[k],float)
    if k=='quadril': return A(J['lombar'],float)
    if k=='caixa_toracica': return A(J[k],float)+A([0,-.05,.25])
    c=PROX.get(k) or next((c for c in filhos[k] if not c.startswith('caixa')),None); return A(J[c],float)
def suave(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def rot(u,v):
    u=u/np.linalg.norm(u); v=v/np.linalg.norm(v); c=np.cross(u,v); s=np.linalg.norm(c); d=u@v
    if s<1e-9: return np.eye(3)
    k=c/s; K=A([[0,-k[2],k[1]],[k[2],0,-k[0]],[-k[1],k[0],0]]); return np.eye(3)+s*K+(1-d)*K@K
def meia(R): # metade da rotação
    a=np.arccos(np.clip((np.trace(R)-1)/2,-1,1)); 
    if a<1e-6: return np.eye(3)
    k=A([R[2,1]-R[1,2],R[0,2]-R[2,0],R[1,0]-R[0,1]])/(2*np.sin(a)); h=a/2; K=A([[0,-k[2],k[1]],[k[2],0,-k[0]],[-k[1],k[0],0]]); return np.eye(3)+np.sin(h)*K+(1-np.cos(h))*K@K
def seg(P,a,b): ab=b-a; t=np.clip(((P-a)@ab)/(ab@ab+1e-12),0,1); return np.linalg.norm(P-a-t[:,None]*ab,axis=1)
def nrm(P,F):
    n=np.zeros_like(P); fn=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]); [np.add.at(n,F[:,i],fn) for i in range(3)]; return n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-12)

def pesos(V,F):
    n=len(V); e=np.unique(np.sort(np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]),1),axis=0); ln=np.linalg.norm(V[e[:,0]]-V[e[:,1]],axis=1)
    G=coo_matrix((np.r_[ln,ln],(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(n,n)).tocsr(); Nv=nrm(V,F)
    # bigodes: tubos finos presos ao lábio de cima — acompanham sempre a cabeça
    T=cKDTree(V); fino=np.zeros(n,bool)
    for i,v in enumerate(T.query_ball_point(V,.017)): fino[i]=any(Nv[i]@Nv[j]<-.55 for j in v)
    cab=(V[:,2]>1.72)&(V[:,1]<1.42)&(V[:,1]>.8)&(np.abs(V[:,0])>.075); big=fino&cab
    for _ in range(2): big|=(np.asarray(coo_matrix((np.ones(2*len(e)),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(n,n)).tocsr()@big.astype(float))>1.5)&cab&(np.abs(V[:,0])>.10)
    x,y,z=V.T; J={k:A(v,float) for k,v in P0.items()}; W=np.zeros((n,len(nomes))); rot_=np.full(n,-1)
    # patas: alcance pela superfície a partir das almofadas; a escolha do osso é pela distância ao segmento
    raio={'escapula':.24,'braco':.19,'antebraco':.13,'mao':.105,'dedos_mao':.105,'coxa':.24,'perna':.15,'pe':.085,'dedos_pe':.10}
    tronco=['quadril','lombar','torax','peito','pescoco_1','pescoco_2','cabeca']+[f'cauda_{i+1:02d}' for i in range(8)]; rt={'quadril':.34,'lombar':.34,'torax':.34,'peito':.33,'pescoco_1':.27,'pescoco_2':.25,'cabeca':.24}
    D=np.full((n,len(nomes)),9.)
    for k in tronco: D[:,ix[k]]=seg(V,J[k],fim(k,P0,FIM0))/(rt.get(k,.10))
    cz=z<-1.02; D[np.ix_(~cz,[ix[f'cauda_{i+1:02d}'] for i in range(1,8)])]=9; D[z>-.95,ix['cauda_01']]=9
    for s,sg in (('E',1),('D',-1)):
        for g,ks in (('F',('escapula','braco','antebraco','mao','dedos_mao')),('H',('coxa','perna','pe','dedos_pe'))):
            pt=A(FIM0[('dedos_mao_' if g=='F' else 'dedos_pe_')+s]); ini=np.argmin(np.linalg.norm(V-pt,axis=1)); geo=dijkstra(G,indices=ini); lim=1.72 if g=='F' else 1.72
            for k in ks:
                d=seg(V,J[k+'_'+s],fim(k+'_'+s,P0,FIM0))/raio[k]; d=np.where(((x*sg<-.02)&(y>.75))|(geo>lim+.35*(k in('escapula','coxa'))),9,d)
                if k in ('escapula',): d=np.where(np.abs(x)<.06,9,d)
                D[:,ix[k+'_'+s]]=d
    rot_=D.argmin(1); W[np.arange(n),rot_]=1
    # difusão: larga no tronco e nas raízes das patas, curta nas pontas
    adj=coo_matrix((np.ones(2*len(e)),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(n,n)).tocsr(); M=diags(1/np.asarray(adj.sum(1)).ravel())@adj
    larg=np.ones(n); y_=y; perto=np.minimum.reduce([seg(V,J['mao_'+s],A(FIM0['dedos_mao_'+s])) for s in L_]+[seg(V,J['pe_'+s],A(FIM0['dedos_pe_'+s])) for s in L_]); larg*=.35+.65*suave(.05,.45,perto); larg=np.where(z<-1.15,np.minimum(larg,.55)*np.where(np.abs(x)<.13,1,1),larg)
    for it in range(46):
        k=np.clip(larg*46-it,0,1)[:,None]; W=W*(1-.75*k)+.75*k*(M@W)
    # o flanco e a barriga pertencem ao tronco: braço e coxa não puxam a pele entre eles
    tro=suave(.86,1.04,y)+(np.abs(x)<.06)*suave(.70,.9,y); tro=np.clip(tro,0,1)
    for s in L_:
        for k,m_ in (('coxa_',suave(-.20,-.50,z)),('braco_',suave(.22,.50,z)),('perna_',suave(-.20,-.45,z)),('antebraco_',suave(.25,.5,z))):
            i=ix[k+s]; sai=W[:,i]*(1-m_)*tro; W[:,i]-=sai; W[:,ix['lombar']]+=sai*suave(.3,-.2,z); W[:,ix['torax']]+=sai*(1-suave(.3,-.2,z))
    for it in range(8): k=(tro*.6)[:,None]; W=W*(1-k)+k*(M@W)
    # caixa torácica: respira
    r=suave(-.75,-.1,z)*(1-suave(.55,1.0,z))*suave(1.52,1.18,y)*.55; tr=W[:,ix['torax']]+W[:,ix['lombar']]+W[:,ix['peito']]; q=np.minimum(tr*.7,r); W[:,ix['caixa_toracica']]=q
    for k in ('torax','lombar','peito'): W[:,ix[k]]-=q*W[:,ix[k]]/np.maximum(tr,1e-6)
    # cabeça: bloco firme com mandíbula e orelhas
    c=suave(1.44,1.66,z+(y-1.45)*.35); fr=np.maximum(c,0)[:,None]; pc=W[:,[ix['pescoco_2']]]+W[:,[ix['pescoco_1']]]; H=np.zeros_like(W); H[:,ix['cabeca']]=1; patas=[ix[k] for k in nomes if k.endswith(L_) and not k.startswith('orelha')]; lv=1-np.clip(W[:,patas].sum(1),0,1)[:,None]
    W=W*(1-fr*lv)+H*fr*lv
    h=J['mandibula']; dy,dz=y-h[1],z-h[2]; an=np.degrees(np.arctan2(dy,dz)); rr=np.hypot(dy,dz); so=suave(.30,.12,rr)
    mj=1-suave(-39-14*so,-32+9*so,an); mj*=suave(-150,-104,an)*(np.abs(x)<.24)*suave(.02,.10,rr)*suave(1.62,1.74,z+.35*(1.2-y))*suave(.62,.50,rr); mj[big]=0; sj=np.where((an<-47)&(an>-85)&(rr>.24)&(rr<.46)&(z>1.8)&(np.abs(x)<.2)&~fino)[0]; sh=np.where((an>-22)&(rr>.24)&(z>1.75)&(y>1.1)&~fino)[0]; dj=dijkstra(G,indices=sj,min_only=True); dh=dijkstra(G,indices=sh,min_only=True); mj=np.where((rr>.24)&(z>1.72)&(y>.9)&~big&(an>-85),(dj<dh)*1.,mj); # dentes seguem a mandíbula em que nascem
    mj=np.where(W[:,ix['cabeca']]>.2,mj,0)
    for _ in range(3): s_=M@mj; mj=np.where((rr<.30)&~big,s_,mj)
    ca=W[:,ix['cabeca']].copy(); W[:,ix['mandibula']]=ca*mj; W[:,ix['cabeca']]=ca*(1-mj)
    for s,sg in (('E',1),('D',-1)):
        o=suave(1.60,1.72,y+.25*(np.abs(x)-.2))*suave(.10,.17,x*sg)*(z>1.48)*(z<1.80); ca=W[:,ix['cabeca']].copy(); W[:,ix['orelha_'+s]]=ca*o; W[:,ix['cabeca']]=ca*(1-o)
    W[big]=0; W[big,ix['cabeca']]=1; W[W<.004]=0; W/=W.sum(1,keepdims=True); return W,big

def monta(arq):
    m=mesh(arq); P=m['P']; u,inv=np.unique(np.round(P,5),axis=0,return_inverse=True); inv=inv.ravel(); F=inv[m['F']]; W,big=pesos(u,F)
    # meio-osso: a parte dividida igualmente entre pai e filho passa para ele
    nm=list(nomes); pais=dict(PAI); Wx=[W[:,i].copy() for i in range(W.shape[1])]
    for s in L_:
        for k in DOBRA:
            f=ix[k+'_'+s]; p=ix[PAI[k+'_'+s]]; c=np.minimum(Wx[p],Wx[f]); nm.append('meia_'+k+'_'+s); pais['meia_'+k+'_'+s]=PAI[k+'_'+s]; Wx.append(2*c); Wx[p]-=c; Wx[f]-=c
    Wt=np.stack(Wx,1); Wt=np.clip(Wt,0,1); Wt/=Wt.sum(1,keepdims=True)
    # pose neutra
    JP={k:A(v,float) for k,v in P0.items()}; JN={k:A(v,float) for k,v in N0.items()}; R={}; K={}
    for k in nomes:
        a=fim(k,P0,FIM0)-JP[k]; b=fim(k,N0,FIMN)-JN[k]; R[k]=np.eye(3) if k in('caixa_toracica','mandibula','cabeca') or k.startswith('orelha') else rot(a,b); K[k]=np.linalg.norm(b)/np.linalg.norm(a) if k.endswith(L_) and not k.startswith('orelha') else 1.
    V=np.zeros_like(u); Nn=np.zeros_like(u); N1=np.zeros_like(u); np.add.at(N1,inv,m['N']); 
    for i,k in enumerate(nm):
        w=Wt[:,[i]]
        if k.startswith('meia_'): b=k[5:]; Ra=R[PAI[b]]; Rb=R[b]; Rk=Ra@meia(Ra.T@Rb); p,q=JP[b],JN[b]; e=np.eye(3)
        else:
            Rk=R[k]; p,q=JP[k],JN[k]; d=fim(k,P0,FIM0)-JP[k]; d=d/np.linalg.norm(d); e=np.eye(3)+(K[k]-1)*np.outer(d,d)
        V+=w*(((u-p)@e.T)@Rk.T+q)
    return m,V,F,inv,Wt,nm,pais,JN,R

def exporta(arq,saida):
    m,V,F,inv,W,nm,pais,JN,R=monta(arq); idx={k:i for i,k in enumerate(nm)}
    for s in L_:
        for k in DOBRA: JN['meia_'+k+'_'+s]=JN[k+'_'+s]
    # normais: recalculadas na pose neutra
    N=nrm(V,F); uv=m['UV']; key=np.c_[inv,np.round(uv*8192).astype(int)]; ku,first,ki=np.unique(key,axis=0,return_index=True,return_inverse=True); vi=ku[:,0]; idxs=ki.ravel()[m['F']]
    o=np.argsort(-W,axis=1)[:,:4]; w=np.take_along_axis(W,o,1); w[w<.012]=0; w/=w.sum(1,keepdims=True); q=np.round(w*255).astype(int); q[:,0]+=255-q.sum(1); o=np.where(q>0,o,0); sc=ESC; chao=np.percentile(V[:,1],.15)
    V=V-[0,chao,0]; JN={k:v-A([0,chao,0]) for k,v in JN.items()}; a1=dict(POSITION=(V[vi]*sc).astype(np.float32),NORMAL=N[vi].astype(np.float32),TEXCOORD_0=uv[first].astype(np.float32),JOINTS_0=o[vi].astype(np.uint8),WEIGHTS_0=q[vi].astype(np.uint8))
    nodes=[];ibm=[]
    for k in nm:
        p=JN[k]; pa=pais[k]; nodes.append(dict(name=k,translation=((p-(JN[pa] if pa else 0))*sc).round(6).tolist())); I4=np.eye(4); I4[3,:3]=-p*sc; ibm.append(I4.ravel())
    for i,k in enumerate(nm):
        if pais[k]: nodes[idx[pais[k]]].setdefault('children',[]).append(i)
    t=lambda k:((A(FIMN[k])-A([0,chao,0]))*sc).round(5).tolist(); tron=(np.abs(V[:,2])<.4)
    nodes[0]['extras']=dict(nome='onca',escala=sc,comprimento=float((V[:,2].max()-CAU0[0][2])*sc),altura_eixo=float(JN['quadril'][1]*sc),focinho=[0,float((1.33-chao)*sc),float(V[:,2].max()*sc)],meia_largura=float(np.percentile(np.abs(V[tron,0]),98)*sc),dorso=float((np.percentile(V[tron,1],99)-JN['quadril'][1])*sc),ventre=float((JN['quadril'][1]-np.percentile(V[tron,1],3))*sc),boca_repouso=15,pontas={k:t(k) for k in FIMN if k.startswith('dedos')})
    nodes.append(dict(name='malha',mesh=0,skin=0))
    def tex(k,s,ql): b=io.BytesIO(); Image.open(io.BytesIO(m[k])).convert('RGB').resize((s,s),Image.LANCZOS).save(b,'WEBP',quality=ql,method=6); return b.getvalue()
    imgs=[(tex('base',2048,86),'image/webp','cor'),(tex('normal',2048,86),'image/webp','normal'),(tex('mr',1024,80),'image/webp','rugosidade')]
    mats=[dict(name='pele',doubleSided=False,pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),metallicRoughnessTexture=dict(index=2),metallicFactor=0,roughnessFactor=1),normalTexture=dict(index=1))]
    write(saida,[dict(attrs=a1,idx=idxs,material=0)],nodes=dict(nodes=nodes,roots=[0,len(nodes)-1]),skin=dict(joints=list(range(len(nm))),ibm=np.array(ibm)),images=imgs,materials=mats)
    import os; print('onca: ossos',len(nm),'verts',len(vi),'tris',len(idxs),'MB %.2f'%(os.path.getsize(saida)/1e6),nodes[0]['extras'])
if __name__=='__main__': exporta(sys.argv[1],sys.argv[2])
