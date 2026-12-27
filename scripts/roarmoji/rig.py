# RoarMoji motion: one picture bent, turned and squeezed from inside, its parts by boxes (0-100), small copies thrown off
import cv2, numpy as np, math, os, sys, subprocess
SRC='/mnt/project-files/roaries/pack'; WEB='/home/user/roarme/src/assets/rx'
OUT=288; SS=2; W=OUT*SS; SPAN=1.28; U=100*SPAN/W      # canvas is 1.28 of the still picture
yy,xx=np.mgrid[0:W,0:W].astype(np.float32); GX=(xx+.5)*U-14; GY=(yy+.5)*U-14
Q=640
def png(pack,n):
    p=f'/tmp/rigsrc/{pack}-{n}.png'
    if not os.path.exists(p): os.makedirs('/tmp/rigsrc',exist_ok=True); open(p,'wb').write(open(f'{SRC}/{pack}-{n}.png','rb').read())
    return cv2.imread(p,cv2.IMREAD_UNCHANGED)
def bb(al): m=al>24; X=np.where(m.any(0))[0]; Y=np.where(m.any(1))[0]; return X[0],Y[0],X[-1]+1,Y[-1]+1
def pre(a): a=a.astype(np.float32)/255; a[...,:3]*=a[...,3:]; return a
def load(pack,n):
    """the big original, in the very frame of the still picture the app has"""
    a=pre(png(pack,n)); w=cv2.imread(f'{WEB}/{pack}/{n}.webp',cv2.IMREAD_UNCHANGED); s=w.shape[1]
    b=bb((a[...,3]*255)); c=bb(w[...,3]); k=Q/s
    x0,y0,x1,y1=[v*k for v in c]; sx=(x1-x0)/(b[2]-b[0]); sy=(y1-y0)/(b[3]-b[1])
    f=max(1,int(1/sx)); 
    if f>1: a=cv2.resize(a,None,fx=1/f,fy=1/f,interpolation=cv2.INTER_AREA); b=[v/f for v in b]; sx*=f; sy*=f
    return cv2.warpAffine(a,np.float32([[sx,0,x0-b[0]*sx],[0,sy,y0-b[1]*sy]]),(Q,Q),flags=cv2.INTER_LINEAR if sx>.8 else cv2.INTER_AREA)
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def keys(t,*k):
    for (a,x),(b,y) in zip(k,k[1:]):
        if t<=b: u=max(0,(t-a)/(b-a)); u=u*u*(3-2*u); return x+(y-x)*u
    return k[-1][1]
def spr(t,t0,f,d): return 0. if t<t0 else math.exp(-d*(t-t0))*math.sin(2*math.pi*f*(t-t0))
S=lambda t,n=1,p=0: math.sin(2*math.pi*(n*t+p))
C=lambda t,n=1,p=0: math.cos(2*math.pi*(n*t+p))
hump=lambda t,a,b: math.sin(math.pi*(t-a)/(b-a))**2 if a<t<b else 0.
hop=lambda t,a,b: math.sin(math.pi*(t-a)/(b-a)) if a<t<b else 0.
def _sc(d,h,m,s):
    e=np.abs(d); sh=s*h; r=np.where(e<=sh,e/s,np.where(e<h+m,h+(e-sh)*m/max(h+m-sh,1e-3),e)); return np.sign(d)*r
