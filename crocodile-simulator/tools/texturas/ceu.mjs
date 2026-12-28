// Gera o ceu equirretangular (hemisferio superior): espalhamento atmosferico (Rayleigh+Mie) + nuvens volumetricas por ray marching.
// Uso: node ceu.mjs saida.ppm     (codificacao: rgb = (linear/ESCALA)^(1/2.2))
import fs from 'fs';
const W=2048,H=640,ESC=3.0,EL0=0.0;                    // elevacao minima um pouco abaixo do horizonte
export const SUN=(()=>{const el=15.5*Math.PI/180,az=-2.28;return [Math.cos(el)*Math.sin(az),Math.sin(el),Math.cos(el)*Math.cos(az)]})();
let sd=1234567;const rnd=()=>{sd=(sd*1664525+1013904223)>>>0;return sd/4294967296};
// ruido 3D periodico
const N=64,tab=new Float32Array(N*N*N).map(()=>rnd());
const n3=(x,y,z)=>{const xi=Math.floor(x),yi=Math.floor(y),zi=Math.floor(z);let fx=x-xi,fy=y-yi,fz=z-zi;fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);fz=fz*fz*(3-2*fz);
 const a=xi&63,b=(xi+1)&63,c=(yi&63)*64,d=((yi+1)&63)*64,e=(zi&63)*4096,f=((zi+1)&63)*4096;const L=(p,q,t)=>p+(q-p)*t;
 return L(L(L(tab[a+c+e],tab[b+c+e],fx),L(tab[a+d+e],tab[b+d+e],fx),fy),L(L(tab[a+c+f],tab[b+c+f],fx),L(tab[a+d+f],tab[b+d+f],fx),fy),fz)};
const fbm=(x,y,z,o)=>{let s=0,a=.5,q=0;for(let i=0;i<o;i++){s+=a*n3(x,y,z);q+=a;a*=.5;x=x*2.03+7.1;y=y*2.03+3.7;z=z*2.03+11.3}return s/q};
const R0=6360e3,RA=6420e3,bR=[5.8e-6,13.5e-6,33.1e-6],bM=7.5e-6,HR=8000,HM=1200;
const sph=(o,d,r)=>{const b=o[0]*d[0]+o[1]*d[1]+o[2]*d[2],c=o[0]*o[0]+o[1]*o[1]+o[2]*o[2]-r*r,q=b*b-c;return q<0?-1:-b+Math.sqrt(q)};
function atm(d){const o=[0,R0+30,0],tm=sph(o,d,RA);const hitG=(()=>{const b=o[1]*d[1],c=o[1]*o[1]-R0*R0,q=b*b-c;return q>0&&-b-Math.sqrt(q)>0?-b-Math.sqrt(q):1e12})();const L=Math.min(tm,hitG),n=28;let oR=0,oM=0;const r=[0,0,0],m=[0,0,0],mu=d[0]*SUN[0]+d[1]*SUN[1]+d[2]*SUN[2];
 const g=.78,pR=3/(16*Math.PI)*(1+mu*mu),pM=3/(8*Math.PI)*((1-g*g)*(1+mu*mu))/((2+g*g)*Math.pow(1+g*g-2*g*mu,1.5));let t0=0;
 for(let i=0;i<n;i++){const t1=L*Math.pow((i+1)/n,2),dt=t1-t0,t=(t0+t1)/2;t0=t1;const p=[o[0]+d[0]*t,o[1]+d[1]*t,o[2]+d[2]*t],h=Math.hypot(...p)-R0,hr=Math.exp(-h/HR)*dt,hm=Math.exp(-h/HM)*dt;oR+=hr;oM+=hm;const tl=sph(p,SUN,RA);let lR=0,lM=0;for(let j=0;j<8;j++){const s=tl*(j+.5)/8,q=Math.hypot(p[0]+SUN[0]*s,p[1]+SUN[1]*s,p[2]+SUN[2]*s)-R0;lR+=Math.exp(-q/HR)*tl/8;lM+=Math.exp(-q/HM)*tl/8}
  for(let k=0;k<3;k++){const tau=bR[k]*(oR+lR)+bM*1.1*(oM+lM)+[.65e-6,1.88e-6,.085e-6][k]*(oR+lR)*.55,a=Math.exp(-tau);r[k]+=a*hr;m[k]+=a*hm}}
 return [0,1,2].map(k=>19*(r[k]*bR[k]*pR+m[k]*bM*pM)+ .012*[.5,.7,1][k])}
