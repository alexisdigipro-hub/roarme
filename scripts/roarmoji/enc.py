import io,os,sys; from PIL import Image; import numpy as np, cv2; from multiprocessing import Pool
S=256
def frames(d):
    r=[]
    for x in sorted(os.listdir(d)):
        a=cv2.imread(f'{d}/{x}',-1).astype(np.float32); A=a[...,3:]/255; p=cv2.resize(np.dstack([a[...,:3]*A,A]),(S,S),interpolation=cv2.INTER_AREA); A=p[...,3:]
        c=np.where(A>.1,p[...,:3]/np.maximum(A,1e-3),0); w=(A>.1).astype(np.float32); acc=c.copy(); W=w.copy()
        for sg in (1,2,4,8,16):
            bw=cv2.GaussianBlur(w,(0,0),sg)[...,None]; bc=cv2.GaussianBlur(c*w,(0,0),sg)/np.maximum(bw,1e-4); new=(W<.5)&(bw>.02); acc=np.where(new,bc,acc); W=np.where(new,1,W)
        r.append(Image.fromarray(np.dstack([np.clip(np.where(W>.5,acc,128)[...,::-1],0,255),np.where(A<.03,0,A)*255]).round().astype(np.uint8)))
    return r
def go(j):
    cv2.setNumThreads(1); pack,n=j; g=frames(f'/tmp/rig/{pack}/{n}'); o=f'/home/user/roarme/public/rx/{pack}'; os.makedirs(o,exist_ok=True); f=f'{o}/{n}.avif'
    g[0].save(f,'AVIF',save_all=True,append_images=g[1:],duration=33,loop=0,quality=45,speed=6,max_threads=1); return n,len(g),os.path.getsize(f)//1024
if __name__=='__main__':
    p=sys.argv[1]; ns=sys.argv[2:] or sorted(x for x in os.listdir(f'/tmp/rig/{p}')); r=Pool(4).map(go,[(p,n) for n in ns],1); print(r, sum(x[2] for x in r))
