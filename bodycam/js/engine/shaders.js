// GLSL do jogo: material único do mundo, personagens, folhagem, vidro, céu e poes-processamento da bodycam.
const PI = '3.14159265';
export const COMUM = /* glsl */`
precision highp float; precision highp int; precision highp sampler2DArray; precision highp sampler3D; precision highp sampler2DShadow; precision highp samplerCube;
#define PI ${PI}
float sat(float x){return clamp(x,0.,1.);} vec3 sat3(vec3 x){return clamp(x,0.,1.);} float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 dec(vec3 v){return (exp2(v*11.6443)-1.)*.0025;} // log2(1+8*400)=11.6443
`;
// ---------- luz compartilhada
const LUZ = /* glsl */`
uniform vec4 uLp[NL]; uniform vec4 uLc[NL]; uniform vec4 uLd[NL]; uniform vec4 uOc[NO]; uniform samplerCube uEnv; uniform float uEnvE, uEsc, uTempo, uMolhado, uLodMax, uChuva; uniform vec3 uNev; uniform float uNevD; uniform vec3 uTinta; uniform vec3 uCam; uniform sampler2D tRui;
#ifdef SOMBRA
uniform sampler2DShadow tSom; uniform mat4 uSomM; uniform float uSomL;
float sombra(vec3 p,vec3 n){vec4 q=uSomM*vec4(p+n*.02,1.);if(q.w<=0.)return 1.;vec3 c=q.xyz/q.w*.5+.5;if(c.z>1.)return 1.;c.z-=.0006;float s=0.;float r=1.5/uSomL;s+=texture(tSom,c+vec3(-r,-r*.4,0.));s+=texture(tSom,c+vec3(r*.4,-r,0.));s+=texture(tSom,c+vec3(r,r*.4,0.));s+=texture(tSom,c+vec3(-r*.4,r,0.));return s*.25;}
#endif
float gTeto=0.;
float ggx(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(PI*d*d+1e-6);}
float vis(float nv,float nl,float a){float k=a*.5;return .25/((nv*(1.-k)+k)*(nl*(1.-k)+k)+1e-5);}
float ocl(vec3 p,vec3 n){float o=1.;for(int i=0;i<NO;i++){vec4 c=uOc[i];if(c.w<=0.)continue;vec3 d=c.xyz-p;float l=dot(d,d)+1e-4;if(l>4.)continue;float il=inversesqrt(l),k=max(0.,dot(n,d)*il*.9+.1)*min(1.,c.w*c.w/l);o*=1.-k*.85;}return o;}
vec3 ilumina(vec3 p,vec3 N,vec3 n,vec3 alb,float rug,float met,vec3 E,vec3 D,float ao,float espK,vec3 refl,float refK){
 vec3 V=normalize(uCam-p);float nv=max(dot(n,V),.02);vec3 F0=mix(vec3(.04),alb,met),dif=alb*(1.-met)/PI;float a=max(rug*rug,.002);float oc=ocl(p,N);ao*=oc;
 vec3 o=dif*E*ao;
 // especular indireto: cubo do ambiente modulado pela luz assada
 vec3 R=reflect(-V,n);vec4 kr=rug*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);float ka=min(kr.x*kr.x,exp2(-9.28*nv))*kr.x+kr.y;vec3 F=F0*(-1.04*ka+kr.z)+max(0.,1.04*ka+kr.w);vec3 env=textureLod(uEnv,R,rug*uLodMax).rgb;float oe=min(1.6,lum(E)*ao/uEnvE);env*=mix(oe,1.,.06);if(gTeto>0.){float m=lum(env),k=min(1.,gTeto*lum(E)/(m+1e-5));env=mix(vec3(m),env,.35+.65*k)*k;}env=mix(env,refl*.62,refK);o+=env*F*mix(1.,ao,.6)*espK;
 // brilho da direção dominante assada (janelas, céu)
 float dl=length(D);if(dl>.12){vec3 L=D/dl,H=normalize(L+V);float nl=max(dot(n,L),0.);o+=E*dl*dl*ao*nl*min(3.,ggx(max(dot(n,H),0.),max(a,.14))*vis(nv,nl,max(a,.14)))*F0*.7*(1.-refK);}
 for(int i=0;i<NL;i++){vec4 c=uLc[i];if(c.w<=0.)continue;vec3 d=uLp[i].xyz-p;float l2=dot(d,d),r=uLp[i].w;if(l2>r*r)continue;float l=sqrt(l2);vec3 L=d/l;float nl=dot(n,L);float at=1./(l2+.06);float w=1.-l2/(r*r);at*=w*w;vec4 sp=uLd[i];
  if(sp.w>-1.){float ca=dot(-L,sp.xyz);if(ca<sp.w)continue;float t=(ca-sp.w)/(1.-sp.w);float an=acos(min(1.,ca));at*=smoothstep(0.,.22,t)*(.20+1.5*exp(-an*an*55.)+.35*smoothstep(.30,.27,an)+.10*sin(an*70.)*smoothstep(.5,.1,an));
   #ifdef SOMBRA
   if(i==0)at*=sombra(p,N);
   #endif
  }
  if(nl<=0.)continue;vec3 H=normalize(L+V+1e-5);float nh=max(dot(n,H),0.),vh=max(dot(V,H),0.);vec3 f=F0+(1.-F0)*pow(sat(1.-vh),5.);o+=c.rgb*c.w*at*nl*(dif+f*min(30.,ggx(nh,max(a,.006))*vis(nv,nl,a))*espK)*mix(1.,oc,.7);}
 return o;}
vec3 neblina(vec3 c,vec3 p,float kn){if(kn<=0.)return c;float d=distance(uCam,p);float h=exp(-max(0.,p.y)*.035);float f=1.-exp(-d*uNevD*h-d*d*uNevD*uNevD*.12);return mix(c,uNev,f*kn);}
`;
// ---------- mundo
export const mundoV = COMUM + /* glsl */`
in vec3 position; in vec4 normal; in vec2 uv; in vec4 mat; 
#ifdef SONDA
uniform mat4 modelMatrix;
#elif !defined(PORTA)
in vec2 lm; in vec4 vl; centroid out vec2 vLm; centroid out vec3 vVl; flat out vec3 vFl;
#endif
uniform mat4 viewMatrix, projectionMatrix; out vec3 vP; out vec3 vN; out vec2 vU; flat out float vCam; out vec3 vT; out float vAo;
#ifdef PORTA
in mat4 iM; in vec3 iE; in vec3 iD; in vec3 iC; out vec3 vE0; out vec3 vE1;
#endif
#ifdef DECAL
out float vAl;
#endif
void main(){
 vec4 p=vec4(position,1.);vec3 n=normal.xyz;
 #ifdef PORTA
 p=iM*p;n=mat3(iM)*n;vE0=iE;vE1=iD;
 #elif defined(SONDA)
 p=modelMatrix*p;n=mat3(modelMatrix)*n;
 #else
 vLm=lm;vVl=vl.rgb;float f=floor(vl.a*255.+.5);vFl=vec3(mod(f,2.),mod(floor(f*.5),2.),floor(f*.25)/15.);
 #endif
 vP=p.xyz;vN=n;vU=uv;vAo=normal.w;
 #ifdef DECAL
 vT=mat.rgb;vAl=mat.a;vCam=0.;
 #else
 vCam=floor(mat.x*255.+.5);vT=pow(mat.yzw,vec3(2.2));
  #ifdef PORTA
  if(vCam>43.5||vCam==14.)vT*=iC;
  #endif
 #endif
 gl_Position=projectionMatrix*viewMatrix*p;}`;