class P:
    """where each point of the canvas looks in the picture; the last called is the outermost, so call from the outside in"""
    def __init__(s): s.x=GX.copy(); s.y=GY.copy()
    def g(s,px=50,py=50,rot=0,sx=1,sy=1,dx=0,dy=0,skx=0):
        x=s.x-px-dx; y=s.y-py-dy; c,q=math.cos(math.radians(-rot)),math.sin(math.radians(-rot)); u=(x*c-y*q); v=(x*q+y*c)/sy; s.x=(u-skx*v)/sx+px; s.y=v+py; return s
    def l(s,b,m=8,rot=0,sx=1,sy=1,dx=0,dy=0,piv=None):
        x0,y0,x1,y1=b; cx,cy=(x0+x1)/2,(y0+y1)/2; hw,hh=(x1-x0)/2,(y1-y0)/2; sx=min(sx,1+.75*m/hw); sy=min(sy,1+.75*m/hh)
        wt=lambda x,y:1-ss(0,1,np.hypot(np.maximum(np.abs(x-cx)-hw,0),np.maximum(np.abs(y-cy)-hh,0))/m)
        if rot or dx or dy:
            px,py=piv or (cx,cy); w=wt(s.x-dx*.5,s.y-dy*.5); r=-np.radians(rot)*w; X=s.x-px-dx*w; Y=s.y-py-dy*w; c,q=np.cos(r),np.sin(r); s.x=X*c-Y*q+px; s.y=X*q+Y*c+py
        if sx!=1 or sy!=1:
            X,Y=s.x-cx,s.y-cy; wy=1-ss(0,1,np.maximum(np.abs(Y)-hh,0)/m); wx=1-ss(0,1,np.maximum(np.abs(X)-hw,0)/m)
            nx=X+(_sc(X,hw,m,sx)-X)*wy; ny=Y+(_sc(Y,hh,m,sy)-Y)*wx; s.x=nx+cx; s.y=ny+cy
        return s
    def spin(s,cx,cy,r,deg,m=1.2,ry=1):
        X,Y=s.x-cx,(s.y-cy)/ry; w=1-ss(r-m,r,np.hypot(X,Y)); a=-np.radians(deg)*(w>0); 
        c,q=np.cos(a),np.sin(a); nx,ny=X*c-Y*q,X*q+Y*c; s.x=np.where(w>0,nx+cx,s.x); s.y=np.where(w>0,ny*ry+cy,s.y); return s
    def turn(s,cx,cy,r,ax,ay=0):     # as a ball turns: the middle travels, the rim stays
        d=np.sqrt(np.clip(1-((s.x-cx)**2+(s.y-cy)**2)/(r*r),0,1)); d=d*(2-d)*.75; s.x=s.x-ax*d; s.y=s.y-ay*d; return s
    def bend(s,px,py,deg,w):         # w(x,y) 0..1 how much of a point follows
        k=w(s.x,s.y); a=-np.radians(deg)*k; X,Y=s.x-px,s.y-py; c,q=np.cos(a),np.sin(a); s.x=X*c-Y*q+px; s.y=X*q+Y*c+py; return s
    def off(s,fx,fy): x,y=s.x,s.y; s.x=x-fx(x,y); s.y=y-fy(x,y); return s
    def draw(s,a): 
        k=a.shape[1]/100; return cv2.remap(a,(s.x*k-.5).astype(np.float32),(s.y*k-.5).astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT,borderValue=(0,0,0,0))
def over(cv,w,o=1):
    w=w*o if o!=1 else w; cv*=1-w[...,3:]; cv+=w
class Bit:
    """a small thing thrown off: its picture cut to its own edges"""
    def __init__(s,a):
        b=bb(a[...,3]*255); a=a[b[1]:b[3],b[0]:b[2]]; k=150/max(a.shape[:2]); s.a=cv2.copyMakeBorder(cv2.resize(a,None,fx=k,fy=k,interpolation=cv2.INTER_AREA),3,3,3,3,cv2.BORDER_CONSTANT,value=(0,0,0,0)); s.k=max(s.a.shape[:2])
    def at(s,cv,x,y,z,rot=0,o=1,sx=1,sy=1):
        if z<=.3 or o<=.01: return
        f=z/U/s.k; c,q=math.cos(math.radians(rot)),math.sin(math.radians(rot)); h,w=s.a.shape[:2]; X,Y=(x+14)/U,(y+14)/U
        A=np.float32([[f*c*sx,-f*q*sy,0],[f*q*sx,f*c*sy,0]]); A[0,2]=X-A[0,0]*w/2-A[0,1]*h/2; A[1,2]=Y-A[1,0]*w/2-A[1,1]*h/2
        src=s.a; 
        if f<.5: g=max(.02,min(1,f*1.6)); src=cv2.resize(src,None,fx=g,fy=g,interpolation=cv2.INTER_AREA); A[:,:2]/=g
        over(cv,cv2.warpAffine(src,A,(W,W),flags=cv2.INTER_LINEAR),float(o))
