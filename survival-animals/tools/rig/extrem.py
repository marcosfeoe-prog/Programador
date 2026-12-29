import sys
from glb import *; from geo import *
for n in ['sentinel','alligator']:
    m=mesh(f'in/{n}.glb'); V,inv=weld(m['P']); F=inv[m['F']]; S=Surf(V,F)
    src=np.argmin(np.linalg.norm(V-np.array([0,1.6,0.5]),axis=1)); d=S.geod(src)
    nb=S.W.tolil().rows; lm=[i for i in range(S.n) if all(d[i]>=d[j] for j in nb[i])]
    # maximos em vizinhanca de raio .35
    lm=[i for i in lm if d[i]>=d[np.linalg.norm(V-V[i],axis=1)<.3].max()-1e-9]
    print(n,'src',V[src]); 
    for i in sorted(lm,key=lambda i:-d[i]): print('  ext',i,V[i].round(2),d[i].round(2))
