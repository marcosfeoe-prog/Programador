"""Leão-africano e onça-parda: esqueleto próprio a partir dos GLB esculpidos em movimento.
Mesma receita da onça-pintada (onca.py), com uma ficha por espécie: juntas na pose esculpida, juntas na pose neutra, corte da boca, orelhas.
O tamanho de repouso é o da onça-pintada (quadril a 69 cm), para que os três felinos usem o mesmo animador; o porte real vem de config.js.
O lobo cinzento usa a mesma receita: veio em pé, uivando; a cabeça é trazida para a frente pelos três pontos de `cab3` (nariz e base das orelhas).
uso: python3 felino.py <leao|parda|lobo> <original.glb> <saida.glb>"""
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
    **pernas({'escapula':(.17,1.42,.86),'braco':(.26,.97,1.18),'antebraco':(.26,.70,1.01),'mao':(.15,.505,1.72),'dedos_mao':(.09,.39,1.89),'coxa':(.19,1.17,-.72),'perna':(.267,.65,-.92),'pe':(.24,.45,-1.48),'dedos_pe':(.25,.15,-1.640)},
             {'escapula':(-.17,1.42,.86),'braco':(-.26,.97,1.18),'antebraco':(-.26,.70,1.00),'mao':(-.195,.49,1.54),'dedos_mao':(-.15,.28,1.66),'coxa':(-.19,1.17,-.72),'perna':(-.255,.79,-.30),'pe':(-.195,.285,-.365),'dedos_pe':(-.21,.09,.07)})},
  FIM0={'cabeca':(0,1.14,2.28),'mandibula':(0,.84,2.04),'orelha_E':(.36,1.64,1.68),'orelha_D':(-.36,1.64,1.68),'dedos_mao_E':(.09,.31,2.03),'dedos_mao_D':(-.147,.17,1.76),'dedos_pe_E':(.25,-.01,-1.650),'dedos_pe_D':(-.20,.05,.26)},
  N0=pernas(*[{'escapula':(.17*x,1.42,.86),'braco':(.255*x,.97,1.14),'antebraco':(.24*x,.700,.965),'mao':(.215*x,.060,1.090),'dedos_mao':(.21*x,-.085,1.145),'coxa':(.19*x,1.17,-.72),'perna':(.225*x,.70,-.42),'pe':(.20*x,.235,-.755),'dedos_pe':(.195*x,-.080,-.635)} for x in (1,-1)]),
  FIMN=pernas(*[{'dedos_mao':(.21*x,-.115,1.275),'dedos_pe':(.195*x,-.125,-.490)} for x in (1,-1)]),
  gira={'antebraco_E':9,'mao_E':20,'dedos_mao_E':26,'antebraco_D':-9,'mao_D':-20,'dedos_mao_D':-26},xc=lambda z:0*z,rt={'quadril':.36,'lombar':.36,'torax':.38,'peito':.42,'pescoco_1':.42,'pescoco_2':.42,'cabeca':.40},lim=(2.05,1.78),raio={'escapula':.24,'braco':.22,'antebraco':.17,'mao':.13,'dedos_mao':.14,'coxa':.27,'perna':.18,'pe':.11,'dedos_pe':.12},
  tro=(.66,.86),barriga=(.44,.56),peito_livre=lambda x,y,z:suave(.175,.115,np.abs(x))*suave(1.48,1.38,z)*suave(.55,.61,y)*suave(.45,.65,z),braco=(.62,.86),ante=(.66,.84),coxa=(.02,-.28),perna=(.06,-.22),cab=(1.50,1.80),caix=(1.30,.95),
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
  tro=(.90,1.10),barriga=(.80,.92),braco=(.30,.62),ante=(.36,.62),coxa=(-.02,-.36),perna=(.02,-.28),cab=(1.50,1.72),caix=(1.55,1.20),rola={'cabeca':4.},espelha=('D','F',.50),ajuste={'dedos_mao_E':(0,.035,0),'mao_E':(0,.012,0)},
  boca=dict(corte=(-52,-42),R=.36,y=1.0,z0=1.68,sup=lambda x,y,z:(z>1.90)&(y>.95),inf=lambda x,y,z:(z>1.74)&(y<.905),larg=.17,ymin=.84,repouso=13),
  orelha=(1.33,1.42,.10,.16,1.62,1.90,1.72),focinho=(1.055,2.0)),
