"""Kalawi: peixe de cardume modelado por codigo (nenhum GLB foi fornecido). Corpo por secoes, nadadeiras com raios, escamas pintadas
   e o mesmo esqueleto de 18 ossos do Mawsonia, para usar as mesmas animacoes."""
import io,os,numpy as np
from glbw import write; from PIL import Image,ImageFilter
from scipy.ndimage import gaussian_filter as gf
COMP=.60; rng=np.random.default_rng(5)
def sst(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
# ---------------------------------------------------------------- textura (512x512): corpo em cima, nadadeiras e olho embaixo
T=1024; HB=int(T*.60); u=(np.arange(T)+.5)/T; v=(np.arange(HB)+.5)/HB; U_,V_=np.meshgrid(u,v)   # u: 0 focinho -> 1 cauda; v: 0 dorso -> 1 ventre
def rgb(*c): return np.array(c,float)/255
def noise(h,w,s): n=gf(rng.standard_normal((h,w)),s,mode='wrap'); return n/n.std()
dorso,flanco,ouro,ventre=rgb(46,58,44),rgb(146,146,112),rgb(188,158,84),rgb(222,212,184)
w1=sst(.10,.42,V_+.03*noise(HB,T,30)); w2=sst(.55,.90,V_); C=dorso*(1-w1)[...,None]+flanco*w1[...,None]; C=C*(1-w2)[...,None]+ventre*w2[...,None]
g=np.exp(-((V_-.46)/.13)**2)*sst(.22,.5,U_); C=C*(1-.55*g)[...,None]+ouro*(.55*g)[...,None]
# escamas em fileiras alternadas, cada uma com borda escura e brilho
nx,ny=46,19; sx=U_*nx; sy=V_*ny; alt=np.zeros_like(U_); borda=np.zeros_like(U_)
for k in range(2):
    a=(sx+.5*k)%1-.5; b=(sy/1.0+.5*k)%1-.5; d=np.sqrt((a*1.05-.12)**2+(b*1.25)**2); m=np.clip(1-d/.62,0,1); alt=np.maximum(alt,m*(1+.02*k)); borda=np.maximum(borda,np.where(m>=alt-1e-6,m,0))
esc=sst(.235,.30,U_)*(1-sst(.94,1.,U_)); som=.70+.42*sst(.05,.55,alt); C*=(1-esc+esc*som)[...,None]
# linha lateral, manchas do dorso, faixa escura na base da cauda e opérculo
C*=(1-.42*np.exp(-((V_-.47-.03*np.sin(U_*3))/.012)**2)*sst(.24,.30,U_))[...,None]; ma=sst(.8,1.5,noise(HB,T,13))*(1-sst(.30,.55,V_))*esc; C*=(1-.5*ma)[...,None]
fx=np.exp(-((U_-.955)/.030)**2); C=C*(1-.75*fx)[...,None]+rgb(28,26,22)*(.75*fx)[...,None]
op=np.abs(np.hypot((U_-.105)/.13,(V_-.55)/.42)-1); C*=(1-.50*np.exp(-(op/.05)**2)*(U_>.12)*(V_>.18))[...,None]; ver=np.exp(-((U_-.255)/.022)**2-((V_-.42)/.09)**2); C=C*(1-.7*ver)[...,None]+rgb(150,52,30)*(.7*ver)[...,None]
bo=np.exp(-((V_-.60-.9*(U_-.0))/.022)**2)*(U_<.062); C*=(1-.7*bo)[...,None]; C*=(1+.05*noise(HB,T,2.0))[...,None]
tex=np.zeros((T,T,3)); tex[:HB]=C; hgt=np.zeros((T,T)); hgt[:HB]=alt*esc*.9
# nadadeiras: raios radiais, laranja-avermelhado com borda escura (u: base->ponta, v: ao longo da base)
F0,F1=HB+8,int(T*.88); hf=F1-F0; uf,vf=np.meshgrid((np.arange(T)+.5)/T,(np.arange(hf)+.5)/hf); raio=.5+.5*np.cos(vf*2*np.pi*13+1.2*np.sin(uf*3)); fc=rgb(122,96,52)*(1-sst(.05,.55,uf))[...,None]+rgb(188,82,38)*sst(.05,.55,uf)[...,None]; fc=fc*(1-.8*sst(.80,.98,uf))[...,None]+rgb(52,24,16)*(.8*sst(.80,.98,uf))[...,None]; fc*=(.72+.42*raio)[...,None]*(1+.05*noise(hf,T,3))[...,None]; tex[F0:F1]=fc; hgt[F0:F1]=raio*.35
# olho
E0=int(T*.90); yy,xx=np.mgrid[0:T-E0,0:T-E0]; r=np.hypot(xx-(T-E0)/2,yy-(T-E0)/2)/((T-E0)/2); ol=np.where((r<.42)[...,None],rgb(10,10,12),np.where((r<.80)[...,None],rgb(196,160,70)*(.8+.3*np.cos(r*20))[...,None],rgb(40,36,28))); tex[E0:,:T-E0]=ol; lt=np.hypot(xx-(T-E0)*.38,yy-(T-E0)*.36)<(T-E0)*.07; tex[E0:,:T-E0][lt]=1
tex=np.clip(tex,0,1); gy,gx=np.gradient(gf(hgt,1.1)); N=np.dstack([-gx*9,gy*9,np.ones_like(gx)]); N/=np.linalg.norm(N,axis=2,keepdims=True); mr=np.zeros((T,T,3)); mr[...,0]=1; mr[...,1]=.42; mr[:HB,:,1]=.34+.16*(1-hgt[:HB]); mr[F0:F1,:,1]=.55; mr[E0:,:,1]=.12
def img(a,s,q): b=io.BytesIO(); Image.fromarray((np.clip(a,0,1)*255).round().astype(np.uint8)).resize((s,s),Image.LANCZOS).save(b,'WEBP',quality=q,method=6); return b.getvalue()
# ---------------------------------------------------------------- malha (unidade = comprimento total 1; +Z frente)
P=[];UV=[];F=[];Wt=[]; B=['corpo','cabeca','mandibula','branquias']+['cauda_%02d'%i for i in range(1,9)]+['dorsal_1','dorsal_2','peitoral_E','peitoral_D','pelvica','anal']; ix={b:i for i,b in enumerate(B)}; zt=np.linspace(.06,-.46,9)
def espinha(z):
    w=np.zeros(len(B)); seq=['cauda_%02d'%i for i in range(8,0,-1)]+['corpo','cabeca']; bd=np.r_[zt[1:8][::-1],.06,.24]; hw=np.r_[np.full(8,.032),.05][:9]; up=np.r_[1,sst(bd-hw,bd+hw,z),0]
    for k,nm in enumerate(seq): w[ix[nm]]=up[k]-up[k+1]
    return w
def add(p,uv,w): P.append(p);UV.append(uv);Wt.append(w); return len(P)-1
S=[(.500,.012,.010,-.012),(.490,.030,.020,-.010),(.465,.050,.030,-.006),(.430,.072,.040,.000),(.385,.095,.050,.004),(.330,.118,.058,.006),(.270,.137,.064,.006),(.200,.150,.067,.005),(.120,.154,.067,.004),(.040,.150,.064,.003),(-.040,.138,.058,.003),(-.120,.119,.049,.003),(-.190,.096,.039,.004),(-.250,.073,.029,.005),(-.300,.054,.021,.006),(-.340,.045,.015,.006),(-.370,.046,.009,.006)]
S=np.array(S); zz=np.r_[np.linspace(.5,.38,6)[:-1],np.linspace(.38,-.37,19)]; prof=lambda z,k:np.interp(-z,-S[:,0],S[:,k]); K=16; ring=[]
for z in zz:
    h,w_,y0=[prof(z,k) for k in (1,2,3)]; R=[]; uu=(.5-z)/.87
    for a in range(K+1):   # costura no dorso; os dois lados usam a mesma metade da textura
        t=2*np.pi*a/K; c,s=np.cos(t),np.sin(t); y=y0+h*(np.sign(c)*abs(c)**.92)*(1.0 if c>0 else .92); x=w_*np.sign(s)*abs(s)**(1.05); vv=min(t,2*np.pi-t)/np.pi; wv=espinha(z)
        if z>.36 and c<-.25: j=sst(.36,.44,z)*sst(-.25,-.6,c)*.8; wv=wv*(1-j); wv[ix['mandibula']]+=j
        gb=.6*np.exp(-((z-.25)/.05)**2)*sst(.5,.9,abs(s)); wv=wv*(1-gb); wv[ix['branquias']]+=gb
        R.append(add([x,y,z],[uu,vv*.594+.003],wv))
    ring.append(R)
for i in range(len(ring)-1):
    for a in range(K): p,q,r_,s_=ring[i][a],ring[i][a+1],ring[i+1][a],ring[i+1][a+1]; F+=[[p,r_,q],[q,r_,s_]]
for R,z,inv in ((ring[0],.503,0),(ring[-1],-.372,1)):
    c=add([0,prof(z,3),z],[(.5-z)/.87 if inv else .001,.3],espinha(z)); 
    for a in range(K): F.append([c,R[a],R[a+1]] if not inv else [c,R[a+1],R[a]])
def nadadeira(nome,base,ponta,nu,nv,curva=0.,recorte=None,frac=.7,lado=0):
    """grade entre a linha da base e a linha da ponta (polilinhas de mesmo parametro)"""
    b=np.array(base,float); p=np.array(ponta,float); g=[]; pb=lambda t,L:np.array([np.interp(t*(len(L)-1),range(len(L)),L[:,k]) for k in range(3)])
    for i in range(nu+1):
        s=i/nu; l=[]
        for j in range(nv+1):
            t=j/nv; q=pb(t,b)*(1-s)+pb(t,p)*s; q=q+np.array([curva*np.sin(np.pi*s*.5)*s*lado,0,0]); 
            if recorte: q=pb(t,b)+(q-pb(t,b))*recorte(t,s)
            w=espinha(max(q[2],-.46)); m=1. if nome else 0
            if nome: k=sst(.0,.35,s)*.95+.0; w=w*(1-k); w[ix[nome]]+=k
            l.append(add(q.tolist(),[.02+.96*s,(F0+4+(hf-8)*(t*frac))/T],w))
        g.append(l)
    for i in range(nu):
        for j in range(nv): a,b_,c_,d_=g[i][j],g[i][j+1],g[i+1][j],g[i+1][j+1]; F.extend([[a,c_,b_],[b_,c_,d_]])
yT=lambda z:prof(z,3)+prof(z,1)*.985; yB=lambda z:prof(z,3)-prof(z,1)*.90
nadadeira('dorsal_1',[[0,yT(z),z] for z in (.10,.04,-.02,-.08)],[[0,yT(.06)+.125,.030],[0,yT(0)+.120,-.045],[0,yT(-.05)+.080,-.105],[0,yT(-.08)+.035,-.135]],4,6)
nadadeira('dorsal_2',[[0,yT(z),z] for z in (-.215,-.245)],[[0,yT(-.22)+.040,-.262],[0,yT(-.25)+.026,-.288]],2,2)
nadadeira('anal',[[0,yB(z),z] for z in (-.10,-.16,-.22,-.27)],[[0,yB(-.12)-.090,-.185],[0,yB(-.17)-.066,-.232],[0,yB(-.22)-.040,-.272],[0,yB(-.27)-.020,-.300]],3,5)
nadadeira('pelvica',[[0,yB(z),z] for z in (.055,.02)],[[0,yB(.05)-.082,-.028],[0,yB(.02)-.046,-.052]],3,3)
for sd,n in ((1,'peitoral_E'),(-1,'peitoral_D')): x=prof(.20,2); nadadeira(n,[[sd*x*.92,-.045,.215],[sd*x*.90,-.075,.200]],[[sd*(x+.055),-.062,.075],[sd*(x+.040),-.105,.098]],3,3,.0,lado=sd)
# caudal bifurcada
nadadeira(None,[[0,.006+t,-.362] for t in (.044,.022,.0,-.022,-.044)],[[0,.150,-.500],[0,.088,-.462],[0,.006,-.420],[0,-.076,-.462],[0,-.138,-.500]],5,12)
# olhos
for sd in (1,-1):
    c=np.array([sd*prof(.375,2)*.93,.030,.375]); r=.0165; top=add((c+[sd*r*.75,0,0]).tolist(),[(T-E0)/2/T,(E0+(T-E0)/2)/T],espinha(.4)); R=[]
    for a in range(12): t=2*np.pi*a/12; R.append(add((c+[sd*r*.10,np.cos(t)*r,np.sin(t)*r]).tolist(),[((T-E0)/2*(1+.96*np.sin(t)))/T,(E0+(T-E0)/2*(1-.96*np.cos(t)))/T],espinha(.4)))
    for a in range(12): F.append([top,R[a],R[(a+1)%12]] if sd<0 else [top,R[(a+1)%12],R[a]])
P=np.array(P);F=np.array(F);UV=np.array(UV);W=np.array(Wt); W/=W.sum(1,keepdims=True)
# normais: soldadas por posicao no corpo
key=np.unique(np.round(P,6),axis=0,return_inverse=True)[1].ravel(); fn=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]); cen=P[F].mean(1); Nn=np.zeros((key.max()+1,3)); [np.add.at(Nn,key[F[:,i]],fn) for i in range(3)]; Nn=Nn[key]; Nn/=np.linalg.norm(Nn,axis=1,keepdims=True)+1e-12
o=np.argsort(-W,1)[:,:4]; w=np.take_along_axis(W,o,1); w[w<.01]=0; w/=w.sum(1,keepdims=True); q=np.round(w*255).astype(int); q[:,0]+=255-q.sum(1); J=np.where(q>0,o,0).astype(np.uint8)
pos={'corpo':(0,0,.10),'cabeca':(0,0,.24),'mandibula':(0,-.02,.36),'branquias':(0,-.01,.26),'dorsal_1':(0,yT(.02)-.01,.05),'dorsal_2':(0,yT(-.22)-.005,-.22),'peitoral_E':(.058,-.055,.205),'peitoral_D':(-.058,-.055,.205),'pelvica':(0,yB(.04)+.01,.04),'anal':(0,yB(-.15)+.01,-.15)}; pai={'cabeca':'corpo','mandibula':'cabeca','branquias':'cabeca','dorsal_1':'corpo','dorsal_2':'cauda_04','peitoral_E':'corpo','peitoral_D':'corpo','pelvica':'corpo','anal':'cauda_03'}
for i in range(8): pos[f'cauda_{i+1:02d}']=(0,0,zt[i]); pai[f'cauda_{i+1:02d}']=f'cauda_{i:02d}' if i else 'corpo'
nodes=[];ibm=[]
for b in B: p=np.array(pos[b],float); d=p-(np.array(pos[pai[b]]) if b in pai else 0); nodes.append(dict(name=b,translation=(d*COMP).round(6).tolist())); I=np.eye(4); I[3,:3]=-p*COMP; ibm.append(I.ravel())
for b in pai: nodes[ix[pai[b]]].setdefault('children',[]).append(ix[b])
nodes[0]['extras']=dict(nome='kalawi',escala=COMP,comprimento=COMP,altura_eixo=0.,ventre=.14*COMP,dorso=.15*COMP,focinho=[0,0,.5*COMP],boca_repouso=0,altura=.4*COMP); nodes.append(dict(name='nivel1',mesh=0,skin=0)); os.makedirs('out',exist_ok=True)
write('out/kalawi.glb',[dict(attrs=dict(POSITION=(P*COMP).astype(np.float32),NORMAL=Nn.astype(np.float32),TEXCOORD_0=UV.astype(np.float32),JOINTS_0=J,WEIGHTS_0=q.astype(np.uint8)),idx=F,material=0)],nodes=dict(nodes=nodes,roots=[0,len(nodes)-1]),skin=dict(joints=list(range(len(B))),ibm=np.array(ibm)),images=[(img(tex,512,88),'image/webp','cor'),(img(N*.5+.5,512,88),'image/webp','normal'),(img(mr,256,80),'image/webp','rugosidade')],materials=[dict(name='pele',doubleSided=True,pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),metallicRoughnessTexture=dict(index=2),metallicFactor=0,roughnessFactor=1),normalTexture=dict(index=1))])
print('kalawi tris',len(F),'verts',len(P),'KB',os.path.getsize('out/kalawi.glb')//1024)