const sunT=(h)=>{const o=[0,R0+h,0],tl=sph(o,SUN,RA);let lR=0,lM=0;for(let j=0;j<24;j++){const s=tl*(j+.5)/24,q=Math.hypot(o[0]+SUN[0]*s,o[1]+SUN[1]*s,o[2]+SUN[2]*s)-R0;lR+=Math.exp(-q/HR)*tl/24;lM+=Math.exp(-q/HM)*tl/24}return bR.map((b,k)=>Math.exp(-(b*lR+bM*1.1*lM+[.65e-6,1.88e-6,.085e-6][k]*lR*.9)))};
const SC=sunT(1500);console.error('cor do sol',sunT(30).map(x=>x.toFixed(3)),'dir',SUN.map(x=>x.toFixed(4)));
const CB=1100,CT=2900;
const dens=(x,y,z,o)=>{const h=(y-CB)/(CT-CB);if(h<0||h>1)return 0;const c=fbm(x/3400+3.1,1.7,z/3400+9.4,3);const cov=Math.max(0,c-.50)*3.4;if(cov<=0)return 0;const top=Math.min(1,cov*1.5);if(h>top)return 0;const prof=Math.min(1,h*9)*(1-Math.pow(h/top,2.2));let d=cov*prof;const e=fbm(x/430,y/400,z/430,o+1);d=d-(1-e)*.74*(.55+.6*h)+.17;return d>0?Math.min(1,d*2.6):0};
const img=new Uint8Array(W*H*3);const at=[];const AW=256,AH=160;for(let j=0;j<AH;j++)for(let i=0;i<AW;i++){const v=(j+.5)/AH,el=EL0+(Math.PI/2-EL0)*(v*v),az=i/AW*2*Math.PI;at.push(atm([Math.cos(el)*Math.sin(az),Math.sin(el),Math.cos(el)*Math.cos(az)]))}
const samA=(az,el)=>{let u=az/(2*Math.PI)*AW,v=Math.sqrt(Math.max(0,(el-EL0)/(Math.PI/2-EL0)))*AH-.5;const i=Math.floor(u),j=Math.max(0,Math.min(AH-2,Math.floor(v))),fu=u-i,fv=Math.max(0,Math.min(1,v-j));const g=(a,b)=>at[b*AW+((a%AW)+AW)%AW];return [0,1,2].map(k=>(g(i,j)[k]*(1-fu)+g(i+1,j)[k]*fu)*(1-fv)+(g(i,j+1)[k]*(1-fu)+g(i+1,j+1)[k]*fu)*fv)};
const zen=samA(0,1.4),hor=samA(1,.1);
for(let j=0;j<H;j++){const v=1-(j+.5)/H,el=EL0+(Math.PI/2-EL0)*(v*v);for(let i=0;i<W;i++){const az=(i+.5)/W*2*Math.PI,d=[Math.cos(el)*Math.sin(az),Math.sin(el),Math.cos(el)*Math.cos(az)];let c=samA(az,el);const mu=d[0]*SUN[0]+d[1]*SUN[1]+d[2]*SUN[2];
 if(el>.012){ // cirros finos
  const t=8000/(d[1]+.06),x=d[0]*t,z=d[2]*t;const w=fbm(x/9000+1,4.2,z/5200,3)*2;let q=fbm(x/7000+w,2.2,z/2100+w*.7,5);q=Math.max(0,q-.50)*2.3*Math.min(1,el*7);q=Math.min(.55,q*q*2.4);const lit=.55+1.5*Math.pow(Math.max(0,mu),6);const cc=SC.map((s,k)=>s*1.15*lit+zen[k]*.35);c=c.map((a,k)=>a*(1-q)+cc[k]*q);
  // cumulos volumetricos
  const RR=R0,at_=(h)=>{const b=RR*d[1];return -b+Math.sqrt(b*b+2*RR*h+h*h)};const t0=at_(CB),t1=at_(CT);if(t0<62000){const n=Math.min(90,Math.max(40,Math.floor((t1-t0)/90)));const dt=(t1-t0)/n;let T=1;const acc=[0,0,0];const g=.62,ph=(1-g*g)/Math.pow(1+g*g-2*g*mu,1.5)*.32+.34;let tm=0,tw=0;const jit=rnd();
   for(let s=0;s<n&&T>.02;s++){const t=t0+(s+jit)*dt,x=d[0]*t,z=d[2]*t,y=CB+(CT-CB)*((s+jit)/n);const q=dens(x,y,z,4);if(q>0){let od=0;for(let l=1;l<=5;l++){const f=l*l*24;od+=dens(x+SUN[0]*f,y+SUN[1]*f,z+SUN[2]*f,2)*(2*l-1)*24}
     const sh=Math.exp(-od*.0075)*.86+Math.exp(-od*.0016)*.22,h=(y-CB)/(CT-CB),pw=1-Math.exp(-q*5);const a=1-Math.exp(-q*dt*.0065),e=[0,1,2].map(k=>SC[k]*3.7*[1.08,1.0,.93][k]*sh*ph*pw+(zen[k]*(.65+.75*h)+hor[k]*.30));for(let k=0;k<3;k++)acc[k]+=T*a*e[k];tm+=t*T*a;tw+=T*a;T*=1-a}}
   if(tw>0){const D=tm/tw,hz=1-Math.exp(-D/15000);c=c.map((a,k)=>a*T+(acc[k]*(1-hz)+a*(1-T)*hz))}}
 }
 for(let k=0;k<3;k++){const q=Math.pow(Math.max(0,c[k])/ESC,1/2.2)*255+rnd()-.5;img[(j*W+i)*3+k]=Math.max(0,Math.min(255,Math.round(q)))}}}
fs.writeFileSync(process.argv[2],Buffer.concat([Buffer.from(`P6\n${W} ${H}\n255\n`),Buffer.from(img)]));