'lobo':dict(solta=1.04,rabo_ossos=['Bone_016','Bone_017','Bone_018','Bone_019','Bone_020'],ESC=.571,chao=0.,cauda=1.08,base_cauda=(0,1.235,-.76),ang=(-52,-62,-67,-70,-71,-70,-68,-66),
  P0={'quadril':(0,1.21,-.58),'lombar':(0,1.20,-.24),'torax':(0,1.18,.06),'peito':(0,1.19,.32),'pescoco_1':(0,1.32,.50),'pescoco_2':(.005,1.47,.64),'cabeca':(.03,1.62,.74),'mandibula':(.07,1.615,.88),'caixa_toracica':(0,1.0,.12),'orelha_E':(.12,1.67,.61),'orelha_D':(-.129,1.66,.69),
    **pernas({'escapula':(.12,1.36,.28),'braco':(.17,1.02,.50),'antebraco':(.165,.79,.315),'mao':(.15,.245,.385),'dedos_mao':(.165,.075,.47),'coxa':(.14,1.10,-.62),'perna':(.150,.775,-.53),'pe':(.095,.46,-.905),'dedos_pe':(.11,.075,-.89)},
             {'escapula':(-.12,1.36,.28),'braco':(-.17,1.02,.46),'antebraco':(-.165,.79,.26),'mao':(-.14,.245,.255),'dedos_mao':(-.155,.075,.285),'coxa':(-.14,1.10,-.64),'perna':(-.155,.775,-.58),'pe':(-.12,.47,-1.00),'dedos_pe':(-.129,.075,-1.055)})},
  FIM0={'cabeca':(.122,1.80,1.13),'mandibula':(.135,1.64,1.15),'orelha_E':(.112,1.755,.43),'orelha_D':(-.17,1.72,.55),'dedos_mao_E':(.17,.02,.62),'dedos_mao_D':(-.16,.02,.405),'dedos_pe_E':(.115,.02,-.79),'dedos_pe_D':(-.13,.02,-.985)},
  N0={'quadril':(0,1.21,-.58),'lombar':(0,1.20,-.24),'torax':(0,1.18,.06),'peito':(0,1.19,.32),'pescoco_1':(0,1.30,.52),'pescoco_2':(0,1.385,.71),'cabeca':(0,1.455,.885),'mandibula':(0,1.40,1.0),'caixa_toracica':(0,1.0,.12),'orelha_E':(.1,1.55,.9),'orelha_D':(-.1,1.55,.9),
    **pernas(*[{'escapula':(.12*x,1.36,.28),'braco':(.165*x,1.02,.475),'antebraco':(.16*x,.79,.285),'mao':(.15*x,.245,.325),'dedos_mao':(.155*x,.075,.385),'coxa':(.14*x,1.10,-.625),'perna':(.15*x,.775,-.505),'pe':(.115*x,.46,-.88),'dedos_pe':(.118*x,.075,-.855)} for x in (1,-1)])},
  FIMN={**pernas(*[{'dedos_mao':(.16*x,.02,.53),'dedos_pe':(.12*x,.02,-.76)} for x in (1,-1)])},
  xc=lambda z:np.interp(z,[.4,.7,1.15],[0,.02,.125]),rt={'quadril':.32,'lombar':.32,'torax':.34,'peito':.32,'pescoco_1':.27,'pescoco_2':.25,'cabeca':.24},lim=(1.36,1.36),raio={'escapula':.21,'braco':.17,'antebraco':.10,'mao':.075,'dedos_mao':.10,'coxa':.23,'perna':.13,'pe':.07,'dedos_pe':.09},
  ventre_livre=lambda x,y,z:suave(-.41,-.35,z)*suave(.19,.12,z)*suave(.62,.66,y),tro=(.86,1.02),barriga=(.70,.82),braco=(.04,.20),ante=(.08,.20),coxa=(-.33,-.47),perna=(-.33,-.46),caix=(1.25,.95),cab3=((.122,1.855,1.151),(.12,1.67,.609),(-.129,1.661,.693),-13.),cabf=((.0,.42,.907),-.07,.09),
  boca=dict(corte=(14,23),R=.42,y=1.6,z0=.86,sup=lambda x,y,z:(z>1.06)&(y>1.735),inf=lambda x,y,z:(z>1.06)&(y<1.675),larg=.15,ymin=1.48,repouso=28,rg=.16),
  orelha_geo=(('E',(.112,1.755,.43),.25,.13),('D',(-.17,1.72,.55),.17,.09)),focinho=(1.42,1.40)),
}
def eixo(d,g): k=d/np.linalg.norm(d); a=np.radians(g); K=A([[0,-k[2],k[1]],[k[2],0,-k[0]],[-k[1],k[0],0]]); return np.eye(3)+np.sin(a)*K+(1-np.cos(a))*K@K
def eixos(N,E,D,g):
    """rotação que alinha a cabeça: nariz e bases das orelhas medidos na escultura; `g` = inclinação final do focinho"""
    N,E,D=A(N),A(E),A(D); x=(E-D)/np.linalg.norm(E-D); f=N-(E+D)/2; f-=x*(f@x); f/=np.linalg.norm(f); P=np.stack([x,np.cross(f,x),f],1); a=np.radians(g); f2=A([0,np.sin(a),np.cos(a)]); x2=A([1,0,0]); return np.stack([x2,np.cross(f2,x2),f2],1)@P.T
