import sys
from glb import *; from geo import *
toe={'sentinel':dict(fl=[31],fr=[4783],hl=[27],hr=[4806]),'alligator':dict(fl=[432],fr=[12140],hl=[5318],hr=[14774])}
for n in ['sentinel','alligator']:
    m=mesh(f'in/{n}.glb'); V,inv=weld(m['P']); F=inv[m['F']]; S=Surf(V,F)
    for k,t in toe[n].items():
        d=S.geod(t[0]); print(n,k,V[t[0]].round(2))
        for iso in np.arange(.1,2.6,.1):
            L=sorted(S.loops(d,iso),key=lambda l:-l['len'])[:3]
            print('  %.1f'%iso,' | '.join('%.2f @ %s'%(l['len'],l['c'].round(2)) for l in L if l['len']>.1))
