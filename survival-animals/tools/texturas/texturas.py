"""Texturas procedurais do cenario (nenhum arquivo externo). Uso: python3 texturas.py <pasta_saida> [nome...]"""
import sys,os,math,numpy as np
from PIL import Image,ImageDraw,ImageFilter
from multiprocessing import Pool
from scipy.ndimage import uniform_filter,map_coordinates
OUT=sys.argv[1] if len(sys.argv)>1 else '.'
def spec(n,beta,seed,lo=1,hi=None):
    r=np.random.default_rng(seed); f=np.fft.fftfreq(n)*n; k=np.hypot(*np.meshgrid(f,f)); k[0,0]=1; a=k**(-beta/2); a[k<lo]=0
    if hi: a[k>hi]=0
    x=np.real(np.fft.ifft2(np.fft.fft2(r.normal(size=(n,n)))*a)); x-=x.mean(); return x/x.std()
def u01(x,s=2.2): return np.clip(x/(2*s)+.5,0,1)
def worley(n,cells,seed):
    r=np.random.default_rng(seed); P=r.random((cells*cells,2)); gi=np.stack(np.meshgrid(np.arange(cells),np.arange(cells),indexing='ij'),-1).reshape(-1,2); P=(gi+P)/cells
    from scipy.spatial import cKDTree
    Q=np.concatenate([P+[a,b] for a in(-1,0,1) for b in(-1,0,1)]); g=(np.arange(n)+.5)/n; X=np.stack(np.meshgrid(g,g,indexing='ij'),-1).reshape(-1,2); d=cKDTree(Q).query(X,2)[0]*cells; return d[:,0].reshape(n,n),d[:,1].reshape(n,n)
def entorta(a,seed,amp):
    n=len(a); y,x=np.mgrid[0:n,0:n].astype(float); dx=spec(n,2.6,seed,2,60)*amp; dy=spec(n,2.6,seed+1,2,60)*amp; return map_coordinates(a,[y+dy,x+dx],order=1,mode='grid-wrap')
def terra_base(seed,c0,c1):
    n=512; return mix(c0,c1,u01(spec(n,2.2,seed))[...,None])
def normal(h,s): 
    dx=(np.roll(h,-1,1)-np.roll(h,1,1))*s; dy=(np.roll(h,-1,0)-np.roll(h,1,0))*s; z=np.ones_like(h); l=np.sqrt(dx*dx+dy*dy+1); return np.stack([-dx/l,dy/l,z/l],-1)