def Rz(g): a=np.radians(g); return A([[np.cos(a),-np.sin(a),0],[np.sin(a),np.cos(a),0],[0,0,1.]])

def pesos_do_arquivo(arq,ossos):
    """soma dos pesos que o próprio GLB dá a um grupo de ossos (usado para separar a cauda das pernas do lobo)"""
    import json,struct; b=open(arq,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n]); B=b[20+n+8:]; T={5121:np.uint8,5123:np.uint16,5126:np.float32}; at=j['meshes'][0]['primitives'][0]['attributes']
    def ac(i): a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; o=v.get('byteOffset',0)+a.get('byteOffset',0); return np.frombuffer(B[o:],T[a['componentType']],a['count']*4).reshape(-1,4).astype(float)
    J,W=ac(at['JOINTS_0']).astype(int),ac(at['WEIGHTS_0']); nm=[j['nodes'][k].get('name') for k in j['skins'][0]['joints']]; W/=W.sum(1,keepdims=True); return (W*np.isin(np.array(nm)[J],ossos)).sum(1)
def solta_cauda(m,inv,u,rabo,yc):
    """a cauda encostada foi esculpida soldada às pernas: tira as faces que ligam as duas (abaixo de `yc`) e fecha cada furo com um leque"""
    f=m['F']; F=inv[f]; q=rabo[F]; mis=q.any(1)&~q.all(1)&(u[F][:,:,1].max(1)<yc); f=f[~mis]; F=inv[f]; canto={}
    for a,b in zip(F.ravel(),f.ravel()): canto.setdefault(int(a),int(b))
    he=set(map(tuple,np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]).tolist())); borda={}; [borda.setdefault(b,[]).append(a) for a,b in he if (b,a) not in he]; aberta=0; novas=[]; extra=[]; furos=0; tocados=[] # sentido inverso: fecha virado para fora
    while borda:
        L=[next(iter(borda))] # anda pela borda; cada vez que volta a um ponto já visto, fecha ali um furo
        while True:
            v=borda.get(L[-1]); 
            if not v: aberta+=len(L)-1; borda.pop(L[-1],None); break
            b=v.pop(); 
            if not v: borda.pop(L[-1])
            if b in L: k=L.index(b); resto=L[:k+1]; L=L[k:]; break
            L.append(b)
        else: continue
        if v is None or not L or len(L)<3 or (v==[] and b not in L): continue
        if len(resto)>1: # devolve o que ficou para trás
            for x,y_ in zip(resto,resto[1:]): borda.setdefault(x,[]).append(y_)
        P=u[L]; k=int(np.argmin(np.linalg.norm(P-P.mean(0),axis=1))); L=L[k:]+L[:k]; furos+=1; tocados+=L
        P=u[L]; w=np.linalg.svd(P-P.mean(0))[2][:2]; n0=len(m['P'])+len(extra); o=m['UV'][canto[L[0]]]; extra+=[(canto[a],np.clip(o+(u[a]-u[L[0]])@w.T*.05,0,1)) for a in L] # o remendo tem pedacinho próprio da textura, junto do primeiro canto
        for i in range(1,len(L)-1): novas.append([n0,n0+i,n0+i+1])
    q=[a for a,_ in extra]; m['P']=np.r_[m['P'],m['P'][q]]; m['N']=np.r_[m['N'],m['N'][q]]; m['UV']=np.r_[m['UV'],[a for _,a in extra]]; m['F']=np.r_[f,np.array(novas,int).reshape(-1,3)]; print('borda sem fechar',aberta,'· cauda solta: tirou',int(mis.sum()),'faces, fechou',furos,'furos com',len(novas)); return np.unique(tocados),np.r_[inv,inv[q]]