export const mundoF = COMUM + LUZ + /* glsl */`
in vec3 vP; in vec3 vN; in vec2 vU; flat in float vCam; in vec3 vT; in float vAo; out vec4 sai;
uniform sampler2DArray tCor, tNor; uniform float uMetal[40], uNormK;
#ifdef SONDA
uniform vec3 uE0, uE1;
#else
#ifndef PORTA
centroid in vec2 vLm; centroid in vec3 vVl; flat in vec3 vFl; uniform sampler2D tLm, tDir;
#endif
#endif
#ifdef PORTA
in vec3 vE0; in vec3 vE1;
#endif
#ifdef DECAL
in float vAl; uniform sampler2D tDec;
#endif
#ifdef REFLEXO
uniform sampler2D tRef; uniform vec2 uTela;
#endif
mat3 base(vec3 N,vec3 p,vec2 u){vec3 a=dFdx(p),b=dFdy(p);vec2 c=dFdx(u),d=dFdy(u);vec3 q=cross(b,N),r=cross(N,a);vec3 T=q*c.x+r*d.x,B=q*c.y+r*d.y;float m=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20));return mat3(T*m,-B*m,N);}
float pocaM(vec2 x){float n=texture(tRui,x*.021).r*.66+texture(tRui,x*.083+.31).g*.31+texture(tRui,x*.37).b*.03;return n;}
void main(){
 vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;vec3 n=N;vec3 alb;float rug=.7,met=0.,al=1.,esp=1.;vec3 emi=vec3(0.);
 #ifdef DECAL
 vec4 t=texture(tDec,vU);alb=pow(t.rgb,vec3(2.2))*vT;al=t.a*vAl;rug=.75;if(al<.01)discard;
 #else
 float C=vCam;vec3 tx=vec3(vU,min(C,36.));vec3 c=texture(tCor,tx).rgb;vec4 m=texture(tNor,tx);
 #ifdef NSW
 m=vec4(m.a,m.g,m.r,1.);
 #endif

 if(C<36.5){alb=c*vT;rug=m.b;met=uMetal[int(C)];vec2 q=(m.rg*2.-1.)*uNormK*min(1.,.9/max(.9,length(fwidth(vU))*26.));float z=sqrt(max(.05,1.-dot(q,q)));
  n=normalize(base(N,vP,vU)*vec3(q,z));
  float v=texture(tRui,vP.xz*.045+vP.y*.071).g;alb*=.74+.52*v; // variação ampla quebra a repetição
 }else if(C<40.5){alb=vT;rug=.22;float s=texture(tRui,vP.xy*.7+vP.zz*.63).r;float poe=sat((s-.45)*2.2)*(.35+.5*sat(1.-(vP.y-.1)*.9));alb=mix(alb,vec3(.085,.075,.06),poe);rug=mix(.16,.75,poe);met=.15*(1.-poe);}
 else if(C<41.5){alb=vT*.6;rug=.06;esp=1.6;float s=texture(tRui,vP.xy*.9+vP.zz*.7).g;rug+=sat(s-.5)*.5;alb+=sat(s-.5)*.05;}
 else if(C<42.5){alb=vec3(.05);emi=vT*9.;}
 else if(C<43.5){alb=max(vT,vec3(.25));rug=.14;met=1.;}
 else{alb=vT;rug=.5;}
 #endif
 vec3 E,D;
 #ifdef PORTA
 E=vE0*max(0.,1.+2.*dot(vE1,n));D=vE1*1.2;
 #elif defined(SONDA)
 E=uE0*max(.08,1.+2.*dot(uE1,n));D=uE1*1.2;
 #else
 if(vFl.x>.5){E=dec(vVl);D=vec3(0.);}else{E=dec(texture(tLm,vLm).rgb);D=texture(tDir,vLm).rgb*2.-1.;float dl=length(D);if(dl>.05){vec3 L=D/dl;float q=max(dot(n,L),0.)/max(.22,dot(N,L));E*=mix(1.,min(q,2.),min(1.,dl)*.9);}}
 #endif
 E*=uEsc*uTinta;float ao=vAo;vec3 refl=vec3(0.);float rk=0.;
 #if !defined(SONDA) && !defined(PORTA)
 float uExt=vFl.y,uPoca=vFl.z;
 // chuva recente: superfícies molhadas e poças
 float up=sat((N.y-.75)*5.);float w=uExt*uMolhado;if(uExt>.5){float par=sat(1.-abs(N.y)*2.)*.35;alb*=1.-.38*w*max(up,par);rug=mix(rug,rug*.52+.04,w*max(up,par));}
 float cov=max(uExt*.47,uPoca*.45);bool piso=uExt>.5?vP.y<.05:vP.y<.02&&vP.y>-.1||abs(vP.y-.3)<.03||abs(vP.y-4.2)<.05||abs(vP.y-8.4)<.05||abs(vP.y+3.4)<.05||vP.y>12.4;if(cov>0.&&up>.9&&piso){float h=pocaM(vP.xz),T=.735-cov*.34;float e=smoothstep(T,T+.045,h);float borda=smoothstep(T-.12,T,h);alb*=1.-.45*borda;rug=mix(rug,min(rug,.38),borda);if(e>.01){vec2 r=vec2(0.);
  if(uChuva>0.){for(int i=0;i<2;i++){vec2 g=vP.xz*(3.+float(i)*1.7)+float(i)*7.3;vec2 id=floor(g),f=fract(g)-.5;float t0=fract(uTempo*1.3+h12(id));vec2 o=(vec2(h12(id+3.1),h12(id+7.7))-.5)*.5;vec2 d=f-o;float l=length(d);float k=sin((l-t0*.5)*60.)*smoothstep(.08,.0,abs(l-t0*.5))*(1.-t0);r+=d/max(l,.01)*k*.35;}}else r=(texture(tRui,vP.xz*.6+uTempo*.012).rg-.5)*.035;
  n=normalize(mix(n,vec3(r.x,1.,r.y),e));rug=mix(rug,.035,e);alb*=1.-.74*e;met*=1.-e;
  refl=textureLod(uEnv,reflect(normalize(vP-uCam),n),.4).rgb*min(1.,lum(E)/uEnvE);rk=e;
  #ifdef REFLEXO
  if(vP.y<.05&&vP.y>-.2){vec2 s=gl_FragCoord.xy/uTela;s.y=1.-s.y;vec4 q=texture(tRef,s+r*vec2(.9,1.4));refl=mix(refl,q.rgb,q.a);}
  #endif
  }}
 #else
 float uExt=0.;
 #endif
 #ifdef REFLEXO
 #if !defined(SONDA) && !defined(PORTA)
 if(rk<.01&&uExt*uMolhado>.5&&up>.9&&vP.y<.2&&vP.y>-.2){vec2 s=gl_FragCoord.xy/uTela;s.y=1.-s.y;vec4 q=textureLod(tRef,s+n.xz*.10,3.);refl=q.rgb;rk=q.a*.20*sat(1.-rug*1.3);}
 #endif
 #endif
 {vec3 a=dFdx(n),b=dFdy(n);rug=sqrt(sqrt(min(1.,rug*rug*rug*rug+min(.35,.7*(dot(a,a)+dot(b,b))))));if(uExt<.5){gTeto=rk<.01?.8:1.1;if(rk<.01)rug=max(rug,met>.5?.26:.36);}else if(rk<.6&&N.y>.9){gTeto=mix(.16,1.2,rk/.6);if(vP.y<.4)alb*=.62;esp*=.45;}}
 vec3 o=ilumina(vP,N,n,alb,sat(rug),met,E,D,ao,esp,refl,rk);if(!(o.x>=0.&&o.y>=0.&&o.z>=0.))o=vec3(0.);o=min(o,vec3(9.))+emi;
 #if defined(SONDA) || defined(PORTA)
 o=neblina(o,vP,sat(lum(E)*.8));
 #else
 o=neblina(o,vP,vFl.y);
 #endif
 #ifdef DECAL
 sai=vec4(o,al);
 #else
 sai=vec4(min(o,vec3(60.)),1.);
 #endif
}`;
// ---------- personagens (ossos em textura: linha = personagem, 3 texels por osso)
export const persV = COMUM + /* glsl */`
in vec3 position; in vec3 normal; in vec2 uv; in vec4 si; in vec4 sw; 
#ifdef MORFO
in vec3 m0; in vec3 m1; in vec3 m2; in vec3 m3; uniform vec4 uMorfo;
#endif
uniform mat4 viewMatrix, projectionMatrix; uniform highp sampler2D tOss; uniform float uLin, uInfla; out vec3 vP; out vec3 vN; out vec2 vU; out float vAo; flat out float vCam; out vec3 vT; out vec3 vL;
void main(){ivec4 b=ivec4(si+.5);vec4 w=sw/max(.001,sw.x+sw.y+sw.z+sw.w);int l=int(uLin);vec4 a=vec4(0.),c=vec4(0.),d=vec4(0.);for(int i=0;i<4;i++){if(w[i]<=0.)continue;int k=b[i]*3;a+=texelFetch(tOss,ivec2(k,l),0)*w[i];c+=texelFetch(tOss,ivec2(k+1,l),0)*w[i];d+=texelFetch(tOss,ivec2(k+2,l),0)*w[i];}
 vec3 q=position;
 #ifdef MORFO
 q+=m0*uMorfo.x+m1*uMorfo.y+m2*uMorfo.z+m3*uMorfo.w;
 #endif
 q*=2.0479375;
 q+=normal*uInfla;vL=q;vec4 p=vec4(q,1.);vP=vec3(dot(a,p),dot(c,p),dot(d,p));vec3 n=normal;vN=vec3(dot(a.xyz,n),dot(c.xyz,n),dot(d.xyz,n));vU=uv;vAo=1.;vCam=0.;vT=vec3(1.);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
export const persF = COMUM + LUZ + /* glsl */`
in vec3 vP; in vec3 vN; in vec2 vU; in vec3 vL; in float vAo; flat in float vCam; in vec3 vT; out vec4 sai; uniform sampler2D tC, tN; uniform vec3 uE0, uE1; uniform vec3 uRoupa; uniform float uSangue, uMolha; uniform vec3 uFer; uniform float uNormK;
mat3 base(vec3 N,vec3 p,vec2 u){vec3 a=dFdx(p),b=dFdy(p);vec2 c=dFdx(u),d=dFdy(u);vec3 q=cross(b,N),r=cross(N,a);vec3 T=q*c.x+r*d.x,B=q*c.y+r*d.y;float m=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20));return mat3(T*m,-B*m,N);}
void main(){
 vec4 t=texture(tC,vU);if(t.a<.42)discard;vec3 N=dot(vN,vN)>.05?normalize(vN):normalize(cross(dFdx(vP),dFdy(vP)));if(!gl_FrontFacing)N=-N;vec3 m=texture(tN,vU).rgb;vec2 q=(m.rg*2.-1.)*uNormK;vec3 n=normalize(base(N,vP,vU)*vec3(q,sqrt(max(.05,1.-dot(q,q)))));vec3 alb=t.rgb;float rug=clamp(m.b,.2,1.);
 float pele=smoothstep(.012,.05,alb.r-alb.b)*smoothstep(1.02,1.18,alb.r/max(alb.g,.01))*step(rug,.62);
 alb=mix(alb*uRoupa,alb,pele);if(uSangue>0.){float s=texture(tRui,vL.xy*2.3+vL.zz).r;float k=smoothstep(.16,.02,distance(vL,uFer)-s*.11)*uSangue;alb=mix(alb,vec3(.055,.004,.003),k);rug=mix(rug,.28,k*.8);}
 alb*=1.-.25*uMolha;rug*=1.-.25*uMolha;vec3 E=uE0*max(.10,1.+2.*dot(uE1,n))*uEsc*uTinta;
 float sb=.62+.38*sat(N.y*.6+.55);vec3 o=ilumina(vP,N,n,alb,rug,0.,E*sb,uE1*1.1,1.,mix(.8,1.1,pele),vec3(0.),0.);
 // dispersão simples na pele
 vec3 V=normalize(uCam-vP);o+=pele*alb*vec3(.9,.25,.15)*lum(E)*.05*pow(1.-max(dot(n,V),0.),2.);
 if(!(o.x>=0.&&o.y>=0.&&o.z>=0.))o=vec3(0.);sai=vec4(neblina(min(o,vec3(9.)),vP,sat(lum(uE0)*.8)),1.);}`;
// ---------- folhagem instanciada e alambrado
export const folhaV = COMUM + /* glsl */`
in vec3 position; in vec4 normal; in vec2 uv; in vec4 iP; in vec4 iL; uniform mat4 viewMatrix, projectionMatrix; uniform float uTempo, uAlt, uVento; out vec3 vP; out vec3 vN; out vec2 vU; out vec3 vE; out float vD;
void main(){float a=iP.w,c=cos(a),s=sin(a);float e=iL.w*2.55;vec3 p=position*e;p=vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);vec3 n=normal.xyz;n=vec3(c*n.x+s*n.z,n.y,-s*n.x+c*n.z);float k=position.y/uAlt;float f=iP.x*.7+iP.z*.5;float v=(sin(uTempo*1.3+f)+.5*sin(uTempo*2.9+f*2.3+position.x*2.))*uVento;p.x+=v*k*k*uAlt*.05*e;p.z+=v*k*k*uAlt*.028*e;p+=iP.xyz;vP=p;vN=n;vU=uv;vE=dec(iL.rgb);vD=.5+.5*k;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
export const folhaF = COMUM + LUZ + /* glsl */`
in vec3 vP; in vec3 vN; in vec2 vU; in vec3 vE; in float vD; out vec4 sai; uniform sampler2D tPl; 
void main(){
 vec4 t=texture(tPl,vU);if(t.a<.38)discard;vec3 n=normalize(vN);if(!gl_FrontFacing)n=normalize(n+vec3(0.,.8,0.));vec3 alb=t.rgb*(.55+.55*vD);float v=texture(tRui,vP.xz*.03).r;alb*=mix(vec3(1.12,.95,.62),vec3(.9,1.02,.9),v);vec3 E=vE*uEsc*uTinta*(.72+.36*n.y);vec3 o=ilumina(vP,n,n,alb,.72,0.,E,vec3(0.),1.,.5,vec3(0.),0.);sai=vec4(neblina(o,vP,1.),1.);}`;
