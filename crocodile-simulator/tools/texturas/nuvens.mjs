// Nuvens em tons de cinza, sem cor nem hora do dia: três painéis empilhados (opacidade dos cúmulos, luz vinda de cima, cirros).
// O jogo pinta o céu em tempo real a partir da posição do sol (js/mundo/ceu.js). Projeção: u = azimute, v = raiz da elevação.
// Uso: node nuvens.mjs saida.webp            (divide o trabalho em processos; precisa do pacote sharp)
import { fork } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const W=1536,H=432,PROC=4;
let sd=1234567;const rnd=()=>{sd=(sd*1664525+1013904223)>>>0;return sd/4294967296};
// ruido 3D periodico
const N=64,tab=new Float32Array(N*N*N).map(()=>rnd());
const n3=(x,y,z)=>{const xi=Math.floor(x),yi=Math.floor(y),zi=Math.floor(z);let fx=x-xi,fy=y-yi,fz=z-zi;fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);fz=fz*fz*(3-2*fz);
 const a=xi&63,b=(xi+1)&63,c=(yi&63)*64,d=((yi+1)&63)*64,e=(zi&63)*4096,f=((zi+1)&63)*4096;const L=(p,q,t)=>p+(q-p)*t;
 return L(L(L(tab[a+c+e],tab[b+c+e],fx),L(tab[a+d+e],tab[b+d+e],fx),fy),L(L(tab[a+c+f],tab[b+c+f],fx),L(tab[a+d+f],tab[b+d+f],fx),fy),fz)};
const fbm=(x,y,z,o)=>{let s=0,a=.5,q=0;for(let i=0;i<o;i++){s+=a*n3(x,y,z);q+=a;a*=.5;x=x*2.03+7.1;y=y*2.03+3.7;z=z*2.03+11.3}return s/q};
const R0=6360e3,CB=1100,CT=2900;
const dens=(x,y,z,o)=>{const h=(y-CB)/(CT-CB);if(h<0||h>1)return 0;const c=fbm(x/3400+3.1,1.7,z/3400+9.4,3);const cov=Math.max(0,c-.50)*3.4;if(cov<=0)return 0;const top=Math.min(1,cov*1.5);if(h>top)return 0;const prof=Math.min(1,h*9)*(1-Math.pow(h/top,2.2));let d=cov*prof;const e=fbm(x/430,y/400,z/430,o+1);d=d-(1-e)*.74*(.55+.6*h)+.17;return d>0?Math.min(1,d*2.6):0};
function linhas(j0,j1){const o=new Float32Array(W*(j1-j0)*3);for(let j=j0;j<j1;j++){const v=1-(j+.5)/H,el=Math.PI/2*v*v;for(let i=0;i<W;i++){const az=(i+.5)/W*2*Math.PI,d=[Math.cos(el)*Math.sin(az),Math.sin(el),Math.cos(el)*Math.cos(az)],q3=((j-j0)*W+i)*3;if(el<.012)continue;
 {const t=8000/(d[1]+.06),x=d[0]*t,z=d[2]*t,w=fbm(x/9000+1,4.2,z/5200,3)*2;let q=fbm(x/7000+w,2.2,z/2100+w*.7,5);q=Math.max(0,q-.50)*2.3*Math.min(1,el*7);o[q3+2]=Math.min(1,q*q*4.4)}
 const at=(h)=>{const b=R0*d[1];return -b+Math.sqrt(b*b+2*R0*h+h*h)},t0=at(CB),t1=at(CT);if(t0>62000)continue;const n=Math.min(80,Math.max(36,Math.floor((t1-t0)/95))),dt=(t1-t0)/n;let T=1,L=0,tm=0,tw=0;const jit=rnd();
 for(let s=0;s<n&&T>.02;s++){const t=t0+(s+jit)*dt,x=d[0]*t,z=d[2]*t,y=CB+(CT-CB)*((s+jit)/n),q=dens(x,y,z,4);if(q>0){let od=0;for(let l=1;l<=4;l++){const f=l*l*26;od+=dens(x+f*.25,y+f,z+f*.15,2)*(2*l-1)*26}const sh=Math.exp(-od*.0060)*.80+Math.exp(-od*.0013)*.20,a=1-Math.exp(-q*dt*.0065);L+=T*a*sh*(1-Math.exp(-q*5));tm+=t*T*a;tw+=T*a;T*=1-a}}
 if(tw>0){const hz=Math.exp(-(tm/tw)/21000);o[q3]=(1-T)*hz;o[q3+1]=L/tw}}}return o}
if(process.argv[2]==='--parte'){const [a,b]=process.argv.slice(3).map(Number);process.send(Array.from(linhas(a,b),x=>Math.round(Math.min(1,Math.max(0,x))*255)),()=>process.exit(0))}
else{const {default:sharp}=await import('sharp');const eu=fileURLToPath(import.meta.url),B=36,P=[];for(let j=0;j<H;j+=B)P.push([j,Math.min(H,j+B)]);const img=Buffer.alloc(W*H*3);await Promise.all(Array.from({length:PROC},async()=>{for(let p;(p=P.shift());){const m=await new Promise((r,x)=>{const c=fork(eu,['--parte',...p.map(String)]);c.on('message',r);c.on('error',x)});for(let j=p[0];j<p[1];j++)for(let i=0;i<W;i++)for(let k=0;k<3;k++)img[(k*H+j)*W+i]=m[((j-p[0])*W+i)*3+k]}}));
 // onde não há nuvem a luz vale o vizinho mais claro: evita borda escura ao filtrar
 for(let j=0;j<H;j++)for(let i=0;i<W;i++)if(img[j*W+i]<6)img[(H+j)*W+i]=150;const info=await sharp(img,{raw:{width:W,height:3*H,channels:1}}).webp({quality:84,effort:6}).toFile(process.argv[2]);console.log(info.width,info.height,info.size)}