def prepara(n,V,F,G,rabo=None):
    """caminho da cauda medido na superfície e pose neutra completa"""
    f=FICHA[n]; P0=dict(f['P0']); FIM0=dict(f['FIM0']); tip=np.argmin(V[:,2]); d=dijkstra(G,indices=tip); L=f['cauda'];
    if rabo is not None: i=np.where(rabo)[0]; d=np.full(len(V),9.); d[i]=dijkstra(G[i][:,i],indices=np.argmin(V[i,2])); d[~np.isfinite(d)]=9; L=min(L,d[i][d[i]<9].max()-.02)
    b=A(f['base_cauda']); q=[]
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

def pesos(V,F,G,e,f,P0,FIM0,rabo0=None):
    n=len(V); x,y,z=V.T; xr=x-f['xc'](z); J={k:A(v,float) for k,v in P0.items()}; W=np.zeros((n,len(nomes))); raio=f['raio']; D=np.full((n,len(nomes)),9.); M_=coo_matrix((np.ones(2*len(e)),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(n,n)).tocsr(); M=diags(1/np.maximum(np.asarray(M_.sum(1)).ravel(),1))@M_
    tronco=['quadril','lombar','torax','peito','pescoco_1','pescoco_2','cabeca']+[f'cauda_{i+1:02d}' for i in range(8)]
    for k in tronco: D[:,ix[k]]=seg(V,J[k],fim(k,P0,FIM0))/f['rt'].get(k,.10)
    dt=dijkstra(G,indices=np.argmin(z)); rabo=dt<f['cauda']+.02 if rabo0 is None else rabo0; D[np.ix_(~rabo,[ix[f'cauda_{i+1:02d}'] for i in range(8)])]=9; D[np.ix_(rabo,[i for i in range(len(nomes)) if not nomes[i].startswith('cauda')])]+=4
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
    if 'peito_livre' in f: # pelos do peito, entre as patas: na escultura encostam no antebraço, mas são do tronco
        g=f['peito_livre'](x,y,z)
        for _ in range(9): g=.5*g+.5*(M@g)
        for k in nomes:
            if k.endswith(L_) and not k.startswith('orelha'): i=ix[k]; sai=W[:,i]*g; W[:,i]-=sai; q=suave(1.10,1.45,z); W[:,ix['peito']]+=sai*(1-q); W[:,ix['pescoco_1']]+=sai*q
        viz=np.clip(g*(1-g)*6,0,1)*.7
        for _ in range(16): W=W*(1-viz[:,None])+viz[:,None]*(M@W)
    if 'ventre_livre' in f: # pelos compridos da barriga: nem a coxa nem o braço os arrastam
        g=f['ventre_livre'](x,y,z)
        for _ in range(4): g=.5*g+.5*(M@g)
        for k in nomes:
            if k.endswith(L_) and not k.startswith('orelha'): i=ix[k]; sai=W[:,i]*g; W[:,i]-=sai; q=suave(-.30,.10,z); W[:,ix['lombar']]+=sai*(1-q); W[:,ix['torax']]+=sai*q
        viz=np.clip(g*(1-g)*6,0,1)*.7
        for _ in range(14): W=W*(1-viz[:,None])+viz[:,None]*(M@W)
    for it in range(8): k=(tro*.6)[:,None]; W=W*(1-k)+k*(M@W)
    r=suave(-.75,-.1,z)*(1-suave(.55,1.0,z))*suave(*f['caix'],y)*.55; tr=W[:,ix['torax']]+W[:,ix['lombar']]+W[:,ix['peito']]; q=np.minimum(tr*.7,r); W[:,ix['caixa_toracica']]=q
    for k in ('torax','lombar','peito'): W[:,ix[k]]-=q*W[:,ix[k]]/np.maximum(tr,1e-6)
    # cabeça: bloco firme com mandíbula e orelhas; a juba de trás acompanha o pescoço
    h0=J['cabeca']; c=suave(f['cabf'][1],f['cabf'][2],(V-h0)@A(f['cabf'][0])) if 'cabf' in f else suave(*f['cab'],z+(y-h0[1])*.30); fr=c[:,None]; H=np.zeros_like(W); H[:,ix['cabeca']]=1; patas=[ix[k] for k in nomes if k.endswith(L_) and not k.startswith('orelha')]; lv=1-np.clip(W[:,patas].sum(1)*1.0,0,1)[:,None]; W=W*(1-fr*lv)+H*fr*lv
    B=f['boca']; h=J['mandibula']; dy,dz=y-h[1],z-h[2]; an=np.degrees(np.arctan2(dy,dz)); rr=np.hypot(dy,dz); xh=x-h[0]; c0,c1=B['corte']; so=suave(.30,.10,rr)
    zona=(np.abs(xh)<B['larg']+.05)&(z>B['z0'])&(rr<B['R'])&(y>B['ymin']-.03); mj=1-suave(c0-12*so,c1+8*so,an); mj*=suave(-150,-100,an)*suave(B['larg']+.05,B['larg'],np.abs(xh))*suave(B['z0'],B['z0']+.09,z)*suave(.02,.09,rr)
    sj=np.where(B['inf'](xh,y,z)&zona)[0]; sh=np.where(B['sup'](xh,y,z)&(np.abs(xh)<.2))[0]; dj=dijkstra(G,indices=sj,min_only=True); dh=dijkstra(G,indices=sh,min_only=True); longe=rr>B.get('rg',.17); mj=np.where(zona&longe,(dj<dh)*1.,mj*(zona|~longe))
    mj=np.where(W[:,ix['cabeca']]>.2,mj,0)
    for _ in range(3): mj=np.where(rr<.26,M@mj,mj)
    ca=W[:,ix['cabeca']].copy(); W[:,ix['mandibula']]=ca*mj; W[:,ix['cabeca']]=ca*(1-mj)
    for s,t,a,b in f.get('orelha_geo',()): # orelha medida pela distância da ponta, na superfície
        d=dijkstra(G,indices=np.argmin(np.linalg.norm(V-A(t),axis=1))); o=suave(a,b,d); ca=W[:,ix['cabeca']].copy()+W[:,ix['pescoco_2']]; W[:,ix['orelha_'+s]]=ca*o; W[:,ix['cabeca']]*=1-o; W[:,ix['pescoco_2']]*=1-o
    if 'orelha' not in f: W[W<.004]=0; W[W.sum(1)<.01,0]=1; W/=W.sum(1,keepdims=True); return W
    oy0,oy1,ox0,ox1,oz0,oz1,_=f['orelha']; 
    for s,sg in (('E',1),('D',-1)):
        o=suave(oy0,oy1,y+.25*(np.abs(xh)-.2))*suave(ox0,ox1,xh*sg)*(z>oz0)*(z<oz1); ca=W[:,ix['cabeca']].copy()+W[:,ix['pescoco_2']]; W[:,ix['orelha_'+s]]=ca*o; W[:,ix['cabeca']]*=1-o; W[:,ix['pescoco_2']]*=1-o
    W[W<.004]=0; W[W.sum(1)<.01,0]=1; W/=W.sum(1,keepdims=True); return W

def espelha(m,V,F,inv,W,nm,bom,membro,yc):
    """troca a ponta de um membro mal esculpido pelo espelho do outro lado: corta em `yc`, cola a cópia e encosta a pele antiga por baixo dela"""
    from scipy.spatial import cKDTree; ruim='D' if bom=='E' else 'E'; sg=1 if bom=='E' else -1; ks={'F':('antebraco','mao','dedos_mao'),'H':('perna','pe','dedos_pe')}[membro]; ib=lambda s:[i for i,k in enumerate(nm) if k.endswith('_'+s) and k.replace('meia_','')[:-2] in ks]
    wb,wr=W[:,ib(bom)].sum(1),W[:,ib(ruim)].sum(1); y=V[:,1]; fb=np.where(((wb>.5)&(V[:,0]*sg>0)&(y<yc))[F].all(1))[0]; ru=(wr>.5)&(V[:,0]*sg<0); cf=m['F']; vs=np.unique(F[fb]); N0=nrm(V,F); novo=-np.ones(len(V),int); novo[vs]=len(V)+np.arange(len(vs)); P=V[vs]*[-1,1,1]; Np=N0[vs]*[-1,1,1]
    tr=np.arange(len(nm)); nomeE={k:i for i,k in enumerate(nm)}
    for i,k in enumerate(nm):
        if k.endswith('_'+bom): tr[i]=nomeE[k[:-1]+ruim]
        elif k.endswith('_'+ruim): tr[i]=nomeE[k[:-1]+bom]
    Wn=np.zeros((len(vs),len(nm))); Wn[:,tr]=W[vs]
    # a pele antiga entra 3 mm por baixo da cópia e some abaixo do corte
    T=cKDTree(P); b=np.where(ru&(y<yc+.16))[0]; d,j=T.query(V[b]); al=V[b]-((V[b]-P[j])*Np[j]).sum(1,keepdims=True)*Np[j]-.006*Np[j]; t=suave(yc+.15,yc-.02,y[b])[:,None]; V=V.copy(); V[b]=V[b]*(1-t)+al*t; sai=(ru&(y<yc-.09))[F].all(1)
    rc=np.unique(cf[fb]); mapa=-np.ones(len(m['P']),int); mapa[rc]=len(m['P'])+np.arange(len(rc)); inv2=np.r_[inv,novo[inv[rc]]]; m['UV']=np.r_[m['UV'],m['UV'][rc]]; m['P']=np.r_[m['P'],m['P'][rc]]; m['F']=np.r_[cf[~sai],mapa[cf[fb]][:,::-1]]; V=np.r_[V,P]; W=np.r_[W,Wn]; F=inv2[m['F']]; print('espelhou',bom,'→',ruim,membro,len(fb),'faces; saíram',int(sai.sum())); return V,F,inv2,W
def monta(n,arq):
    m=mesh(arq); P=m['P']; u,inv=np.unique(np.round(P,5),axis=0,return_inverse=True); inv=inv.ravel(); N=len(u); rabo=None; toc=None
    if 'rabo_ossos' in FICHA[n]: q=np.zeros(N); np.add.at(q,inv,pesos_do_arquivo(arq,FICHA[n]['rabo_ossos'])); rabo=q/np.bincount(inv,minlength=N)>.5; toc,inv=solta_cauda(m,inv,u,rabo,FICHA[n]['solta'])
    F=inv[m['F']]; e=np.unique(np.sort(np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]),1),axis=0); ln=np.linalg.norm(u[e[:,0]]-u[e[:,1]],axis=1); G=coo_matrix((np.r_[ln,ln],(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(N,N)).tocsr()
    f,P0,FIM0,N0,FIMN=prepara(n,u,F,G,rabo); W=pesos(u,F,G,e,f,P0,FIM0,rabo); nm=list(nomes); pais=dict(PAI); Wx=[W[:,i].copy() for i in range(W.shape[1])]
    for s in L_:
        for k in DOBRA: a=ix[k+'_'+s]; p=ix[PAI[k+'_'+s]]; c=np.minimum(Wx[p],Wx[a]); nm.append('meia_'+k+'_'+s); pais['meia_'+k+'_'+s]=PAI[k+'_'+s]; Wx.append(2*c); Wx[p]-=c; Wx[a]-=c
    Wt=np.clip(np.stack(Wx,1),0,1); Wt/=Wt.sum(1,keepdims=True); JP={k:A(v,float) for k,v in P0.items()}; JN={k:A(v,float) for k,v in N0.items()}; R={}; K={}; cab=('mandibula','cabeca','orelha_E','orelha_D')
    for k in nomes:
        a=fim(k,P0,FIM0)-JP[k]; b=fim(k,N0,FIMN)-JN[k]; R[k]=(eixos(*f['cab3']) if 'cab3' in f else Rz(f.get('rola',{}).get('cabeca',0))) if k in cab else np.eye(3) if k=='caixa_toracica' else rot(a,b); K[k]=np.linalg.norm(b)/np.linalg.norm(a) if k.endswith(L_) and not k.startswith('orelha') else 1.
    for k,g in f.get('gira',{}).items(): R[k]=eixo(fim(k,N0,FIMN)-JN[k],g)@R[k] # desfaz a torção com que a pata foi esculpida
    R['caixa_toracica']=R['torax']; hP,hN=JP['cabeca'],JN['cabeca']
    for k in cab[1:0:-1]+cab[2:]+cab[:1]:
        if k!='cabeca' and (f.get('rola') or 'cab3' in f): JN[k]=R['cabeca']@(JP[k]-hP)+hN
    V=np.zeros_like(u)
    for i,k in enumerate(nm):
        w=Wt[:,[i]]
        if k.startswith('meia_'): b=k[5:]; Ra=R[PAI[b]]; Rb=R[b]; Rk=Ra@meia(Ra.T@Rb); p,q=JP[b],JN[b]; E=np.eye(3)
        else: Rk=R[k]; p,q=JP[k],JN[k]+A(f.get('ajuste',{}).get(k,(0,0,0)),float); d=fim(k,P0,FIM0)-JP[k]; d=d/np.linalg.norm(d); E=np.eye(3)+(K[k]-1)*np.outer(d,d)
        V+=w*(((u-p)@E.T)@Rk.T+q)
    if toc is not None and len(toc): # alisa a pele que ficou puxada em volta do corte
        M_=coo_matrix((np.ones(2*len(e)),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(N,N)).tocsr(); M=diags(1/np.maximum(np.asarray(M_.sum(1)).ravel(),1))@M_; g=np.zeros(N); g[toc]=1
        for _ in range(3): g=np.maximum(g,.72*(M_@g>0)*np.clip(M@g*3,0,1))
        for _ in range(26): V=V*(1-.6*g[:,None])+.6*g[:,None]*(M@V)
    if 'espelha' in f: V,F,inv,Wt=espelha(m,V,F,inv,Wt,nm,*f['espelha'])
    print(n,'escala dos ossos',{k:round(float(v),2) for k,v in K.items() if abs(v-1)>.12}); return m,V,F,inv,Wt,nm,pais,JN,f,FIMN

def exporta(n,arq,saida,tex_=2048):
    m,V,F,inv,W,nm,pais,JN,f,FIMN=monta(n,arq); idx={k:i for i,k in enumerate(nm)}
    for s in L_:
        for k in DOBRA: JN['meia_'+k+'_'+s]=JN[k+'_'+s]
    N=nrm(V,F); uv=m['UV'];
    if n=='lobo': from conserta import conserta; conserta(m,V,N,F,inv)
    key=np.c_[inv,np.round(uv*8192).astype(int)]; ku,first,ki=np.unique(key,axis=0,return_index=True,return_inverse=True); vi=ku[:,0]; idxs=ki.ravel()[m['F']]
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