def enc(n): return np.clip((n*.5+.5)*255,0,255).astype(np.uint8)
def save(a,n,q=86): 
    im=a if isinstance(a,Image.Image) else Image.fromarray(np.clip(a,0,255).astype(np.uint8)); im.save(f'{OUT}/{n}.webp',quality=q,method=6); print(n,im.size,os.path.getsize(f'{OUT}/{n}.webp')//1024,'KB',flush=True)
def mix(a,b,t): return np.asarray(a)*(1-t)+np.asarray(b)*t
def wrap_draw(S,n,fn):
    """desenha carimbos com repeticao nas bordas"""
    im=Image.new('RGB',(S,S)); hm=Image.new('L',(S,S)); d=ImageDraw.Draw(im); dh=ImageDraw.Draw(hm)
    for i in range(n):
        for pts,col,h in fn(i):
            p=np.asarray(pts,float); mn,mx=p.min(0),p.max(0)
            for ox in ((0,S) if mn[0]<0 else (0,-S) if mx[0]>=S else (0,)):
                for oy in ((0,S) if mn[1]<0 else (0,-S) if mx[1]>=S else (0,)): q=[(a+ox,b+oy) for a,b in p]; d.polygon(q,fill=col); dh.polygon(q,fill=h)
    return im,hm
def tint(a,m,amt): return a*(1+amt*m[...,None])
def grama():
    S=1024; r=np.random.default_rng(3); N=15000
    def f(i):
        t=i/N; x,y=r.random(2)*S; a=r.random()*2*math.pi; L=(14+r.random()*46)*(1.1-.4*t); w=1.6+r.random()*2.4; bx=(r.random()-.5)*L*.6; c,s=math.cos(a),math.sin(a); dry=r.random()<.30; g=.32+.78*t*(.75+.5*r.random())
        col=np.array([142,126,74] if dry else [82,98,42])*g*(.85+.3*r.random(3)); m=(x+c*L*.5-s*bx*.5,y+s*L*.5+c*bx*.5); e=(x+c*L-s*bx*1.4,y+s*L+c*bx*1.4); return [([(x-s*w,y+c*w),(m[0]-s*w*.8,m[1]+c*w*.8),e,(m[0]+s*w*.8,m[1]-c*w*.8),(x+s*w,y-c*w)],tuple(int(min(255,v)) for v in col),int(40+200*t))]
    im,h=wrap_draw(S,N,f); a=np.asarray(im.resize((512,512),Image.LANCZOS)).astype(float); hh=np.asarray(h.resize((512,512),Image.LANCZOS))/255.; k=np.clip(hh*7,0,1)[...,None]; a=a*k+terra_base(17,[40,34,22],[70,58,38])*(1-k); a=mix(a,a.mean(-1,keepdims=True)*[1.03,1.0,.80],.35); a=tint(a,spec(512,2.6,5,1,24),.10); save(a,'grama'); return normal(np.asarray(Image.fromarray((hh*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.8)))/255.,2.4)
def folhas():
    S=1024; r=np.random.default_rng(8); N=2600; pal=np.array([[116,84,48],[92,66,40],[138,104,60],[74,54,36],[124,96,66],[100,92,48],[150,112,58]])
    def f(i):
        t=i/N; x,y=r.random(2)*S; a=r.random()*2*math.pi; c,s=math.cos(a),math.sin(a); g=.35+.75*t; 
        if r.random()<.10: L=60+r.random()*120; w=1.5+r.random()*3; col=tuple(int(v*g) for v in (112,92,70)); return [([(x-s*w,y+c*w),(x+c*L-s*w*.5,y+s*L+c*w*.5),(x+c*L+s*w*.5,y+s*L-c*w*.5),(x+s*w,y-c*w)],col,int(60+190*t))]
        L=20+r.random()*34; W=L*(.20+.14*r.random()); col=pal[r.integers(len(pal))]*g*(.8+.4*r.random()); P=lambda u,v:(x+c*u-s*v,y+s*u+c*v); up=[P(L*q,W*math.sin(math.pi*q**.8)) for q in np.linspace(0,1,8)]; dn=[P(L*q,-W*math.sin(math.pi*q**.8)) for q in np.linspace(1,0,8)]
        h=int(40+200*t); sh=.82+.12*r.random(); return [([(a_+3,b_+4) for a_,b_ in up+dn],tuple(int(v*.42) for v in col),max(0,h-20)),(up+[P(0,0)],tuple(int(min(255,v)) for v in col),h),(dn+[P(L,0)],tuple(int(min(255,v*sh)) for v in col),h-8),([P(0,.6),P(L,.4),P(L,-.4),P(0,-.6)],tuple(int(min(255,v*1.2)) for v in col),h)]
    im,h=wrap_draw(S,N,f); a=np.asarray(im.resize((512,512),Image.LANCZOS)).astype(float); hh=np.asarray(h.resize((512,512),Image.LANCZOS))/255.; k=np.clip(hh*7,0,1)[...,None]; a=a*k+terra_base(18,[42,32,22],[78,60,40])*(1-k); a=mix(a,a.mean(-1,keepdims=True)*[1.06,1.0,.86],.30); a=tint(a,spec(512,2.4,15,1,24),.12); save(a,'folhas'); return normal(hh,1.8)
def areia():
    n=512; r=np.random.default_rng(4); f=spec(n,2.2,21); g=spec(n,.6,22); y,x=np.mgrid[0:n,0:n]/n; w=spec(n,3.2,23,1,8)*.035; rip=np.sin(2*np.pi*(9*(y+w)+2*(x+w*.7))); rip=np.sign(rip)*np.abs(rip)**.8; h=.24*rip+.34*f*.5+.10*g
    base=mix([176,150,108],[206,184,142],u01(.5*rip+.8*f)[...,None]); a=base*(1+.055*g[...,None]+.035*r.normal(size=(n,n,1))); 
    F1,_=worley(n,26,5); sel=worley(n,26,5)[0]; peb=np.clip(1-F1/.16,0,1)*(spec(n,1.5,44)>1.1); a=mix(a,np.array([120,108,92])*(1+.1*g[...,None]),(peb>0.05)[...,None]*.8); save(a,'areia'); return normal(h+peb*1.1,.9)
def lama():
    n=512; f=spec(n,2.5,31); g=spec(n,1.2,32); F1,F2=worley(n,9,33); e=np.clip((F2-F1)/.07,0,1)**.6; e=entorta(e,81,9); crack=.55*(1-e)*np.clip(u01(spec(n,2.5,35,1,6))*1.8-.45,0,1); h=.55*f+.16*g-1.3*crack
    a=mix([64,48,33],[112,90,64],u01(.8*f+.45*g)[...,None]); a*=(1-.55*crack[...,None]); a*=1+.05*g[...,None]; wet=u01(-spec(n,2.8,36,1,10)); a=mix(a,a*.62,(wet**3)[...,None]); save(a,'lama'); return normal(h,.85)
def pedra():
    n=512; f=spec(n,2.1,41); g=spec(n,1.1,42); F1,F2=worley(n,5,43); cr=entorta(np.clip(1-(F2-F1)/.045,0,1),83,16)*.6; li=np.clip(spec(n,2.3,45)*1.2-1.0,0,1); a=mix([84,80,74],[146,138,126],u01(.9*f+.35*g)[...,None]); a*=(1-.45*cr[...,None]); a=mix(a,[108,112,78],(li*.7)[...,None]); mo=np.clip(spec(n,2.6,47)*1.3-1.1,0,1); a=mix(a,[62,72,34],(mo*.75)[...,None]); a*=1+.06*g[...,None]; save(a,'pedra')
def agua():
    n=512; r=np.random.default_rng(6); y,x=np.mgrid[0:n,0:n]/n; h=np.zeros((n,n))
    for i in range(90):
        k=2+22*r.random()**1.7; a=r.normal(.6,.95); kx,ky=round(k*math.cos(a)),round(k*math.sin(a)); kk=math.hypot(kx,ky); 
        if kk<1: continue
        p=2*np.pi*(kx*x+ky*y)+r.random()*6.28; h+=(np.exp(np.sin(p)-1)*1.6-.6)*kk**-1.25
    h+=.05*spec(n,2.6,61,6,90); N=normal(h,8.5); save(enc(N),'agua_n',90)
def ruido():
    n=256; a=u01(spec(n,2.6,71)); F1,F2=worley(n,7,72); c=np.clip(1-(F2-F1)*1.25,0,1)**3.2; F1b,F2b=worley(n,11,73); c2=np.clip(1-(F2b-F1b)*1.3,0,1)**3.2; b=u01(spec(n,1.0,74)); save(np.stack([a,np.clip(c*.75+c2*.45,0,1),b],-1)*255,'ruido',92)
# ------------------------------------------------ atlas de vegetacao
C=1024
class Cel:
    def __init__(s,seed): s.im=Image.new('RGBA',(C,C),(0,0,0,0)); s.d=ImageDraw.Draw(s.im); s.r=np.random.default_rng(seed)
    def leaf(s,x,y,a,L,W,col,bend=0,vein=True,sp=.85,shade=.80,lobes=0):
        """folha com nervura, duas metades sombreadas e curvatura"""
        q=np.linspace(0,1,12); th=a+bend*q; cx=np.r_[0,np.cumsum(np.cos((th[1:]+th[:-1])/2))]*L/11+x; cy=np.r_[0,np.cumsum(np.sin((th[1:]+th[:-1])/2))]*L/11+y; w=W*np.sin(np.pi*q**sp)**.9; nx,ny=-np.sin(th),np.cos(th); up=list(zip(cx+nx*w,cy+ny*w)); dn=list(zip(cx-nx*w,cy-ny*w)); mid=list(zip(cx,cy)); f=lambda k:tuple(int(max(0,min(255,v*k))) for v in col)+(255,)
        s.d.polygon(up+mid[::-1],fill=f(1.0)); s.d.polygon(dn+mid[::-1],fill=f(shade))
        if vein:
            s.d.line(mid,fill=f(1.28),width=max(1,int(W*.10)))
            if W>14:
                for k in range(2,10): 
                    for sg in(1,-1): s.d.line([mid[k],(cx[min(11,k+2)]+sg*nx[k]*w[k]*.85,cy[min(11,k+2)]+sg*ny[k]*w[k]*.85)],fill=f(1.12 if sg>0 else .92),width=max(1,int(W*.035)))
    def twig(s,p,w0,w1,col=(88,70,48)):
        for i in range(len(p)-1): t=i/(len(p)-1); s.d.line([p[i],p[i+1]],fill=col+(255,),width=max(1,int(w0*(1-t)+w1*t)))
def ramos(c,n,spread,depth=0):
    """gera galhos a partir da base central da celula"""
    r=c.r; B=[]
    for i in range(n):
        a=-math.pi/2+spread*((i+.5)/n*2-1)+r.normal()*.10; x,y=C/2+r.normal()*8,C-6; p=[(x,y)]; L=C*(.62+.30*r.random())*(1-.22*abs(a+math.pi/2)); cur=r.normal()*.5
        for k in range(16): a+=cur/16; x+=math.cos(a)*L/16; y+=math.sin(a)*L/16; p.append((min(C-20,max(20,x)),max(20,y)))
        B.append(p)
    return B
def cl_folhosa(seed,cols,nb,sp,L,W,per,bend=.4,flor=None,dens=1.):
    c=Cel(seed); r=c.r; B=ramos(c,nb,sp); 
    for p in B: c.twig(p,11,3)
    items=[]
    for p in B:
        for k in range(3,len(p)):
            for j in range(per):
                if r.random()>dens: continue
                t=k/len(p); q=r.random(); x=p[k-1][0]*(1-q)+p[k][0]*q; y=p[k-1][1]*(1-q)+p[k][1]*q; a0=math.atan2(p[k][1]-p[k-1][1],p[k][0]-p[k-1][0]); items.append((r.random(),x,y,a0+(1 if j%2 else -1)*(.5+r.random()*.9)*(1.25-.6*t)))
    items.sort(); n=len(items)
    for i,(z,x,y,a) in enumerate(items):
        t=i/n; s=.75+.5*r.random(); e=L*s
        ex,ey=x+math.cos(a)*e,y+math.sin(a)*e
        if not(8<ex<C-8 and 8<ey<C-4): continue
        if flor and r.random()<flor[1]: 
            col=np.array(flor[0][r.integers(len(flor[0]))])*(.58+.5*t)*(.9+.2*r.random()); 
            for m in range(5): c.leaf(x,y,a+m*1.2566+r.normal()*.2,L*.40*s,L*.17*s,col,.2,False,.7)
            continue
        col=np.array(cols[r.integers(len(cols))])*(.42+.72*t)*(.88+.24*r.random()); c.leaf(x,y,a,e,W*s,col,r.normal()*bend)
    return c.im
def carnauba(seed):  # folha em leque
    c=Cel(seed); r=c.r; cx,cy=C/2,C*.60; c.twig([(C/2,C-4),(C/2,cy)],20,16,(112,116,70)); n=46
    for o in (0,1):
        for i in range(n):
            t=(i+.5*o)/(n-1); a=-math.pi/2+(t-.5)*4.75; L=C*.47*(.86+.10*math.cos((t-.5)*3))*(1-.03*r.random()); col=np.array([104,118,66])*(.62+.34*o)*(.88+.24*r.random()); c.leaf(cx,cy,a,L,13,col,r.normal()*.10,True,1.25,.70)
    return c.im
def pena(seed):  # fronde pinada (acuri)
    c=Cel(seed); r=c.r; p=[(C/2+math.sin(k/20*1.0)*30,C-4-(C-60)*k/20) for k in range(21)]
    for sg in (1,-1):
        for i in range(58):
            t=i/57; k=t*19.5+.3; j=int(k); f=k-j; x=p[j][0]*(1-f)+p[j+1][0]*f; y=p[j][1]*(1-f)+p[j+1][1]*f; L=C*.45*math.sin(math.pi*(.12+.80*t))**.7; a=-math.pi/2+sg*(1.28-.62*t)+r.normal()*.05; col=np.array([74,96,40])*(.70+.42*r.random())*(1.05 if sg>0 else .84); c.leaf(x,y,a,L,11,col,sg*(.30+.25*r.random()),True,1.2,.76)
    c.twig(p,15,4,(120,124,66)); return c.im
def embauba(seed):
    c=Cel(seed); r=c.r
    for (cx,cy,R,g) in ((C*.30,C*.62,.27,.66),(C*.72,C*.60,.27,.74),(C*.50,C*.30,.29,1.0),(C*.5,C*.68,.24,.86)):
        c.twig([(C/2,C-4),((C/2+cx)/2,(C+cy)/2+20),(cx,cy)],12,8,(120,104,70)); n=9
        for i in range(n):
            a=-math.pi/2+(i-(n-1)/2)*.66; L=C*R*(1-.10*abs(i-4)/4); col=np.array([88,108,56])*g*(.86+.26*r.random()); c.leaf(cx,cy,a,L,C*R*.155,col,r.normal()*.12,True,1.5,.80)
        c.d.ellipse([cx-7,cy-7,cx+7,cy+7],fill=(140,140,84,255))
    return c.im
def capim(seed,cols,n,hmin,hmax,w,sp,espiga=0):
    c=Cel(seed); r=c.r
    for i in range(n):
        t=i/n; x=C/2+r.normal()*C*sp; x=min(C*.92,max(C*.08,x)); L=C*(hmin+(hmax-hmin)*r.random()); a=-math.pi/2+(x-C/2)/C*.9+r.normal()*.13; b=(a+math.pi/2)*1.5+r.normal()*.38; col=np.array(cols[r.integers(len(cols))])*(.45+.65*t)*(.88+.24*r.random()); ex=x+math.cos(a+b*.5)*L
        if not 12<ex<C-12: continue
        c.leaf(x,C+4,a,L,w*(.7+.6*r.random()),col,b,True,.45,.80)
        if espiga and r.random()<espiga: 
            xx,yy=x+math.cos(a)*L*.93,C+math.sin(a)*L*.93
            for k in range(26): q=k/26; c.leaf(xx+r.normal()*4,yy-q*L*.16+10,-math.pi/2+r.normal()*.5,26,4,np.array([176,156,104])*(.7+.4*r.random()),0,False)
    return c.im
def taboa(seed):
    c=Cel(seed); r=c.r; base=capim(seed+1,[(96,112,54),(78,98,46),(130,124,70)],60,.55,.93,13,.13); c.im.alpha_composite(base); c.d=ImageDraw.Draw(c.im)
    for i in range(6): x=C/2+(i-2.5)*62+r.normal()*14; h=C*(.72+.2*r.random()); xx=x+r.normal()*26; c.d.line([(x,C),(xx,C-h)],fill=(132,124,74,255),width=7); y0=C-h; c.d.rounded_rectangle([xx-15,y0+40,xx+15,y0+190],14,fill=(84,54,32,255)); c.d.rounded_rectangle([xx-15,y0+40,xx-3,y0+190],8,fill=(112,76,46,255)); c.d.line([(xx,y0),(xx,y0+44)],fill=(150,130,84,255),width=5)
    return c.im
def samambaia(seed):
    c=Cel(seed); r=c.r
    for f in range(11):
        a=-math.pi/2+(f-5)*.27+r.normal()*.05; L=C*(.50+.36*r.random())*(1-.03*abs(f-5)); b=(f-5)*.12+r.normal()*.15; x,y=C/2,C-6; g=.55+.5*r.random(); p=[(x,y)]
        for k in range(26): a+=b/26; x+=math.cos(a)*L/26; y+=math.sin(a)*L/26; p.append((x,y))
        for k in range(3,26):
            t=k/26; l=C*.105*math.sin(math.pi*min(1,t*.92+.10))**.8*(1.15-.35*t); aa=math.atan2(p[k+1][1]-p[k][1],p[k+1][0]-p[k][0])
            for sg in(1,-1): c.leaf(p[k][0],p[k][1],aa+sg*1.12,l,9,np.array([78,104,44])*g*(1.0 if sg>0 else .82)*(.9+.2*r.random()),sg*-.25,False,.8)
        c.twig(p,5,2,(104,100,54))
    return c.im
def aguape(seed):
    c=Cel(seed); r=c.r; it=sorted([(r.random()*.9+.1*i/30,i) for i in range(30)])
    for j,(z,i) in enumerate(it):
        t=j/30; a=-math.pi/2+r.normal()*.62; L=C*(.30+.34*r.random()); x0=C/2+r.normal()*70; x,y=x0+math.cos(a)*L,C-10+math.sin(a)*L*.95; col=np.array([84,122,46])*(.48+.62*t)*(.9+.2*r.random()); c.d.line([(x0,C-4),(x,y)],fill=tuple(int(v*.9) for v in col)+(255,),width=17); R=C*(.085+.035*r.random()); q=np.linspace(0,2*np.pi,26); tl=r.normal()*.5; px_=x+np.cos(q)*R*(1+.08*np.cos(2*q)); py=y-R*.4+np.sin(q)*R*.86; c.d.polygon(list(zip(px_,py)),fill=tuple(int(min(255,v)) for v in col)+(255,)); 
        for k in range(-3,4): c.d.arc([x-R*(.2+.26*abs(k)),y-R*1.15,x+R*(.2+.26*abs(k)),y+R*.45],90 if k>0 else 180,270 if k<0 else 270,fill=tuple(int(min(255,v*1.17)) for v in col)+(255,),width=3)
    for s_ in range(3):
        x=C/2+(s_-1)*150+r.normal()*25; y=C*(.20+.06*r.random()); c.d.line([(C/2+(s_-1)*70,C-90),(x,y+110)],fill=(96,120,58,255),width=11)
        for k in range(20): a=r.random()*6.28; q=r.random(); xx,yy=x+math.cos(a)*30*q,y+100*r.random(); 
        for k in range(13):
            xx,yy=x+r.normal()*24,y+k*10; g=.78+.3*r.random()
            for m in range(6): c.leaf(xx,yy,m*1.047+r.random(),42,13,np.array([172,146,204])*g,.1,False,.7)
            c.d.ellipse([xx-6,yy-9,xx+6,yy+3],fill=(222,196,92,255))
    return c.im
def vitoria(seed):
    c=Cel(seed); r=c.r; R=C*.47; q=np.linspace(.10,2*np.pi-.10,120); m=C/2
    c.d.polygon([(m,m)]+[(m+math.cos(a)*R*(1+.008*math.sin(a*19)),m+math.sin(a)*R) for a in q],fill=(120,72,58,255)); c.d.polygon([(m,m)]+[(m+math.cos(a)*R*.955,m+math.sin(a)*R*.955) for a in q],fill=(92,120,50,255))
    for k in range(26):
        a=.10+(2*math.pi-.2)*(k+.5)/26; p=[(m,m),(m+math.cos(a)*R*.55,m+math.sin(a)*R*.55)]; c.d.line(p,fill=(124,148,72,255),width=7)
        for s_ in(-.07,.07): c.d.line([p[1],(m+math.cos(a+s_)*R*.93,m+math.sin(a+s_)*R*.93)],fill=(118,142,68,255),width=4)
    for f in np.linspace(.15,.92,8): c.d.arc([m-R*f,m-R*f,m+R*f,m+R*f],6,354,fill=(104,132,58,255),width=3)
    a=np.asarray(c.im).astype(float); n=spec(C,2.2,seed); a[...,:3]*=(1+.09*n)[...,None]; return Image.fromarray(np.clip(a,0,255).astype(np.uint8),'RGBA')
def casca(seed,c0,c1,rough,moss):
    n=C; f=spec(n,2.2,seed); r=np.random.default_rng(seed); g=np.fft.ifft2(np.fft.fft2(r.normal(size=(n,n)))*(lambda fx,fy:1/(1+(fx*1.0)**2/9+(fy*5.0)**2/9)**.95)(*np.meshgrid(np.fft.fftfreq(n)*n/4,np.fft.fftfreq(n)*n/4))).real; g/=g.std(); h=rough*g+.35*f; a=mix(c0,c1,u01(h,1.9)[...,None]); a*=(1-.42*np.clip(-g-.7,0,1)*rough)[...,None]
    m=np.clip(spec(n,2.7,seed+1)*1.1-.7,0,1)*moss; a=mix(a,[78,88,44],m[...,None]*.75); li=np.clip(spec(n,2.0,seed+2)*1.4-1.7,0,1); a=mix(a,[172,172,152],li[...,None]*.6); return Image.fromarray(np.dstack([np.clip(a,0,255),np.full((n,n),255)]).astype(np.uint8),'RGBA')
def cacto(seed): # pele de mandacaru: gomos verticais com tufos de espinhos
    r=np.random.default_rng(seed); n=C; y,x=np.mgrid[0:n,0:n]/n; f=spec(n,2.2,seed); g=spec(n,1.0,seed+1); w=x+.006*f; k=np.abs(((w*8)%1)*2-1); a=mix([48,72,38],[122,150,78],(k**.8)[...,None]); a*=(1+.05*f[...,None]+.03*g[...,None]); a=mix(a,[140,132,92],(np.clip(spec(n,2.0,seed+2)*1.2-1.4,0,1)*.6)[...,None]); im=Image.fromarray(np.dstack([np.clip(a,0,255),np.full((n,n),255)]).astype(np.uint8),'RGBA'); d=ImageDraw.Draw(im)
    for i in range(8):
        for j in range(22):
            cx=(i+.0)/8*n+(n/16 if False else 0); cx=(i+.5)/8*n-n/16; cy=(j+.5*(i%2)+.3)/22*n
            for m in range(9): t=r.random()*6.28; L=10+r.random()*17; d.line([(cx,cy),(cx+math.cos(t)*L,cy+math.sin(t)*L)],fill=(226,214,178,255),width=2)
            d.ellipse([cx-5,cy-5,cx+5,cy+5],fill=(196,178,136,255))
    return im
def galhos(seed): # arbusto de caatinga: quase só galhos cinzentos, poucas folhas
    c=Cel(seed); r=c.r
    def ramo(x,y,a,L,w,n):
        p=[(x,y)]; cur=r.normal()*.5
        for k in range(8): a+=cur/8+r.normal()*.07; x+=math.cos(a)*L/8; y+=math.sin(a)*L/8; x=min(C-14,max(14,x)); y=max(14,min(C-4,y)); p.append((x,y))
        g=.75+.4*r.random(); c.twig(p,w,max(1.5,w*.45),tuple(int(v*g) for v in (168,152,132)))
        if n>0:
            for _ in range(3): j=int(r.integers(2,8)); ramo(p[j][0],p[j][1],a+r.normal()*.8,L*.60,w*.52,n-1)
        elif r.random()<.42:
            for _ in range(3): c.leaf(p[-1][0],p[-1][1],a+r.normal()*1.1,24+r.random()*14,8,np.array([134,130,74])*(.7+.5*r.random()),.2,False)
    for i in range(8): ramo(C/2+r.normal()*34,C-6,-math.pi/2+(i-3.5)*.27+r.normal()*.08,C*(.46+.18*r.random()),15,3)
    return c.im
def salsa(seed): # salsa-da-praia: folhas arredondadas e flores lilases, vista de cima
    c=Cel(seed); r=c.r
    for i in range(9):
        a=r.random()*6.28; x,y=C/2,C/2; p=[(x,y)]
        for k in range(12): a+=r.normal()*.25; x+=math.cos(a)*C*.040; y+=math.sin(a)*C*.040; p.append((x,y))
        c.twig(p,7,4,(126,112,66))
        for k in range(1,13):
            for sg in (1,-1):
                x,y=p[min(12,k)]; aa=a+sg*(1.1+.4*r.random()); L=46+r.random()*34; g=.62+.5*r.random(); q=np.linspace(0,2*np.pi,18); ex,ey=x+math.cos(aa)*L*.8,y+math.sin(aa)*L*.8
                if not (30<ex<C-30 and 30<ey<C-30): continue
                c.d.polygon([(ex+math.cos(t)*L*.62,ey+math.sin(t)*L*.52) for t in q],fill=tuple(int(v*g) for v in (104,136,66))+(255,)); c.d.line([(ex-math.cos(aa)*L*.5,ey-math.sin(aa)*L*.5),(ex+math.cos(aa)*L*.5,ey+math.sin(aa)*L*.5)],fill=tuple(int(v*g*1.25) for v in (110,140,72))+(255,),width=4)
    for i in range(11):
        x,y=C/2+r.normal()*C*.20,C/2+r.normal()*C*.20
        for m in range(5): c.leaf(x,y,m*1.2566+r.random()*.3,52,24,np.array([198,118,188])*(.85+.25*r.random()),.1,False,.88)
        c.d.ellipse([x-9,y-9,x+9,y+9],fill=(128,54,120,255))
    return c.im
def larga(seed): # helicônias e folhas largas do sub-bosque amazônico
    c=Cel(seed); r=c.r; it=[]
    for i in range(15): it.append((r.random()*.4+.6*(1-abs(i-7)/7),i))
    for z,i in sorted(it):
        a=-math.pi/2+(i-7)*.155+r.normal()*.05; b=(i-7)*.11+r.normal()*.10; L=C*(.60+.30*r.random())*(1-.03*abs(i-7)); x0=C/2+(i-7)*9; h=L*.34; x1,y1=x0+math.cos(a)*h,C-4+math.sin(a)*h; c.d.line([(x0,C-4),(x1,y1)],fill=(92,108,52,255),width=11); c.leaf(x1,y1,a,L*.68,C*.072,np.array([62,98,42])*(.55+.62*z)*(.9+.2*r.random()),b,True,.95,.76)
    for f in range(3):
        x=C/2+(f-1)*190+r.normal()*20; y0=C*.42; c.d.line([(C/2+(f-1)*60,C-6),(x,y0)],fill=(120,96,50,255),width=9)
        for k in range(6): sg=1 if k%2 else -1; c.leaf(x,y0+20+k*30-90,-math.pi/2+sg*.95,78,17,np.array([204,60,34])*(.8+.25*r.random()),sg*.2,False,.72); c.leaf(x+sg*30,y0+4+k*30-90,-math.pi/2+sg*1.0,34,7,np.array([232,178,48]),0,False)
    return c.im
def araucaria(seed): # ponta de galho do pinheiro-do-paraná: ramos cobertos de acículas curtas e duras, em tufo
    c=Cel(seed); r=c.r; B=[]
    for i in range(17):
        a=-math.pi/2+(i-8)*.205+r.normal()*.06; L=C*(.56+.36*r.random())*(1-.022*abs(i-8)); x,y=C/2+(i-8)*5,C-8; b=(i-8)*.05+r.normal()*.25; p=[(x,y)]
        for k in range(22): a+=b/22; x+=math.cos(a)*L/22; y+=math.sin(a)*L/22; p.append((min(C-16,max(16,x)),max(16,y)))
        B.append((r.random(),p))
    for z,p in sorted(B):
        g=.50+.62*z; c.twig(p,9,3,(74,60,40))
        for k in range(2,22):
            for m in range(7):
                q=r.random(); x=p[k][0]*(1-q)+p[k+1][0]*q if k<21 else p[k][0]; y=p[k][1]*(1-q)+p[k+1][1]*q if k<21 else p[k][1]; ax=math.atan2(p[k][1]-p[k-1][1],p[k][0]-p[k-1][0]); sg=1 if m%2 else -1; c.leaf(x,y,ax+sg*(.35+.75*r.random()),30+r.random()*20,6.5,np.array([58,88,46] if r.random()<.75 else [92,112,58])*g*(1.0 if sg>0 else .78)*(.85+.3*r.random()),0,False,.62)
    return c.im
def leque(seed): # gorgônia: rede fina de galhos em um só plano
    c=Cel(seed); r=c.r
    def ramo(x,y,a,L,w,n):
        p=[(x,y)]
        for k in range(6): a+=r.normal()*.10-(a+math.pi/2)*.03; x+=math.cos(a)*L/6; y+=math.sin(a)*L/6; p.append((min(C-12,max(12,x)),max(12,min(C-4,y))))
        g=.72+.4*r.random(); c.twig(p,w,max(2.5,w*.6),tuple(int(v*g) for v in (176,96,168)))
        if n>0:
            for k in (2,3,4,5,6): ramo(p[k][0],p[k][1],a+(1 if k%2 else -1)*(.45+.35*r.random()),L*.66,max(3,w*.62),n-1)
    for i in range(3): ramo(C/2+(i-1)*14,C-4,-math.pi/2+(i-1)*.42,C*.40,24,3)
    return c.im
def coral(seed): # coral ramificado: dedos grossos de pontas claras
    c=Cel(seed); r=c.r; it=[]
    def ramo(x,y,a,L,w,n,z):
        p=[(x,y)]
        for k in range(5): a+=r.normal()*.12; x+=math.cos(a)*L/5; y+=math.sin(a)*L/5; p.append((min(C-26,max(26,x)),max(26,min(C-4,y))))
        it.append((z,p,w)); 
        if n>0:
            for k in (2,3,4,5): ramo(p[k][0],p[k][1],a+(1 if k%2 else -1)*(.35+.55*r.random()),L*.62,w*.78,n-1,z+.1*r.random())
    for i in range(6): ramo(C/2+(i-2.5)*36,C-4,-math.pi/2+(i-2.5)*.30,C*.32,46,2,r.random())
    for z,p,w in sorted(it,key=lambda t:t[0]):
        g=.45+.6*min(1,z)
        for k in range(len(p)-1):
            for q in np.linspace(0,1,9): 
                x=p[k][0]*(1-q)+p[k+1][0]*q; y=p[k][1]*(1-q)+p[k+1][1]*q; t=(k+q)/(len(p)-1); R=w*.5*(1-.35*t); col=np.array(mix([214,120,66],[246,214,176],t**3))*g; c.d.ellipse([x-R,y-R,x+R,y+R],fill=tuple(int(v*.72) for v in col)+(255,)); c.d.ellipse([x-R*.8-2,y-R*.8,x+R*.45,y+R*.6],fill=tuple(int(min(255,v)) for v in col)+(255,))
        for _ in range(26): k=int(r.integers(0,len(p)-1)); q=r.random(); x=p[k][0]*(1-q)+p[k+1][0]*q+r.normal()*w*.18; y=p[k][1]*(1-q)+p[k+1][1]*q+r.normal()*w*.18; c.d.ellipse([x-3,y-3,x+3,y+3],fill=tuple(int(min(255,v*g*1.1)) for v in (252,226,196))+(255,))
    return c.im
def bambu(seed): # ramo de bambu: hastes finas que pendem, folhas estreitas em leque nas pontas
    c=Cel(seed); r=c.r; it=[]
    for i in range(15):
        a=-math.pi/2+(i-7)*.24+r.normal()*.08; L=C*(.50+.40*r.random())*(1-.02*abs(i-7)); x,y=C/2+(i-7)*4,C-6; b=(i-7)*.13+r.normal()*.30; p=[(x,y)]
        for k in range(16): a+=b/16; x+=math.cos(a)*L/16; y+=math.sin(a)*L/16; p.append((min(C-30,max(30,x)),max(30,y)))
        it.append((r.random(),p))
    for z,p in sorted(it,key=lambda t:t[0]):
        g=.50+.62*z; c.twig(p,6,2,(130,134,74))
        for k in range(4,17,2):
            ax=math.atan2(p[k][1]-p[k-1][1],p[k][0]-p[k-1][0])
            for m in range(5):
                aa=ax+(m-2)*.42+r.normal()*.12; aa+=(math.pi/2-aa)*.10; col=np.array([(112,138,62),(96,124,52),(132,150,74),(146,150,82)][int(r.integers(4))])*g*(.88+.24*r.random()); c.leaf(p[k][0],p[k][1],aa,78+r.random()*70,9+r.random()*4,col,r.normal()*.25,True,.62,.82)
    return c.im
def colmo(seed): # casca do bambu-gigante: verde-dourado com aneis claros nos nos
    n=C; y,x=np.mgrid[0:n,0:n]/n; f=spec(n,2.0,seed); g=np.fft.ifft2(np.fft.fft2(np.random.default_rng(seed).normal(size=(n,n)))*(lambda fx,fy:1/(1+(fx*1.0)**2/4+(fy*9.0)**2/4)**.8)(*np.meshgrid(np.fft.fftfreq(n)*n/4,np.fft.fftfreq(n)*n/4))).real; g/=g.std()
    a=mix([92,108,40],[150,152,74],np.clip(.5+.22*g+.18*f,0,1)[...,None]); q=(y*4)%1; no=np.exp(-((q-.5)/.018)**2); sob=np.exp(-((q-.545)/.035)**2); a=mix(a,[206,200,150],no[...,None]*.85); a=mix(a,[52,58,28],sob[...,None]*.55); a*=(1+.05*g)[...,None]
    return Image.fromarray(np.dstack([np.clip(a,0,255),np.full((n,n),255)]).astype(np.uint8),'RGBA')
def bananeira(seed): # uma folha de bananeira inteira, rasgada pelo vento; nos cantos de baixo, cor do cacho e do coracao
    c=Cel(seed); r=c.r; p=[(C/2+math.sin(k/24*2.0)*16,C-4-(C-34)*k/24) for k in range(25)]; W=C*.235; lar=lambda t:W*math.sin(math.pi*min(1,.10+t*.90))**.55*(1.02-.18*t)*.60
    c.d.polygon([(p[k][0]-lar(k/24),p[k][1]) for k in range(2,24)]+[(p[k][0]+lar(k/24),p[k][1]) for k in range(23,1,-1)],fill=(70,102,34,255))
    for sg in (1,-1):
        rasgo=0
        for i in range(74):
            t=.075+i/73*.915; k=t*24; j=min(23,int(k)); f=k-j; x=p[j][0]*(1-f)+p[j+1][0]*f; y=p[j][1]*(1-f)+p[j+1][1]*f; w=W*math.sin(math.pi*min(1,.10+t*.90))**.55*(1.02-.18*t)
            if r.random()<.10: rasgo=int(r.integers(1,3))
            a=-math.pi/2+sg*(1.18-.50*t)+r.normal()*.02; col=np.array([92,128,44])*(.72+.34*t)*(.92+.16*r.random())*(1.06 if sg>0 else .84)
            if rasgo>0: rasgo-=1; a+=sg*.10; col=col*.80; w*=.90
            c.leaf(x,y,a,w*1.06,15,col,sg*.18,True,1.9,.88)
    c.twig(p,17,5,(166,176,96))
    for x0,col in ((0,(118,34,40)),(C-120,(150,156,60))): c.d.rectangle([x0,C-120,x0+120,C],fill=col+(255,)); [c.d.line([(x0+q*12,C-120),(x0+q*12+6,C)],fill=tuple(int(v*(.72+.5*r.random())) for v in col)+(255,),width=7) for q in range(10)]
    return c.im
G1=[(70,92,38),(58,80,34),(86,104,46),(76,88,42)]; G2=[(104,122,58),(88,108,50),(120,130,66),(96,112,56)]
CEL=[(cl_folhosa,(101,G1,7,.95,118,30,3)),(cl_folhosa,(102,G2,9,1.0,74,17,4)),(cl_folhosa,(103,G2,8,1.0,84,20,4,.4,([(222,176,40),(236,196,62),(204,152,30)],.88))),(cl_folhosa,(104,G2,8,1.0,84,20,4,.4,([(188,104,146),(206,132,168),(168,84,126)],.86))),
     (carnauba,(105,)),(pena,(106,)),(embauba,(107,)),(cl_folhosa,(108,[(74,96,42),(92,108,48),(64,82,38),(112,112,58)],12,1.15,88,23,4)),
     (capim,(109,[(104,116,56),(84,104,46),(138,130,74),(120,122,62)],120,.40,.95,9,.10,.12)),(capim,(110,[(150,136,82),(122,120,62),(98,110,52),(168,150,96)],110,.25,.70,10,.16)),(taboa,(111,)),(samambaia,(112,)),
     (aguape,(113,)),(casca,(114,(62,50,38),(134,114,90),1.0,.9)),(casca,(115,(112,102,86),(176,166,146),.55,.5)),(vitoria,(116,)),
     (cacto,(117,)),(galhos,(118,)),(salsa,(119,)),(larga,(120,)),
     (araucaria,(121,)),(leque,(122,)),(coral,(123,)),(casca,(124,(16,14,14),(62,56,54),1.1,0)),
     (cl_folhosa,(125,G2,8,1.0,84,20,4,.4,([(124,96,176),(146,116,198),(106,78,158)],.90))),(bambu,(126,)),(colmo,(127,)),(bananeira,(128,))]
def cel(i): fn,a=CEL[i]; return np.asarray(fn(*a).resize((512,512),Image.LANCZOS))
def atlas(pool,de=0,base=None): # de>0: pinta so as celulas novas e mantem as linhas de cima como estao
    ix=range(de,len(CEL)); cs=pool.map(cel,ix,chunksize=1); A=np.zeros((len(CEL)//4*512,2048,4),np.uint8)
    if base: B=np.asarray(Image.open(base).convert('RGBA')); A[:de//4*512]=B[:de//4*512]
    for i,c in zip(ix,cs):
        c=c.astype(float); al=c[...,3:]/255; rgb=c[...,:3]*al; 
        # espalha a cor para dentro das areas transparentes (evita halos nos mipmaps)
        acc=rgb.copy(); w=al.copy()
        for s in (2,4,8,16,32,64):
            f=lambda z:uniform_filter(z,(2*s+1,2*s+1,1),mode='nearest')
            br,bw=f(rgb),f(al); m=np.clip(1-w,0,1); acc+=m*br/np.maximum(bw,1e-3)*(bw>1e-3); w=np.clip(w+m*(bw>1e-3),0,1)
        o=np.where(al>.6,c[...,:3],np.clip(acc,0,255)); y,x=(i//4)*512,(i%4)*512; A[y:y+512,x:x+512]=np.dstack([o,c[...,3]])
    im=Image.fromarray(A,'RGBA'); im.save(f'{OUT}/vegetacao.webp',quality=84,method=5,exact=True,alpha_quality=90); print('vegetacao',os.path.getsize(f'{OUT}/vegetacao.webp')//1024,'KB')
def job(f): return globals()[f]()
if __name__=='__main__':
    sel=sys.argv[2:] 
    with Pool(4) as p:
        solo=['grama','folhas','areia','lama']; ext=['pedra','agua','ruido']
        if not sel or 'solo' in sel:
            N=p.map(job,solo+ext,chunksize=1); save(enc(np.dstack([N[0][...,:2],N[1][...,:1]])*1.0) if False else np.dstack([enc(N[0])[...,:2],np.zeros((512,512),np.uint8)+128]),'grama_n',88); save(np.dstack([enc(N[1])[...,:2],np.zeros((512,512),np.uint8)+128]),'folhas_n',88); save(np.dstack([enc(N[3])[...,:2],np.zeros((512,512),np.uint8)+128]),'lama_n',88)
        if not sel or 'atlas' in sel: atlas(p)
        if 'novas' in sel: atlas(p,int(sel[1]),sel[2])      # texturas.py saida novas 24 assets/texturas/vegetacao.webp