export const cercaV = COMUM + /* glsl */`in vec3 position; in vec2 uv; in vec3 iE; uniform mat4 viewMatrix, projectionMatrix; out vec3 vP; out vec2 vU; out vec3 vE; void main(){vP=position;vU=uv;vE=iE;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`;
export const cercaF = COMUM + LUZ + /* glsl */`in vec3 vP; in vec2 vU; in vec3 vE; out vec4 sai; 
void main(){vec2 u=vec2(vU.x+vU.y,vU.x-vU.y)/.085;vec2 w=max(fwidth(u),vec2(1e-4));vec2 d=abs(fract(u)-.5);vec2 l=1.-smoothstep(vec2(.055)-w*.5,vec2(.055)+w,.5-d+0.);vec2 k=mix(l,vec2(.11),sat3(vec3(w*1.6,0.)).xy);float a=max(k.x,k.y)*.9;if(a<.02)discard;vec3 n=vec3(0.,.3,.95);float f=texture(tRui,vP.xz*.2+vP.y*.1).r;vec3 alb=mix(vec3(.30,.31,.31),vec3(.16,.075,.035),smoothstep(.45,.75,f));vec3 o=ilumina(vP,n,n,alb,.5,.2,vE*uEsc*uTinta*.55,vec3(0.),1.,.4,vec3(0.),0.);sai=vec4(neblina(o,vP,1.),a);}`;
// ---------- vidro (um quad instanciado por painel)
export const vidroV = COMUM + /* glsl */`in vec3 position; in vec3 iO; in vec3 iU; in vec3 iV; in vec4 iE; in vec4 iH; uniform mat4 viewMatrix, projectionMatrix; out vec3 vP; out vec3 vN; out vec2 vU; out vec2 vM; flat out vec4 vE; flat out vec4 vH; void main(){vP=iO+iU*position.x+iV*position.y;vN=normalize(cross(iU,iV));vU=position.xy;vM=vec2(length(iU),length(iV));vE=iE;vH=iH;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
export const vidroF = COMUM + LUZ + /* glsl */`in vec3 vP; in vec3 vN; in vec2 vU; in vec2 vM; flat in vec4 vE; flat in vec4 vH; out vec4 sai; uniform sampler2D tDec; 
void main(){if(vE.w>2.5)discard;vec3 V=normalize(uCam-vP),n=normalize(vN);if(dot(n,V)<0.)n=-n;vec2 m=vU*vM;float r=texture(tRui,m*.33+vP.xz*.11).r,r2=texture(tRui,m*1.7+vP.zx*.3).g;float sujo=.10+.40*smoothstep(.35,.8,r)+.25*pow(1.-min(1.,min(vU.y,min(min(vU.x,1.-vU.x),1.-vU.y))*7.),2.);
 float al=1.;vec3 tr=vec3(0.);float fis=0.;
 if(vE.w>1.5){vec2 c=vU-.5;float an=atan(c.y,c.x);float q=max(abs(c.x),abs(c.y));float dt=abs(fract(an*1.9+vH.w*7.)-.5)*.34+abs(fract(an*4.3+vH.w*3.)-.5)*.13;if(q<.30+dt)discard;fis=smoothstep(.02,.0,q-.30-dt);}
 else if(vE.w>.5){vec2 c=vH.xy;vec2 u=(m-c*vM)/max(vH.z,.25)+.5;if(u.x>0.&&u.y>0.&&u.x<1.&&u.y<1.){vec4 t=texture(tDec,vec2(.5+u.x*.25,.75+u.y*.25));fis=t.a;if(length(m-c*vM)<vH.w*.02)discard;}}
 vec3 E=vE.rgb*uEsc*uTinta;float nv=max(dot(n,V),.0);float F=.04+.96*pow(sat(1.-nv),5.);vec3 env=textureLod(uEnv,reflect(-V,n),.6).rgb*mix(.35,1.,sat(lum(E)/uEnvE));vec3 o=vec3(.16,.165,.15)/PI*E*sujo*(1.3+r2)+env*F;
 for(int i=0;i<NL;i++){vec4 c=uLc[i];if(c.w<=0.)continue;vec3 d=uLp[i].xyz-vP;float l2=dot(d,d);if(l2>uLp[i].w*uLp[i].w)continue;vec3 L=d/sqrt(l2);float at=1./(l2+.06);if(uLd[i].w>-1.){float ca=dot(-L,uLd[i].xyz);at*=smoothstep(uLd[i].w,1.,ca);}float nh=max(dot(n,normalize(L+V)),0.);o+=c.rgb*c.w*at*(sujo*.03+min(20.,ggx(nh,.05))*.02+fis*.06);}
 o+=fis*(E*.16+.0);float a=sat(sujo*.42+F+fis*.5);sai=vec4(o,a);}`;
// ---------- céu
export const ceuV = COMUM + `in vec3 position; uniform mat4 viewMatrix, projectionMatrix; out vec3 vD; void main(){vD=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}`;
export const ceuF = COMUM + /* glsl */`in vec3 vD; out vec4 sai; uniform sampler2D tRui; uniform float uTempo, uNoite; uniform vec3 uSol;
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*texture(tRui,p).r;p=p*2.07+vec2(.37,.11);a*=.5;}return s;}
void main(){vec3 d=normalize(vD);float y=max(d.y,0.);vec2 p=d.xz/(y+.16);vec2 w=vec2(uTempo*.0011,uTempo*.0005);float n=fb(p*.055+w),n2=fb(p*.13+w*1.7+n*.16);float s=max(dot(d,uSol),0.);float den=smoothstep(.30,.68,n*.62+n2*.42);
 vec3 claro=vec3(.98,1.04,1.12),esc=vec3(.40,.455,.53);vec3 c=mix(claro,esc,den)*mix(.82,1.12,y);float br=smoothstep(.62,.28,n);c+=vec3(1.05,.92,.74)*(pow(s,7.)*.75+pow(s,60.)*2.2*(1.-den*.75)+pow(s,900.)*9.*br);c=mix(c,vec3(.14,.27,.46)*1.3,br*.34*smoothstep(.05,.4,y)*(1.-pow(s,4.)*.6));float hz=exp(-y*9.);c=mix(c,vec3(.66,.72,.78)+vec3(.28,.2,.1)*pow(s,3.),hz*.85);
 vec3 nt=vec3(.010,.014,.022)*(1.+1.5*n2)+vec3(.050,.026,.012)*exp(-y*4.)*(.6+n);c=mix(c,nt,uNoite);if(d.y<0.)c*=.35;sai=vec4(c,1.);}`;
// ---------- partículas (billboards instanciados)
export const partV = COMUM + /* glsl */`in vec3 position; in vec4 iP; in vec4 iC; in vec4 iR; uniform mat4 viewMatrix, projectionMatrix; out vec2 vU; out vec4 vC; flat out float vTp; out float vZ; out vec3 vP; void main(){vec4 v=viewMatrix*vec4(iP.xyz,1.);float c=cos(iR.x),s=sin(iR.x);vec2 q=position.xy*iP.w*2.;q=vec2(c*q.x-s*q.y,s*q.x+c*q.y);if(iR.z>0.){vec3 w=mat3(viewMatrix)*vec3(0.,-1.,0.);vec2 d=normalize(w.xy+1e-4);q=position.x*iP.w*vec2(d.y,-d.x)*.5+position.y*d*iR.z;}v.xy+=q;vU=position.xy+.5;vC=iC;vTp=iR.y;vZ=-v.z;vP=iP.xyz;gl_Position=projectionMatrix*v;}`;
export const partF = COMUM + LUZ + /* glsl */`in vec2 vU; in vec4 vC; flat in float vTp; in float vZ; in vec3 vP; out vec4 sai; uniform sampler2D tDep; uniform vec2 uTela, uNF;
void main(){vec2 c=vU-.5;float r=length(c)*2.;float a=0.;vec3 o=vC.rgb;int t=int(vTp+.5);
 if(t==0){float n=texture(tRui,vU*.35+vP.xz*.13).r*.7+texture(tRui,vU*.9+vP.xy*.2).g*.3;a=smoothstep(1.,.15,r+ (n-.5)*.9)*.9;}else if(t==1)a=smoothstep(1.,.0,r);else if(t==2){a=smoothstep(1.,.6,r);}else if(t==3){float an=atan(c.y,c.x);float n=texture(tRui,vec2(an*.5,vP.x*.3+vP.z)).r;a=smoothstep(.55+n*.9,.0,r);}else if(t==4){a=smoothstep(1.,.2,abs(c.x)*2.)*smoothstep(.5,.3,abs(c.y));}else a=step(r,1.);
 #ifdef SUAVE
 float z=texture(tDep,gl_FragCoord.xy/uTela).r;float l=uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x));a*=clamp((l-vZ)*(t==0?2.5:12.),0.,1.);
 #endif
 a*=vC.a;if(a<.003)discard;if(t!=3&&t!=5){vec3 E=o*uEsc*uTinta;for(int i=0;i<NL;i++){vec4 k=uLc[i];if(k.w<=0.)continue;vec3 d=uLp[i].xyz-vP;float l2=dot(d,d);if(l2>uLp[i].w*uLp[i].w)continue;float at=1./(l2+.25);if(uLd[i].w>-1.)at*=smoothstep(uLd[i].w,1.,dot(-d/sqrt(l2),uLd[i].xyz))*1.5;E+=k.rgb*k.w*at*.07*(t==0?1.:.6);}o=E;}
 sai=vec4(o*a,t==3||t==5?0.:a);}`;
export const profF = `precision highp float; out vec4 sai; void main(){sai=vec4(1.);}`;
export const profPersF = `precision highp float; in vec2 vU; out vec4 sai; uniform sampler2D tC; void main(){if(texture(tC,vU).a<.42)discard;sai=vec4(1.);}`;
export const profFolhaF = `precision highp float; in vec2 vU; out vec4 sai; uniform sampler2D tPl; void main(){if(texture(tPl,vU).a<.38)discard;sai=vec4(1.);}`;
// ---------- poes
export const telaV = `in vec3 position; out vec2 v; void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;
export const reduzF = COMUM + `in vec2 v; out vec4 s; uniform sampler2D t; uniform vec2 px; uniform float lim; void main(){vec3 a=texture(t,v+px*vec2(-.5,-.5)).rgb,b=texture(t,v+px*vec2(.5,-.5)).rgb,c=texture(t,v+px*vec2(-.5,.5)).rgb,d=texture(t,v+px*vec2(.5,.5)).rgb;if(lim>0.){a/=1.+lum(a)*lim;b/=1.+lum(b)*lim;c/=1.+lum(c)*lim;d/=1.+lum(d)*lim;}s=vec4(min((a+b+c+d)*.25,vec3(30.)),1.);}`;
export const sobeF = COMUM + `in vec2 v; out vec4 s; uniform sampler2D t,t2; uniform vec2 px; uniform float k; void main(){vec3 c=texture(t,v).rgb*.25;c+=(texture(t,v+px*vec2(1.,0.)).rgb+texture(t,v-px*vec2(1.,0.)).rgb+texture(t,v+px*vec2(0.,1.)).rgb+texture(t,v-px*vec2(0.,1.)).rgb)*.125;c+=(texture(t,v+px).rgb+texture(t,v-px).rgb+texture(t,v+px*vec2(1.,-1.)).rgb+texture(t,v+px*vec2(-1.,1.)).rgb)*.0625;s=vec4(c*k+texture(t2,v).rgb,1.);}`;
export const ssaoF = COMUM + /* glsl */`in vec2 v; out vec4 s; uniform sampler2D tDep; uniform vec2 uNF; uniform vec4 uP; uniform vec2 px; uniform float uQ;
float Z(vec2 u){float z=texture(tDep,u).r;return uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x));} vec3 P(vec2 u){float z=Z(u);return vec3((u*2.-1.)*uP.xy*z,-z);}
void main(){vec3 p=P(v);if(-p.z>45.){s=vec4(1.,-p.z,0.,1.);return;}vec3 a=P(v+vec2(px.x,0.))-p,a2=p-P(v-vec2(px.x,0.)),b=P(v+vec2(0.,px.y))-p,b2=p-P(v-vec2(0.,px.y));a=abs(a.z)<abs(a2.z)?a:a2;b=abs(b.z)<abs(b2.z)?b:b2;vec3 n=normalize(cross(a,b));float g=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));float R=.42,rs=min(.16,R/(-p.z*uP.y*2.));float o=0.;int N=uQ>1.?14:8;for(int i=0;i<N;i++){float f=(float(i)+g)/float(N);float an=f*6.2832*3.+g*6.28;vec2 q=v+vec2(cos(an)*uP.y/uP.x,sin(an))*rs*(.08+f*.92);vec3 d=P(q)-p;float l=dot(d,d);o+=max(0.,dot(n,d)*inversesqrt(l+1e-4)-.12)*smoothstep(R*R*2.2,0.,l);}s=vec4(sat(1.-o/float(N)*2.3),-p.z,0.,1.);}`;
export const borraAoF = COMUM + `in vec2 v; out vec4 s; uniform sampler2D t; uniform vec2 px; void main(){vec2 c=texture(t,v).rg;float a=0.,w=0.;for(int y=-2;y<2;y++)for(int x=-2;x<2;x++){vec2 q=texture(t,v+(vec2(x,y)+.5)*px).rg;float k=exp(-abs(q.y-c.y)*6./(.3+c.y*.15))+.001;a+=q.x*k;w+=k;}s=vec4(a/w,c.y,0.,1.);}`;
export const volF = COMUM + /* glsl */`in vec2 v; out vec4 s; uniform sampler2D tDep; uniform highp sampler3D tVol; uniform vec2 uNF; uniform vec4 uP; uniform mat4 uInv; uniform vec3 uCam; uniform vec4 uLp0,uLc0,uLd0; uniform vec4 uLpM,uLcM; uniform float uDen, uEsc, uTempo, uVolOn; uniform sampler2DShadow tSom; uniform mat4 uSomM; uniform float uSomOn; uniform vec3 uTinta; uniform sampler2D tRui;
float yv(float y){float g=y<-.35?0.:y<4.05?1.:y<8.25?2.:y<12.45?3.:4.;float a=g<.5?-2.95:g<1.5?.4:g<2.5?4.6:g<3.5?8.8:13.1;float b=g<.5?-1.95:g<1.5?1.4:g<2.5?5.6:g<3.5?9.8:14.8;float c=g<.5?-.85:g<1.5?2.9:g<2.5?7.1:g<3.5?11.4:18.5;float t=y<b?clamp((y-a)/(b-a),0.,1.):1.+clamp((y-b)/(c-b),0.,1.);return (g*3.+t+.5)/15.;}
void main(){float z=texture(tDep,v).r;float l=uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x));vec3 d=vec3((v*2.-1.)*uP.xy,-1.);float dl=length(d);d=mat3(uInv)*d/dl;float T=min(l*dl,uVolOn>.5?26.:15.);float g=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uTempo*7.13);vec3 o=vec3(0.);float tr=1.;float dt=T/float(NP);for(int i=0;i<NP;i++){float t=(float(i)+g)*dt;vec3 p=uCam+d*t;float poe=.65+.7*texture(tRui,p.xz*.06+vec2(p.y*.09,uTempo*.006)).r;float k=uDen*poe;vec3 L=vec3(0.);if(uVolOn>.5){L+=dec(texture(tVol,vec3((p.x+64.)/1.25+.5,0.,0.)/vec3(103.,1.,1.)+vec3(0.,((p.z+48.)/1.25+.5)/81.,yv(p.y))).rgb)*uEsc*uTinta*.080;}
 if(uLc0.w>0.){vec3 q=uLp0.xyz-p;float l2=dot(q,q);vec3 Q=q/sqrt(l2);float ca=dot(-Q,uLd0.xyz);if(ca>uLd0.w){float an=acos(min(1.,ca));float a=smoothstep(uLd0.w,1.,ca)*(.25+1.5*exp(-an*an*55.))/(l2+.25);if(uSomOn>.5){vec4 w=uSomM*vec4(p,1.);if(w.w>0.){vec3 c=w.xyz/w.w*.5+.5;c.z-=.001;if(c.z<1.)a*=texture(tSom,c);}}float ph=.35+1.1*pow(max(0.,dot(Q,d)*-.5+.5),2.);L+=uLc0.rgb*uLc0.w*a*.11*ph;}}
 if(uLcM.w>0.){vec3 q=uLpM.xyz-p;L+=uLcM.rgb*uLcM.w*.03/(dot(q,q)+.3);}
 o+=L*k*dt*tr;tr*=exp(-k*dt*.35);}s=vec4(o,tr);}`;
