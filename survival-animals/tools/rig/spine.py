import sys
from glb import *; from geo import *
ends={'sentinel':(2735,4995),'alligator':(163,171),'asiatico':(9204,91),'pampa':(2024,757),'austriaco':(8434,66),'rhino':(7824,15),'hauro':(7883,5304),'caravela':(1984,3416),'mortheiro':(7043,9043),'orodormeu':(7641,11)}
import json
out={}
nomes=sys.argv[1:] or list(ends)
if sys.argv[1:]:
    import os
    if os.path.exists('spine_raw.json'): out=json.load(open('spine_raw.json'))
for n in nomes:
    m=mesh(f'in/{n}.glb'); V,inv=weld(m['P']); F=inv[m['F']]; S=Surf(V,F)
    a,b=ends[n]; f=(S.geod(a)-S.geod(b)); f=(f-f.min())/(f.max()-f.min())
    C=[]
    for iso in np.linspace(.01,.99,99):
        L=max(S.loops(f,iso),key=lambda l:l['len']); p=L['pts'].reshape(-1,3); C.append([iso,*L['c'],L['len'],p[:,1].min(),p[:,1].max()])
    C=np.array(C); out[n]=C.tolist(); print(n); print(C[::4].round(2))
json.dump(out,open('spine_raw.json','w'))
