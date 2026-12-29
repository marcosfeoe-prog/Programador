"""Leão-africano e onça-parda: esqueleto próprio a partir dos GLB esculpidos em movimento.
Mesma receita da onça-pintada (onca.py), com uma ficha por espécie: juntas na pose esculpida, juntas na pose neutra, corte da boca, orelhas.
O tamanho de repouso é o da onça-pintada (quadril a 69 cm), para que os três felinos usem o mesmo animador; o porte real vem de config.js.
uso: python3 felino.py <leao|parda> <original.glb> <saida.glb>"""
import sys,io; import numpy as np; from glb import mesh; from glbw import write; from PIL import Image
from scipy.sparse import coo_matrix,diags; from scipy.sparse.csgraph import dijkstra
from onca import A,L_,PAI,DOBRA,nomes,ix,filhos,PROX,suave,rot,meia,seg,nrm
def pernas(E,D): # junta as listas de cada lado: (nome, x, y, z)
    o={}
    for s,L in (('E',E),('D',D)):
        for k,p in L.items(): o[k+'_'+s]=p
    return o
FICHA={
'leao':dict(ESC=.48,chao=-.19,cauda=1.52,base_cauda=(0,1.22,-1.04),ang=(-40,-56,-62,-60,-48,-34,-18,-6),
  P0={'quadril':(0,1.25,-.68),'lombar':(0,1.31,-.26),'torax':(0,1.27,.20),'peito':(0,1.22,.72),'pescoco_1':(0,1.26,1.15),'pescoco_2':(0,1.32,1.46),'cabeca':(0,1.36,1.74),'mandibula':(0,1.065,1.865),'caixa_toracica':(0,.98,.32),'orelha_E':(.24,1.55,1.68),'orelha_D':(-.24,1.55,1.68),
    **pernas({'escapula':(.17,1.42,.86),'braco':(.26,.97,1.18),'antebraco':(.26,.65,.97),'mao':(.15,.50,1.70),'dedos_mao':(.09,.40,1.86),'coxa':(.19,1.17,-.72),'perna':(.267,.64,-.90),'pe':(.24,.45,-1.48),'dedos_pe':(.25,.15,-1.640)},
             {'escapula':(-.17,1.42,.86),'braco':(-.26,.97,1.18),'antebraco':(-.26,.65,.95),'mao':(-.195,.47,1.56),'dedos_mao':(-.14,.28,1.66),'coxa':(-.19,1.17,-.72),'perna':(-.255,.72,-.32),'pe':(-.195,.26,-.36),'dedos_pe':(-.21,.09,.07)})},
  FIM0={'cabeca':(0,1.14,2.28),'mandibula':(0,.84,2.04),'orelha_E':(.36,1.64,1.68),'orelha_D':(-.36,1.64,1.68),'dedos_mao_E':(.09,.31,2.03),'dedos_mao_D':(-.147,.17,1.76),'dedos_pe_E':(.25,-.01,-1.650),'dedos_pe_D':(-.20,.05,.26)},
  N0=pernas(*[{'escapula':(.17*x,1.42,.86),'braco':(.255*x,.97,1.14),'antebraco':(.235*x,.655,.94),'mao':(.20*x,.150,.985),'dedos_mao':(.19*x,-.070,1.035),'coxa':(.19*x,1.17,-.72),'perna':(.225*x,.67,-.45),'pe':(.20*x,.27,-.84),'dedos_pe':(.195*x,-.075,-.66)} for x in (1,-1)]),
  FIMN=pernas(*[{'dedos_mao':(.19*x,-.108,1.225),'dedos_pe':(.195*x,-.130,-.475)} for x in (1,-1)]),
  gira={'antebraco_E':9,'mao_E':20,'dedos_mao_E':26,'antebraco_D':-9,'mao_D':-20,'dedos_mao_D':-26},xc=lambda z:0*z,rt={'quadril':.36,'lombar':.36,'torax':.38,'peito':.42,'pescoco_1':.42,'pescoco_2':.42,'cabeca':.40},lim=(2.05,1.78),raio={'escapula':.24,'braco':.22,'antebraco':.17,'mao':.13,'dedos_mao':.14,'coxa':.27,'perna':.18,'pe':.11,'dedos_pe':.12},
  tro=(.66,.86),barriga=(.44,.56),braco=(.62,.86),ante=(.66,.84),coxa=(.02,-.28),perna=(.06,-.22),cab=(1.50,1.80),caix=(1.30,.95),
  boca=dict(corte=(-30,-22),R=.52,y=1.02,z0=1.84,sup=lambda x,y,z:(z>2.16)&(y>1.02),inf=lambda x,y,z:(z>1.98)&(y<.86)&(np.abs(x)<.14),larg=.17,ymin=.77,repouso=26),
  orelha=(1.50,1.58,.20,.27,1.56,1.80,1.72),focinho=(1.14,2.28)),
'parda':dict(ESC=.461,chao=0.,cauda=1.62,base_cauda=(.05,1.58,-1.03),ang=(-46,-60,-62,-56,-42,-22,2,18),
  P0={'quadril':(-.025,1.50,-.66),'lombar':(-.06,1.55,-.25),'torax':(-.13,1.46,.20),'peito':(-.03,1.38,.75),'pescoco_1':(.0,1.35,1.20),'pescoco_2':(.075,1.31,1.45),'cabeca':(.155,1.28,1.68),'mandibula':(.155,1.075,1.70),'caixa_toracica':(-.13,1.18,.30),'orelha_E':(.315,1.33,1.72),'orelha_D':(-.01,1.37,1.74),
    **pernas({'escapula':(.12,1.58,.84),'braco':(.17,1.17,.98),'antebraco':(.13,.86,.66),'mao':(.03,.39,.80),'dedos_mao':(-.07,.30,.64),'coxa':(.13,1.44,-.62),'perna':(.085,.93,-.30),'pe':(.05,.45,-.34),'dedos_pe':(.015,.17,.05)},
             {'escapula':(-.15,1.58,.94),'braco':(-.19,1.16,1.10),'antebraco':(-.19,.80,.93),'mao':(-.10,.27,1.05),'dedos_mao':(-.06,.10,1.16),'coxa':(-.17,1.42,-.68),'perna':(-.17,.86,-.90),'pe':(-.093,.56,-1.33),'dedos_pe':(-.135,.10,-1.20)})},
  FIM0={'cabeca':(.15,1.02,1.98),'mandibula':(.15,.89,1.83),'orelha_E':(.39,1.46,1.70),'orelha_D':(-.07,1.53,1.75),'dedos_mao_E':(-.07,.18,.52),'dedos_mao_D':(-.055,.05,1.32),'dedos_pe_E':(.01,.16,.24),'dedos_pe_D':(-.14,.05,-1.05)},
  N0={'quadril':(0,1.50,-.66),'lombar':(0,1.55,-.25),'torax':(0,1.46,.22),'peito':(0,1.38,.76),'pescoco_1':(0,1.35,1.21),'pescoco_2':(0,1.33,1.47),'cabeca':(0,1.32,1.72),'mandibula':(0,1.115,1.74),'caixa_toracica':(0,1.18,.32),'orelha_E':(.165,1.385,1.76),'orelha_D':(-.165,1.385,1.76),
    **pernas(*[{'escapula':(.14*x,1.58,.87),'braco':(.19*x,1.16,1.06),'antebraco':(.17*x,.83,.79),'mao':(.14*x,.30,.77),'dedos_mao':(.13*x,.105,.87),'coxa':(.15*x,1.42,-.66),'perna':(.18*x,.89,-.37),'pe':(.155*x,.52,-.71),'dedos_pe':(.15*x,.105,-.49)} for x in (1,-1)])},
  FIMN={**pernas(*[{'dedos_mao':(.13*x,.055,1.04),'dedos_pe':(.15*x,.055,-.32)} for x in (1,-1)])},
  xc=lambda z:np.interp(z,[-1.2,-.9,-.5,0,.3,.8,1.3,1.5,1.7,2.0],[.10,-.02,-.02,-.12,-.13,-.02,.03,.10,.155,.15]),rt={'quadril':.36,'lombar':.36,'torax':.36,'peito':.33,'pescoco_1':.24,'pescoco_2':.22,'cabeca':.22},lim=(1.80,1.92),raio={'escapula':.24,'braco':.19,'antebraco':.13,'mao':.105,'dedos_mao':.12,'coxa':.25,'perna':.15,'pe':.085,'dedos_pe':.11},
  tro=(.90,1.10),barriga=(.80,.92),braco=(.30,.62),ante=(.36,.62),coxa=(-.02,-.36),perna=(.02,-.28),cab=(1.50,1.72),caix=(1.55,1.20),rola={'cabeca':4.},ajuste={'dedos_mao_E':(0,.035,0),'mao_E':(0,.012,0)},
  boca=dict(corte=(-52,-42),R=.36,y=1.0,z0=1.68,sup=lambda x,y,z:(z>1.90)&(y>.95),inf=lambda x,y,z:(z>1.74)&(y<.905),larg=.17,ymin=.84,repouso=13),
  orelha=(1.33,1.42,.10,.16,1.62,1.84,1.72),focinho=(1.055,2.0)),
}
def eixo(d,g): k=d/np.linalg.norm(d); a=np.radians(g); K=A([[0,-k[2],k[1]],[k[2],0,-k[0]],[-k[1],k[0],0]]); return np.eye(3)+np.sin(a)*K+(1-np.cos(a))*K@K
def Rz(g): a=np.radians(g); return A([[np.cos(a),-np.sin(a),0],[np.sin(a),np.cos(a),0],[0,0,1.]])