def cut(a,b,ink=None):
    """one part out of a picture, by its box: grabCut, or by colour"""
    x0,y0,x1,y1=[int(v*Q/100) for v in b]; im=np.clip(a[...,:3]*255+(1-a[...,3:])*128,0,255).astype(np.uint8)
    if ink is None:
        m=np.zeros((Q,Q),np.uint8); p=int(Q*.05); X0,Y0,X1,Y1=max(0,x0-p),max(0,y0-p),min(Q,x1+p),min(Q,y1+p); sub=im[Y0:Y1,X0:X1].copy(); mm=np.zeros(sub.shape[:2],np.uint8)
        cv2.grabCut(sub,mm,(x0-X0,y0-Y0,x1-x0,y1-y0),np.zeros((1,65)),np.zeros((1,65)),6,cv2.GC_INIT_WITH_RECT); m[Y0:Y1,X0:X1]=((mm==1)|(mm==3))
    else: m=np.zeros((Q,Q),np.uint8); m[y0:y1,x0:x1]=ink(a)[y0:y1,x0:x1]
    m=cv2.morphologyEx(m*(a[...,3]>.3).astype(np.uint8),cv2.MORPH_OPEN,np.ones((3,3),np.uint8)); m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((13,13),np.uint8)); n,l,st,_=cv2.connectedComponentsWithStats(m)
    if n<2: return None
    m=(l==1+np.argmax(st[1:,4])).astype(np.uint8); c,_=cv2.findContours(m,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); cv2.drawContours(m,c,-1,1,-1)
    return a*cv2.GaussianBlur(cv2.erode(m,np.ones((3,3),np.uint8)).astype(np.float32),(0,0),.9)[...,None]
def comps(a,lo=.0008,hi=.02):
    """what stands apart from the rest: confetti, ticks"""
    n,l,st,ce=cv2.connectedComponentsWithStats((a[...,3]>.35).astype(np.uint8)); big=1+np.argmax(st[1:,4]) if n>1 else 0
    r=[]
    for i in range(1,n):
        if i!=big and lo*Q*Q<st[i,4]<hi*Q*Q: r.append((a*cv2.dilate((l==i).astype(np.uint8),np.ones((5,5),np.uint8))[...,None],ce[i]*100/Q))
    return r
def shine(cv,t,a,b,s=.5,box=None):
    """a light that crosses it"""
    if not a<t<b: return
    u=(t-a)/(b-a); d=(GX+GY*.45); c=-25+u*200; g=np.exp(-((d-c)/7)**2)+.5*np.exp(-((d-c+17)/3)**2); g=g*s*cv[...,3]
    if box is not None: g=g*box
    cv[...,:3]+=(cv[...,3:]-cv[...,:3])*g[...,None]
_b={}
def bits(pack,T):
    """the pack's own heart, tear, star and confetti"""
    if pack in _b: return _b[pack]
    r={'heart':Bit(load(pack,'heart'))}
    d=cut(load(pack,'sad'),T['sad']['tear']); r['tear']=Bit(d)
    d=cut(load(pack,'dynamite'),T['dynamite']['star']); r['star']=Bit(d)
    r['conf']=[Bit(a) for a,_ in comps(load(pack,'tada'))] or [r['star']]
    _b[pack]=r; return r
def dist(a):
    """how deep inside its outline a point lies, in the same 0-100"""
    m=(a[...,3]>.5).astype(np.uint8); m=cv2.copyMakeBorder(m,2,2,2,2,cv2.BORDER_CONSTANT); return cv2.distanceTransform(m,cv2.DIST_L2,5)[2:-2,2:-2].astype(np.float32)*100/Q
def _hold(s): s.x0,s.y0=s.x.copy(),s.y.copy(); return s
def _keep(s,dt,m=5):     # the outline stays as it was, only the inside moved
    k=Q/100; w=ss(0,m,cv2.remap(dt,(s.x0*k-.5).astype(np.float32),(s.y0*k-.5).astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT,borderValue=0)); s.x=s.x0+(s.x-s.x0)*w; s.y=s.y0+(s.y-s.y0)*w; return s
P.hold=_hold; P.keep=_keep
def fill(a,hole):
    s=128; b=cv2.resize(a,(s,s),interpolation=cv2.INTER_AREA); h=cv2.resize(hole.astype(np.float32),(s,s))>.02; ok=(~h)&(b[...,3]>.98); x=b.copy(); x[~ok]=b[ok].mean(0)
    for sig in (24,12,6,3,1.5,.8):
        for _ in range(50): y=cv2.GaussianBlur(x,(0,0),sig); x[~ok]=y[~ok]
    x[...,3]=1; return cv2.resize(x,(Q,Q),interpolation=cv2.INTER_CUBIC)
