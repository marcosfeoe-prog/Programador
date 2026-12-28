# vista lateral ortografica sem iluminacao (textura pura) com grade; lado +1 = esquerdo do animal
import sys
import numpy as np,pickle; from PIL import Image,ImageDraw
def raster(V,UV,F,tex,axis_u,axis_v,depth,u0,v0,sc,W,H,flip=False):
    im=np.zeros((H,W,3),np.uint8)+150; zb=np.full((H,W),-1e9); T=np.asarray(tex); th,tw=T.shape[:2]
    pu=(V@axis_u-u0)*sc*(1); pv=H-(V@axis_v-v0)*sc; pd=V@depth
    if flip: pu=W-pu
    for f in F:
        x,y,d=pu[f],pv[f],pd[f]; x0,x1=int(max(0,x.min())),int(min(W-1,x.max()+1)); y0,y1=int(max(0,y.min())),int(min(H-1,y.max()+1))
        if x0>=x1 or y0>=y1: continue
        X,Y=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5); D=(x[1]-x[0])*(y[2]-y[0])-(x[2]-x[0])*(y[1]-y[0])
        if abs(D)<1e-9: continue
        b=((X-x[0])*(y[2]-y[0])-(x[2]-x[0])*(Y-y[0]))/D; c=((x[1]-x[0])*(Y-y[0])-(X-x[0])*(y[1]-y[0]))/D; a=1-b-c
        m=(a>=-.01)&(b>=-.01)&(c>=-.01); z=a*d[0]+b*d[1]+c*d[2]; m&=z>zb[y0:y1+1,x0:x1+1]
        if not m.any(): continue
        uv=a[m][:,None]*UV[f[0]]+b[m][:,None]*UV[f[1]]+c[m][:,None]*UV[f[2]]
        col=T[np.clip((uv[:,1]%1*th).astype(int),0,th-1),np.clip((uv[:,0]%1*tw).astype(int),0,tw-1)]
        im[y0:y1+1,x0:x1+1][m]=col; zb[y0:y1+1,x0:x1+1][m]=z[m]
    return im
def grid(im,u0,v0,sc,flip,st=.1):
    H,W=im.shape[:2]; I=Image.fromarray(im); d=ImageDraw.Draw(I); 
    for k in np.arange(np.ceil(u0/st)*st,u0+W/sc,st):
        x=(k-u0)*sc; x=W-x if flip else x; d.line([(x,0),(x,H)],fill=(255,255,0) if abs(k*2-round(k*2))<1e-6 else (90,120,160)); d.text((x+2,2),'%.1f'%k,fill=(255,60,60))
    for k in np.arange(np.ceil(v0/st)*st,v0+H/sc,st):
        y=H-(k-v0)*sc; d.line([(0,y),(W,y)],fill=(255,255,0) if abs(k*2-round(k*2))<1e-6 else (90,120,160)); d.text((2,y+1),'%.1f'%k,fill=(255,60,60))
    return I
if __name__=='__main__':
    R={'sentinel':(5.0,.25,620,2.25,1.35),'alligator':(3.1,.45,560,2.65,1.2)}
    for n,(u0,v0,sc,wu,hv) in R.items():
        d=pickle.load(open(f'{n}_neutral.pkl','rb')); V=d['V'][d['inv']]; F=d['mesh']['F']; UV=d['mesh']['UV']; keep=(V[F][:,:,2].max(1)>u0-.1); F=F[keep]; tex=Image.open(f'in/{n}_base.png').convert('RGB')
        for sd in (1,-1):
            im=raster(V,UV,F,tex,np.array([0,0,1.]),np.array([0,1.,0]),np.array([sd,0,0.]),u0,v0,sc,int(wu*sc),int(hv*sc),flip=(sd==1)); grid(im,u0,v0,sc,sd==1).save(f'lat_{n}_{"L" if sd==1 else "R"}.png')