def prepara(n,V,F,G):
    """caminho da cauda medido na superfície e pose neutra completa"""
    f=FICHA[n]; P0=dict(f['P0']); FIM0=dict(f['FIM0']); tip=np.argmin(V[:,2]); d=dijkstra(G,indices=tip); L=f['cauda']; b=A(f['base_cauda']); q=[]
    for t in np.linspace(L,0,9)[1:-1]:
        s=np.abs(d-t)<.05; c=V[s]; q.append((c.min(0)+c.max(0))/2)
    C=[b]+q+[V[d<.03].mean(0)]
    for i in range(8): P0[f'cauda_{i+1:02d}']=tuple(C[i])
    FIM0['cauda_08']=tuple(C[8]); N0={k:v for k,v in P0.items() if not k.endswith(L_) or k.startswith('orelha')}; N0|=f['N0']; FIMN={k:v for k,v in FIM0.items()}|f['FIMN']
    dn=A(N0['cabeca'])-A(P0['cabeca']); [FIMN.__setitem__(k,tuple(A(FIM0[k])+dn)) for k in ('cabeca','mandibula','orelha_E','orelha_D')]
    p=A((0,b[1],b[2]))
    for i,a in enumerate(f['ang']): l=np.linalg.norm(A(C[i+1])-A(C[i])); N0[f'cauda_{i+1:02d}']=tuple(p); p=p+l*A([0,np.sin(np.radians(a)),-np.cos(np.radians(a))])
    FIMN['cauda_08']=tuple(p); return f,P0,FIM0,N0,FIMN