def lift(a,parts,hull=True,grow=11):
    """the picture without these parts, whole again under them"""
    m=np.zeros((Q,Q),np.uint8)
    for p in parts: m|=(p[...,3]>.05).astype(np.uint8)
    e=lambda k:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(k,k)); hole=cv2.dilate(m,e(grow)); f=fill(a,hole); w=np.clip(cv2.GaussianBlur(cv2.dilate(m,e(grow-2)).astype(np.float32),(0,0),2),0,1)[...,None]
    if hull:
        k=((a[...,3]>.5)&(cv2.dilate(m,e(7))==0)).astype(np.uint8); n,l,st,_=cv2.connectedComponentsWithStats(k); k=np.isin(l,[i for i in range(1,n) if st[i,4]>.012*Q*Q]).astype(np.uint8); H=np.zeros((Q,Q),np.uint8); cv2.fillConvexPoly(H,cv2.convexHull(cv2.findNonZero(k)),1); al=cv2.GaussianBlur(H.astype(np.float32),(0,0),.9)[...,None]
        al=np.where(w>0,al*w+a[...,3:]*(1-w),a[...,3:])
    else: al=a[...,3:]
    c=np.where(a[...,3:]>.02,a/np.maximum(a[...,3:],1e-3),f); o=(c*(1-w)+f*w); o[...,3]=1; return o*al
_at=Bit.at
def at(s,cv,x,y,z,rot=0,o=1,sx=1,sy=1): _at(s,cv,x,y,z,rot,o*float(ss(0,5,min(x+14,114-x,y+14,114-y)-z*.5)),sx,sy)
Bit.at=at
def bits(pack,T):
    if pack in _b: return _b[pack]
    r={'heart':Bit(load(pack,'heart')),'tear':Bit(cut(load(pack,'sad'),T['sad']['tear']))}; a=load(pack,'dynamite'); lo=T['dynamite'].get('lit',.42)
    s=cut(a,T['dynamite']['star'],lambda a:(a[...,:3].max(-1)>lo).astype(np.uint8)); r['star']=Bit(s); r['conf']=[Bit(q) for q,_ in comps(load(pack,'tada'))] or [r['star']]; _b[pack]=r; return r
def starpic(fill,edge,rim=None,r=.46,n=5):
    """a clean star of our own, where the pack's is tied to its fuse"""
    z=600; a=np.zeros((z,z,4),np.float32); c=z/2
    def poly(R,col):
        q=[(c+math.cos(-math.pi/2+math.pi*i/n)*R*(1 if i%2==0 else r),c+z*.02+math.sin(-math.pi/2+math.pi*i/n)*R*(1 if i%2==0 else r)) for i in range(2*n)]; m=np.zeros((z,z),np.uint8); cv2.fillPoly(m,[np.int32(q)],1); return m
    m=poly(170,0); e=lambda k:cv2.dilate(m,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(k,k))); Y=np.linspace(1.12,.82,z,dtype=np.float32)[:,None,None]
    for k,col in ((101,rim),(61,edge),(9,fill)):
        if col is None: continue
        w=cv2.GaussianBlur(e(k).astype(np.float32),(0,0),1.2)[...,None]; v=np.clip(np.float32(col)[::-1]/255*(Y if col is fill else 1),0,1); a[...,:3]=a[...,:3]*(1-w)+v*w; a[...,3:]=a[...,3:]*(1-w)+w
    return a
def strip(fill,edge,rim):
    a=np.zeros((420,420,4),np.float32)
    for g,col in ((44,rim),(24,edge),(0,fill)):
        m=np.zeros((420,420),np.uint8); cv2.fillPoly(m,[np.int32([(140,90),(250,70),(285,340),(175,350)])],1); m=cv2.dilate(m,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*g+1,2*g+1))); w=cv2.GaussianBlur(m.astype(np.float32),(0,0),1.2)[...,None]; a[...,:3]=a[...,:3]*(1-w)+np.float32(col)[::-1]/255*w; a[...,3:]=a[...,3:]*(1-w)+w
    return a
OWN={'graffiti':((255,205,20),(18,16,16),(245,243,240)),'tattoo':((214,150,40),(24,20,18),(240,226,200)),'chrome':((214,218,226),(120,124,136),None),'scrap':((255,176,60),(196,84,24),None),'rag':((240,184,52),(158,104,24),None)}
CONF={'graffiti':((236,42,120),(255,205,20),(250,110,30)),'tattoo':((168,32,34),(214,150,40),(240,226,200))}
_bits=bits
def bits(pack,T):
    r=_bits(pack,T)
    if pack in OWN and not r.get('own'):
        r['own']=1; f,e,m=OWN[pack]; r['star']=Bit(starpic(f,e,m))
        if pack in CONF: r['conf']=[Bit(strip(q,e,m)) for q in CONF[pack]]
    return r