export const borraVolF = COMUM + `in vec2 v; out vec4 s; uniform sampler2D t; uniform vec2 px; void main(){vec4 c=texture(t,v)*.25;for(int i=0;i<4;i++){vec2 d=vec2(i%2==0?1.:-1.,i<2?1.:-1.);c+=texture(t,v+px*d*1.5)*.0875+texture(t,v+px*(i<2?vec2(d.x*1.5,0.):vec2(0.,d.x*1.5)))*.1;}s=c;}`;
export const finalF = COMUM + /* glsl */`in vec2 v; out vec4 s; uniform sampler2D tCena,tBri,tChr,tAo,tVolu,tDep,tRui,tSuj; uniform vec2 uTela,uRes; uniform vec4 uP; uniform float uExp,uGanho,uTempo,uK,uFish,uAb,uGrao,uComp,uVin,uBri,uDano,uTurvo,uCego,uVerm,uNitidez,uSuj,uQuadro,uDesat,uPim,uLimp; uniform vec4 uMov; uniform float uQ; uniform vec3 uWB;
vec2 olho(vec2 c,float k){ // c em [-1,1] com proporção; reprojeção retilínea→grande-angular
 float r=length(c);if(r<1e-4)return c*k;return c;}
vec2 dist(vec2 u,float am){vec2 a=vec2(uP.x/uP.y,1.);vec2 c=(u*2.-1.)*a;float R=length(a);float r=length(c)/R;float tm=atan(length(uP.xy));float f=tan(r*tm)/tan(tm)/max(r,1e-4);float g=mix(1.,f,am);return c*g/a*.5+.5;}
vec3 cena(vec2 u){vec3 c=texture(tCena,u).rgb;
 #ifdef AO
 c*=mix(1.,texture(tAo,u).r,.85);
 #endif
 #ifdef VOLU
 vec4 w=texture(tVolu,u);c=c*w.a+w.rgb;
 #endif
 return c;}
vec3 tom(vec3 x){x=x*uExp*uWB;x=max(x-.0002,0.);float gI=smoothstep(.05,.22,uGanho);x*=1.+1.7*gI*exp(-lum(x)*11.);float l=lum(x)+1e-5;const float W=5.5;float r=l*(1.+l/(W*W))/(1.+l);vec3 a=x*(r/l);vec3 b=x*(1.+x/(W*W))/(1.+x);x=mix(a,b,.6);x=pow(x,vec3(mix(1.24,1.04,gI)));return sat3(x*mix(1.16,1.10,gI));}
void main(){vec2 u=v;float q=floor(uTempo*24.);
 // tremor de quadro/erro de compressão
 vec2 bl=floor(v*uRes/8.);float er=step(.9985-uComp*.0008-uDano*.02,h12(vec2(bl.y*.71+floor(bl.x/9.),q)));u.x+=er*(h12(vec2(bl.y,q+3.))-.5)*.008*uComp;
 vec2 d=dist(u,uFish);vec2 c=v-.5;float r2=dot(c*vec2(uP.x/uP.y,1.),c*vec2(uP.x/uP.y,1.));vec3 o=vec3(0.);
 vec2 mv=uMov.xy+uMov.zw*c*2.;float ml=length(mv);vec2 ca=c*r2*uAb*.018;int N=uQ<.5?3:uQ<1.5?5:8;if(ml<.0012)N=1;float g=h12(gl_FragCoord.xy+uTempo*61.);
 if(N==1){o.r=cena(d+ca).r;vec3 m=cena(d);o.g=m.g;o.b=cena(d-ca*1.15).b;}else{for(int i=0;i<N;i++){vec2 k=mv*((float(i)+g)/float(N)-.5);vec2 e=d+k;if(i%2==0||uQ<.5){vec3 m=cena(e);o+=vec3(cena(e+ca).r,m.g,m.b);}else{vec3 m=cena(e);o+=vec3(m.r,m.g,cena(e-ca).b);}}o/=float(N);}
 if(uTurvo>.01){vec3 b=vec3(0.);for(int i=0;i<9;i++){float a=float(i)*2.4+g;b+=texture(tCena,d+vec2(cos(a),sin(a)*uP.x/uP.y)*.016*uTurvo*sqrt(float(i)/8.)).rgb;}o=mix(o,b/9.,sat(uTurvo));}
 // nitidez exagerada do sensor
 if(uNitidez>0.){vec2 p=1./uRes;vec3 b=(texture(tCena,d+vec2(p.x,0.)).rgb+texture(tCena,d-vec2(p.x,0.)).rgb+texture(tCena,d+vec2(0.,p.y)).rgb+texture(tCena,d-vec2(0.,p.y)).rgb)*.25;vec3 m=texture(tCena,d).rgb;float e=lum(m)-lum(b);o*=1.+clamp(e/(lum(m)+.02),-.45,.45)*uNitidez;o=max(o,0.);}
 vec3 br=texture(tBri,d).rgb;o+=br*uBri;
 // poeira e gota na lente acendem com luz forte
 vec3 su=texture(tSuj,vec2(v.x,v.y)).rgb;o+=(br*.9)*su*uSuj;
 o=tom(o);
 // crominância em baixa resolução (4:2:0) + blocos 8x8
 float Y=lum(o);if(uComp>0.){vec3 ch=tom(texture(tChr,dist((floor(v*uRes/4.)+.5)*4./uRes,uFish)).rgb);float Yc=lum(ch)+1e-3;vec3 cr=ch-Yc;o=mix(o,max(vec3(0.),Y+cr*min(1.6,Y/Yc)),.72*uComp);float bn=(h12(bl+q*.37)-.5)*.010*uComp*(1.-Y*.6);o+=bn*smoothstep(.0,.25,1.-Y);o=mix(o,floor(o*52.+.5)/52.,.38*uComp*smoothstep(.45,.05,Y));}
 Y=lum(o);o=mix(vec3(Y),o,1.-uDesat);o=mix(o,o*vec3(.97,1.005,1.02)+vec3(.006,.009,.010),.9);o=(o-.5)*1.05+.5;
 // granulação aumenta com o ganho do sensor
 float gz=uGrao*(.030+uGanho*.075)*(1.15-Y*.8)*mix(.22,1.,smoothstep(0.,.20,Y));vec2 gp=floor(gl_FragCoord.xy*uK);vec3 gr=vec3(h12(gp+q*17.1),h12(gp+q*17.1+41.3),h12(gp+q*17.1+97.7))-.5;o+=(gr.g+.45*(gr-gr.g))*gz;o+=(h12(vec2(gp.y,q))-.5)*.012*uGanho*uGrao;
 float vg=1.-uVin*.62*smoothstep(.16,1.1,r2);o*=vg;float borda=smoothstep(.92,1.10,length(c*vec2(uP.x/uP.y,1.))/length(vec2(uP.x/uP.y,1.)*.5));o*=1.-borda*.85*uVin;
 if(uDano>0.){float k=smoothstep(.05,.55,r2)*uDano;o=mix(o,o*vec3(.75,.30,.27),k);}if(uVerm>0.)o=mix(o,vec3(lum(o))*vec3(.9,.82,.8),uVerm);if(uCego>0.){float n=texture(tRui,v*1.3+uTempo*.02).r;o=mix(o,vec3(.62,.38,.16)*(.35+n*.5),sat(uCego*(1.1-n*.5)));}
 o*=1.-uPim;vec3 gm=pow(sat3(o),vec3(1./2.2));gm=mix(gm,gm*gm*(3.-2.*gm),mix(.55,.30*smoothstep(.04,.42,lum(gm)),smoothstep(.05,.22,uGanho)));s=vec4(gm,1.);if(uLimp>.5)s.rgb=s.rgb;}`;