def fim(k,J,F):
    if k in F: return A(F[k],float)
    if k=='quadril': return A(J['lombar'],float)
    if k=='caixa_toracica': return A(J[k],float)+A([0,-.05,.25])
    c=PROX.get(k) or next((c for c in filhos[k] if not c.startswith('caixa')),None); return A(J[c],float)

def pesos(V,F,G,e,f,P0,FIM0):
    n=len(V); x,y,z=V.T; xr=x-f['xc'](z); J={k:A(v,float) for k,v in P0.items()}; W=np.zeros((n,len(nomes))); raio=f['raio']; D=np.full((n,len(nomes)),9.); M_=coo_matrix((np.ones(2*len(e)),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(n,n)).tocsr(); M=diags(1/np.asarray(M_.sum(1)).ravel())@M_
    tronco=['quadril','lombar','torax','peito','pescoco_1','pescoco_2','cabeca']+[f'cauda_{i+1:02d}' for i in range(8)]
    for k in tronco: D[:,ix[k]]=seg(V,J[k],fim(k,P0,FIM0))/f['rt'].get(k,.10)
    dt=dijkstra(G,indices=np.argmin(z)); rabo=dt<f['cauda']+.02; D[np.ix_(~rabo,[ix[f'cauda_{i+1:02d}'] for i in range(8)])]=9; D[np.ix_(rabo,[i for i in range(len(nomes)) if not nomes[i].startswith('cauda')])]+=4
    for s,sg in (('E',1),('D',-1)):
        for g,ks in (('F',('escapula','braco','antebraco','mao','dedos_mao')),('H',('coxa','perna','pe','dedos_pe'))):
            pt=A(FIM0[('dedos_mao_' if g=='F' else 'dedos_pe_')+s]); geo=dijkstra(G,indices=np.argmin(np.linalg.norm(V-pt,axis=1))); lim=f['lim'][0 if g=='F' else 1]; y0=f['tro'][0]
            for k in ks:
                d=seg(V,J[k+'_'+s],fim(k+'_'+s,P0,FIM0))/raio[k]; d=np.where(((xr*sg<-.02)&(y>y0))|(geo>lim+.35*(k in('escapula','coxa'))),9,d); D[:,ix[k+'_'+s]]=np.where(np.abs(xr)<.06,9,d) if k=='escapula' else d
    D=np.where(rabo[:,None]&A([[not k.startswith('cauda') for k in nomes]]),99,D); W[np.arange(n),D.argmin(1)]=1
    perto=np.minimum.reduce([seg(V,J['mao_'+s],A(FIM0['dedos_mao_'+s])) for s in L_]+[seg(V,J['pe_'+s],A(FIM0['dedos_pe_'+s])) for s in L_]); larg=.35+.65*suave(.05,.45,perto); larg=np.where(rabo,np.minimum(larg,.55),larg)
    for it in range(46): k=np.clip(larg*46-it,0,1)[:,None]; W=W*(1-.75*k)+.75*k*(M@W)
    # o flanco e a barriga pertencem ao tronco: braço e coxa não puxam a pele entre eles
    a,b=f['tro']; tro=np.clip(suave(a,b,y)+(np.abs(xr)<.06)*suave(a-.16,a+.04,y),0,1); ga,gb=f.get('barriga',f['tro']); gate=np.maximum(tro,suave(ga,gb,y))
    for s in L_:
        for k,(p,q) in (('coxa_',f['coxa']),('braco_',f['braco']),('perna_',f['perna']),('antebraco_',f['ante'])):
            m_=suave(p,q,z); i=ix[k+s]; sai=W[:,i]*(1-m_)*gate; W[:,i]-=sai; W[:,ix['lombar']]+=sai*suave(.3,-.2,z); W[:,ix['torax']]+=sai*(1-suave(.3,-.2,z))
    for it in range(8): k=(tro*.6)[:,None]; W=W*(1-k)+k*(M@W)
    r=suave(-.75,-.1,z)*(1-suave(.55,1.0,z))*suave(*f['caix'],y)*.55; tr=W[:,ix['torax']]+W[:,ix['lombar']]+W[:,ix['peito']]; q=np.minimum(tr*.7,r); W[:,ix['caixa_toracica']]=q
    for k in ('torax','lombar','peito'): W[:,ix[k]]-=q*W[:,ix[k]]/np.maximum(tr,1e-6)
    # cabeça: bloco firme com mandíbula e orelhas; a juba de trás acompanha o pescoço
    h0=J['cabeca']; c=suave(*f['cab'],z+(y-h0[1])*.30); fr=c[:,None]; H=np.zeros_like(W); H[:,ix['cabeca']]=1; patas=[ix[k] for k in nomes if k.endswith(L_) and not k.startswith('orelha')]; lv=1-np.clip(W[:,patas].sum(1)*1.0,0,1)[:,None]; W=W*(1-fr*lv)+H*fr*lv
    B=f['boca']; h=J['mandibula']; dy,dz=y-h[1],z-h[2]; an=np.degrees(np.arctan2(dy,dz)); rr=np.hypot(dy,dz); xh=x-h[0]; c0,c1=B['corte']; so=suave(.30,.10,rr)
    zona=(np.abs(xh)<B['larg']+.05)&(z>B['z0'])&(rr<B['R'])&(y>B['ymin']-.03); mj=1-suave(c0-12*so,c1+8*so,an); mj*=suave(-150,-100,an)*suave(B['larg']+.05,B['larg'],np.abs(xh))*suave(B['z0'],B['z0']+.09,z)*suave(.02,.09,rr)
    sj=np.where(B['inf'](xh,y,z)&zona)[0]; sh=np.where(B['sup'](xh,y,z)&(np.abs(xh)<.2))[0]; dj=dijkstra(G,indices=sj,min_only=True); dh=dijkstra(G,indices=sh,min_only=True); longe=rr>B.get('rg',.17); mj=np.where(zona&longe,(dj<dh)*1.,mj*(zona|~longe))
    mj=np.where(W[:,ix['cabeca']]>.2,mj,0)
    for _ in range(3): mj=np.where(rr<.26,M@mj,mj)
    ca=W[:,ix['cabeca']].copy(); W[:,ix['mandibula']]=ca*mj; W[:,ix['cabeca']]=ca*(1-mj)
    oy0,oy1,ox0,ox1,oz0,oz1,_=f['orelha']; 
    for s,sg in (('E',1),('D',-1)):
        o=suave(oy0,oy1,y+.25*(np.abs(xh)-.2))*suave(ox0,ox1,xh*sg)*(z>oz0)*(z<oz1); ca=W[:,ix['cabeca']].copy()+W[:,ix['pescoco_2']]; W[:,ix['orelha_'+s]]=ca*o; W[:,ix['cabeca']]*=1-o; W[:,ix['pescoco_2']]*=1-o
    W[W<.004]=0; W/=W.sum(1,keepdims=True); return W

def monta(n,arq):
    m=mesh(arq); P=m['P']; u,inv=np.unique(np.round(P,5),axis=0,return_inverse=True); inv=inv.ravel(); F=inv[m['F']]; N=len(u); e=np.unique(np.sort(np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]),1),axis=0); ln=np.linalg.norm(u[e[:,0]]-u[e[:,1]],axis=1); G=coo_matrix((np.r_[ln,ln],(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(N,N)).tocsr()
    f,P0,FIM0,N0,FIMN=prepara(n,u,F,G); W=pesos(u,F,G,e,f,P0,FIM0); nm=list(nomes); pais=dict(PAI); Wx=[W[:,i].copy() for i in range(W.shape[1])]
    for s in L_:
        for k in DOBRA: a=ix[k+'_'+s]; p=ix[PAI[k+'_'+s]]; c=np.minimum(Wx[p],Wx[a]); nm.append('meia_'+k+'_'+s); pais['meia_'+k+'_'+s]=PAI[k+'_'+s]; Wx.append(2*c); Wx[p]-=c; Wx[a]-=c
    Wt=np.clip(np.stack(Wx,1),0,1); Wt/=Wt.sum(1,keepdims=True); JP={k:A(v,float) for k,v in P0.items()}; JN={k:A(v,float) for k,v in N0.items()}; R={}; K={}; cab=('mandibula','cabeca','orelha_E','orelha_D')
    for k in nomes:
        a=fim(k,P0,FIM0)-JP[k]; b=fim(k,N0,FIMN)-JN[k]; R[k]=Rz(f.get('rola',{}).get('cabeca',0)) if k in cab else np.eye(3) if k=='caixa_toracica' else rot(a,b); K[k]=np.linalg.norm(b)/np.linalg.norm(a) if k.endswith(L_) and not k.startswith('orelha') else 1.
    for k,g in f.get('gira',{}).items(): R[k]=eixo(fim(k,N0,FIMN)-JN[k],g)@R[k] # desfaz a torção com que a pata foi esculpida
    R['caixa_toracica']=R['torax']; hP,hN=JP['cabeca'],JN['cabeca']
    for k in cab[1:0:-1]+cab[2:]+cab[:1]:
        if k!='cabeca' and f.get('rola'): JN[k]=R['cabeca']@(JP[k]-hP)+hN
    V=np.zeros_like(u)
    for i,k in enumerate(nm):
        w=Wt[:,[i]]
        if k.startswith('meia_'): b=k[5:]; Ra=R[PAI[b]]; Rb=R[b]; Rk=Ra@meia(Ra.T@Rb); p,q=JP[b],JN[b]; E=np.eye(3)
        else: Rk=R[k]; p,q=JP[k],JN[k]+A(f.get('ajuste',{}).get(k,(0,0,0)),float); d=fim(k,P0,FIM0)-JP[k]; d=d/np.linalg.norm(d); E=np.eye(3)+(K[k]-1)*np.outer(d,d)
        V+=w*(((u-p)@E.T)@Rk.T+q)
    print(n,'escala dos ossos',{k:round(float(v),2) for k,v in K.items() if abs(v-1)>.12}); return m,V,F,inv,Wt,nm,pais,JN,f,FIMN

def exporta(n,arq,saida,tex_=2048):
    m,V,F,inv,W,nm,pais,JN,f,FIMN=monta(n,arq); idx={k:i for i,k in enumerate(nm)}
    for s in L_:
        for k in DOBRA: JN['meia_'+k+'_'+s]=JN[k+'_'+s]
    N=nrm(V,F); uv=m['UV']; key=np.c_[inv,np.round(uv*8192).astype(int)]; ku,first,ki=np.unique(key,axis=0,return_index=True,return_inverse=True); vi=ku[:,0]; idxs=ki.ravel()[m['F']]
    o=np.argsort(-W,axis=1)[:,:4]; w=np.take_along_axis(W,o,1); w[w<.012]=0; w/=w.sum(1,keepdims=True); q=np.round(w*255).astype(int); q[:,0]+=255-q.sum(1); o=np.where(q>0,o,0); sc=f['ESC']; g=A([0,f['chao'],0]); print('ponto mais baixo',V[:,1].min().round(3),'chão',f['chao'])
    extra={}
    if n=='leao':
        from juba import sem_juba; d,Ns,mk=sem_juba(m,V,F,inv,nrm); extra=dict(_SEMJ=np.c_[d[vi]*sc,mk[vi]].astype(np.float32),_SEMN=Ns[vi].astype(np.float32)); print('juba: pontos',int((mk>.5).sum()))
    V=V-g; JN={k:v-g for k,v in JN.items()}; a1=dict(POSITION=(V[vi]*sc).astype(np.float32),NORMAL=N[vi].astype(np.float32),TEXCOORD_0=uv[first].astype(np.float32),JOINTS_0=o[vi].astype(np.uint8),WEIGHTS_0=q[vi].astype(np.uint8),**extra); nodes=[];ibm=[]
    for k in nm: p=JN[k]; pa=pais[k]; nodes.append(dict(name=k,translation=((p-(JN[pa] if pa else 0))*sc).round(6).tolist())); I4=np.eye(4); I4[3,:3]=-p*sc; ibm.append(I4.ravel())
    for i,k in enumerate(nm):
        if pais[k]: nodes[idx[pais[k]]].setdefault('children',[]).append(i)
    tron=(np.abs(V[:,2])<.4)&(W[:,[idx[k] for k in ('quadril','lombar','torax','peito','caixa_toracica')]].sum(1)>.9); t=lambda k:((A(FIMN[k])-g)*sc).round(5).tolist(); fy,fz=f['focinho']
    nodes[0]['extras']=dict(nome=n,escala=sc,comprimento=float((V[:,2].max()-JN['cauda_01'][2])*sc),altura_eixo=float(JN['quadril'][1]*sc),focinho=[0,float((fy-f['chao'])*sc),float(V[:,2].max()*sc)],meia_largura=float(np.percentile(np.abs(V[tron,0]),98)*sc),dorso=float((np.percentile(V[tron,1],99)-JN['quadril'][1])*sc),ventre=float((JN['quadril'][1]-np.percentile(V[tron,1],3))*sc),boca_repouso=f['boca']['repouso'],pontas={k:t(k) for k in FIMN if k.startswith('dedos')})
    nodes.append(dict(name='malha',mesh=0,skin=0))
    def tex(k,s,ql): b=io.BytesIO(); Image.open(io.BytesIO(m[k])).convert('RGB').resize((s,s),Image.LANCZOS).save(b,'WEBP',quality=ql,method=6); return b.getvalue()
    imgs=[(tex('base',tex_,88),'image/webp','cor'),(tex('normal',tex_,86),'image/webp','normal'),(tex('mr',1024,80),'image/webp','rugosidade')]; mats=[dict(name='pele',doubleSided=False,pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),metallicRoughnessTexture=dict(index=2),metallicFactor=0,roughnessFactor=1),normalTexture=dict(index=1))]
    write(saida,[dict(attrs=a1,idx=idxs,material=0)],nodes=dict(nodes=nodes,roots=[0,len(nodes)-1]),skin=dict(joints=list(range(len(nm))),ibm=np.array(ibm)),images=imgs,materials=mats); print(n,'ossos',len(nm),'verts',len(vi),'tris',len(idxs),nodes[0]['extras'])
if __name__=='__main__': exporta(*sys.argv[1:4])
