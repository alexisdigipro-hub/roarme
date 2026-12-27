# python3 go.py <pack> [names] draws the frames in /tmp/rig, python3 enc.py <pack> [names] makes the films. Needs numpy, opencv-python-headless, pillow
import sys; from rig import *; import moves, boxes; from multiprocessing import Pool; import importlib
N='heart like joy fire clap dynamite hearteyes love kiss wow sad cry pray ok strong down tada hundred cool think angry party eyes camera mind skull check rocket crown lion'.split()
SLOW={'sad':84,'think':90,'cool':84,'pray':84,'wow':78,'love':78,'kiss':72,'angry':78,'party':78,'eyes':78,'rocket':84,'crown':72,'lion':78,'check':66,'ok':78,'strong':78}
PRE=int(os.environ.get('PRE','0'))      # only so many frames of each, for a look
ROOT='/tmp/pre' if PRE else '/tmp/rig'
class Ctx: pass
def ctx(pack,n):
    c=Ctx(); c.pack=pack; c.a=load(pack,n); c.T=boxes.T[pack].get(n,{}); c.dt=dist(c.a); c.bit=bits(pack,boxes.T[pack])
    if n in('mind','rocket'): r=[Bit(a) for a,_ in comps(load(pack,'mind'),.002,.05)]; c.puffs=r or [c.bit['star']]
    if n=='fire': c.fl=Bit(cut(c.a,c.T['inner']) if not c.T.get('whole') else c.a)
    return c
def one(j):
    cv2.setNumThreads(1); pack,n=j; c=ctx(pack,n); d=getattr(moves,n)(c); F=SLOW.get(n,60); o=f'{ROOT}/{pack}/{n}'; os.makedirs(o,exist_ok=True); [os.remove(f'{o}/{x}') for x in os.listdir(o)]; ed=0
    for f in (range(F) if not PRE else [k*F//PRE for k in range(PRE)]):
        cv=np.zeros((W,W,4),np.float32); d(cv,f/F); ed=max(ed,cv[:3,:,3].max(),cv[-3:,:,3].max(),cv[:,:3,3].max(),cv[:,-3:,3].max()); cv=cv2.resize(cv,(OUT,OUT),interpolation=cv2.INTER_AREA); A=cv[...,3:]
        cv2.imwrite(f'{o}/{f:03}.png',np.dstack([np.clip(cv[...,:3]/np.maximum(A,1e-4),0,1)*255,A*255]).round().astype(np.uint8),[cv2.IMWRITE_PNG_COMPRESSION,1])
    return f'{pack}/{n} edge {ed:.2f}'
def sheet(pack,ns,out,k=8,s=180):
    o=np.full((len(ns)*s,k*s,3),130,np.uint8)
    for r,n in enumerate(ns):
        d=f'{ROOT}/{pack}/{n}'; L=sorted(os.listdir(d)); F=len(L)
        for q in range(k): a=cv2.resize(cv2.imread(f'{d}/{L[q*F//k]}',-1),(s,s),interpolation=cv2.INTER_AREA).astype(np.float32); A=a[...,3:]/255; o[r*s:r*s+s,q*s:q*s+s]=a[...,:3]*A+130*(1-A)
    cv2.imwrite(out,o,[1,85])
if __name__=='__main__':
    pack=sys.argv[1]; ns=sys.argv[2:] or N
    boxes.T[pack]; [png(pack,x) for x in N]
    with Pool(4) as p:
        for r in p.imap_unordered(one,[(pack,n) for n in ns]): print(r)
    for i in range(0,len(ns),10): sheet(pack,ns[i:i+10],f'{ROOT}/{pack}-{i//10}.jpg')
