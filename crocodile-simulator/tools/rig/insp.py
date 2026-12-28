import sys
from glb import *; from PIL import Image; import io
from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
for n in sys.argv[1:] or ['sentinel','alligator','asiatico','pampa','austriaco','rhino','hauro','caravela','mortheiro','mawsonia']:
    m=mesh(f'in/{n}.glb')
    for k in ['base','normal','mr']:
        im=Image.open(io.BytesIO(m[k])); print(n,k,im.size,im.mode); im.convert('RGB').save(f'in/{n}_{k}.png')
        a=np.asarray(im.convert('RGB')).reshape(-1,3); print('  mean',a.mean(0),'std',a.std(0))
    P,F=m['P'],m['F']
    u,inv=np.unique(np.round(P,5),axis=0,return_inverse=True); inv=inv.ravel(); f=inv[F]
    e=np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]); es=np.sort(e,1); ue,c=np.unique(es,axis=0,return_counts=True)
    print(n,'welded',len(u),'tris',len(F),'edgecounts',np.unique(c,return_counts=True),'degenerate',(f[:,0]==f[:,1]).sum())
    g=coo_matrix((np.ones(len(ue)),(ue[:,0],ue[:,1])),shape=(len(u),)*2); k,l=connected_components(g,False); s=np.bincount(l); print('  comps',k,np.sort(s)[::-1][:20])
