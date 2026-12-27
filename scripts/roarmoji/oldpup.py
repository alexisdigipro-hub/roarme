# way 1: the parts of our own picture, moved one by one
import cv2, numpy as np, math, os, sys
from multiprocessing import Pool
S=1000; C=480; K=0.33; F=60; FPS=30       # source units, canvas, scale, frames
def load(n):
    a=cv2.imread(f'p-{n}.png',cv2.IMREAD_UNCHANGED); a=cv2.resize(a,(S,S),interpolation=cv2.INTER_AREA).astype(np.float32); a[...,3]/=255; a[...,:3]*=a[...,3:]; return a
def pmask(pts,soft=1.6): m=np.zeros((S,S),np.uint8); cv2.fillPoly(m,[np.array(pts,np.int32)],255); return cv2.GaussianBlur(m,(0,0),soft).astype(np.float32)/255
def fill(a,hole):
    # smooth membrane over a hole, from what is round it
    s=125; b=cv2.resize(a,(s,s),interpolation=cv2.INTER_AREA); h=cv2.resize(hole.astype(np.float32),(s,s))>.02
    ok=(~h)&(b[...,3]>.98); x=b.copy(); x[~ok]=b[ok].mean(0) if ok.any() else 0
    for sig in (24,12,6,3,1.5,.8):
        for _ in range(60): y=cv2.GaussianBlur(x,(0,0),sig); x[~ok]=y[~ok]
    x[...,3]=1; return cv2.resize(x,(S,S),interpolation=cv2.INTER_CUBIC)
def M(px,py,rot=0,sx=1,sy=1,dx=0,dy=0):   # about a pivot, source units to canvas
    c,s=math.cos(math.radians(rot)),math.sin(math.radians(rot)); A=np.array([[c*sx,-s*sy,0],[s*sx,c*sy,0],[0,0,1.]])
    T=lambda x,y:np.array([[1,0,x],[0,1,y],[0,0,1.]])
    return T(px+dx,py+dy)@A@T(-px,-py)
V=np.array([[K,0,C/2-K*S/2],[0,K,C/2-K*S/2],[0,0,1.]])
BIG=2
def put(cv,layer,m,o=1):
    P=np.diag([BIG,BIG,1.])@V@m
    w=cv2.warpPerspective(layer,P,(C*BIG,C*BIG),flags=cv2.INTER_AREA if 0 else cv2.INTER_LINEAR)*o
    cv*=1-w[...,3:]; cv+=w
def warp(a,fx,fy): 
    yy,xx=np.mgrid[0:S,0:S].astype(np.float32); return cv2.remap(a,(xx+fx).astype(np.float32),(yy+fy).astype(np.float32),cv2.INTER_LINEAR)
yy,xx=np.mgrid[0:S,0:S].astype(np.float32)
def bend(a,px,py,deg):   # deg: field of angles about a pivot
    t=-np.radians(deg); dx,dy=xx-px,yy-py; return cv2.remap(a,(px+dx*np.cos(t)-dy*np.sin(t)).astype(np.float32),(py+dx*np.sin(t)+dy*np.cos(t)).astype(np.float32),cv2.INTER_LINEAR)
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def keys(t,*k):    # (time,value) with a smooth way between
    for (a,x),(b,y) in zip(k,k[1:]):
        if t<=b: u=max(0,(t-a)/(b-a)); u=u*u*(3-2*u); return x+(y-x)*u
    return k[-1][1]
sp=lambda t,t0,f,d: 0 if t<t0 else math.exp(-d*(t-t0))*math.sin(2*math.pi*f*(t-t0))
def edge(t): return ss(0,.12,t)*(1-ss(.86,1,t))

def joy():
    a=load('joy'); u=a.copy(); al=np.maximum(a[...,3:],1e-3); rgb=(a[...,:3]/al); b,g,r=rgb[...,0],rgb[...,1],rgb[...,2]
    yel=((r>150)&(g>85)&(b<120)).astype(np.uint8)
    def tear(x0,y0,x1,y1): 
        m=((b>r+8)&(a[...,3]>.2)).astype(np.uint8); n=np.zeros_like(m); n[y0:y1,x0:x1]=m[y0:y1,x0:x1]; n=cv2.morphologyEx(n,cv2.MORPH_CLOSE,np.ones((31,31),np.uint8)); return n
    TL,TR=tear(0,330,200,600),tear(740,330,1000,680)
    def dark(x0,y0,x1,y1): 
        m=np.zeros((S,S),np.uint8); m[y0:y1,x0:x1]=(1-yel)[y0:y1,x0:x1]; m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((15,15),np.uint8)); k,l,s,_=cv2.connectedComponentsWithStats(m); return (l==1+np.argmax(s[1:,4])).astype(np.uint8)
    EL,ER=dark(140,200,400,390)&(1-TL),dark(540,240,820,450)&(1-TR)
    MO=dark(180,380,780,820)
    D=lambda m,k:cv2.dilate(m,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(k,k)))
    soft=lambda m:cv2.GaussianBlur(D(m,5).astype(np.float32),(0,0),1.5)
    # the ball whole: the tears hang over its side
    hole=(D(TL,27)|D(TR,27)|D(EL,31)|D(ER,31)|D(MO,31)); body=a[...,3]>.5; k=cv2.findNonZero((body&(D(TL,27)==0)&(D(TR,27)==0)).astype(np.uint8)); hull=cv2.convexHull(k); H=np.zeros((S,S),np.uint8); cv2.fillConvexPoly(H,hull,255); H=cv2.GaussianBlur(H,(0,0),1.5).astype(np.float32)/255
    f=fill(a,hole); hs=cv2.GaussianBlur(hole.astype(np.float32),(0,0),6)[...,None]; hs=np.maximum(hs,(hole[...,None]>0)*1.0) if 0 else np.clip(cv2.GaussianBlur(D(hole,15).astype(np.float32),(0,0),5),0,1)[...,None]
    base=(a+(1-a[...,3:])*f)*(1-hs)+f*hs; base=base*H[...,None]; 
    base=np.where((H[...,None]>.99)&(hs<.01),a,base)
    L=lambda m:a*soft(m)[...,None]
    tl,tr,el,er,mo=map(L,(TL,TR,EL,ER,MO))
    c=lambda m:(cv2.moments(m)['m10']/cv2.moments(m)['m00'],cv2.moments(m)['m01']/cv2.moments(m)['m00'])
    cm,cl,cr,ce,cf=c(MO),c(TL),c(TR),c(EL),c(ER); X,Y=500,500
    def draw(cv,t):
        e=edge(t); w=2*math.pi*t; lau=math.sin(w*6); sway=math.sin(w*2)
        B=M(X,940,rot=11*sway*e,sx=1+.035*lau*e,sy=1-.045*lau*e,dx=26*sway*e,dy=-18*abs(math.sin(w*3))*e)
        put(cv,base,B); par=20*sway*e
        op=1+.0*e+.10*lau*e+.06*e
        put(cv,mo,B@M(cm[0],cm[1]-130,sx=1+.03*e-.03*lau*e,sy=max(.72,op),dx=par*1.1))
        q=1-.25*max(0,lau)*e
        put(cv,el,B@M(*ce,sx=1+.06*e,sy=q,dx=par*.9,dy=-10*lau*e)); put(cv,er,B@M(*cf,sx=1+.06*e,sy=q,dx=par*.9,dy=-10*lau*e))
        for lay,cc,d,ph in((tl,cl,-1,0),(tr,cr,1,.5)):
            put(cv,lay,B@M(cc[0]-d*30,cc[1]-90,sx=1+.12*math.sin(w*6+ph)*e,sy=1+.16*math.sin(w*6+1+ph)*e,rot=-d*8*lau*e))
            for j in range(4):       # drops thrown off
                u=(t*1.0*4-j-.35-ph*.6); 
                if 0<u<1.0: put(cv,lay,M(*cc,rot=-d*(20+95*u),sx=.42*(1-.35*u),sy=.42*(1-.35*u),dx=d*(40+250*u),dy=-(330*u-560*u*u)-60),o=float((1-ss(.6,1,u))*ss(0,.1,u)))
    return draw
def like():
    a=load('like'); th=(1-ss(250,560,yy))*ss(150,380,xx+0*yy)*(xx<720)   # how much of a point is thumb
    th=cv2.GaussianBlur(th.astype(np.float32),(0,0),25); fing=cv2.GaussianBlur(((xx<330)&(yy>300)).astype(np.float32),(0,0),30)
    px,py=760,650
    def draw(cv,t):
        s=1.15*sp(t,.30,3.0,6.5)+ .55*sp(t,.68,3.4,8)*1
        wind=keys(t,(0,0),(.22,1),(.36,0),(1,0)) + .6*keys(t,(0,0),(.5,0),(.62,1),(.72,0),(1,0))
        tail=1-ss(.9,1,t)
        x=bend(a,430,470,th*(-20*s*tail+16*wind)); sq=fing*(wind*.05+.05*s*tail); x=warp(x,(xx-420)*sq*-1.0,0*xx)
        put(cv,x,M(px,py,rot=13*wind-20*s*tail*.75,sx=1+.05*wind-.05*s*tail,sy=1-.08*wind+.07*s*tail,dy=34*wind-40*s*tail,dx=0))
    return draw
def clap():
    a=load('clap')
    front=[(195,575),(190,500),(196,450),(207,440),(222,390),(236,320),(248,268),(268,252),(292,250),(318,262),(332,300),(334,345),(332,358),(400,298),(450,258),(510,212),(545,194),(580,190),(605,202),(618,222),(618,238),(640,231),(668,237),(686,262),(684,292),(668,318),(690,318),(712,332),(721,360),(716,392),(695,430),(650,498),(600,560),(545,625),(500,668),(460,700),(420,722),(398,734),(402,756),(385,790),(350,840),(310,884),(285,893),(240,885),(180,850),(120,790),(88,740),(84,690),(100,660),(140,605),(170,580)]
    fm=pmask(front)[...,None]; dm=pmask([(460,20),(1000,20),(1000,290),(745,290),(690,205),(640,170),(560,160),(470,120)],1)[...,None]
    red=a*dm*(1-fm); fr=a*fm; bk=a*(1-dm)*(1-fm)
    hidden=[(150,300),(200,250),(330,180),(480,190),(505,225),(720,480),(760,560),(700,760),(560,790),(470,712),(330,600),(192,492)]
    h=pmask(hidden,2); hole=pmask(front,1)>.02; bk=bk*(1-cv2.GaussianBlur(cv2.dilate((fm[...,0]>.05).astype(np.uint8),np.ones((13,13))).astype(np.float32),(0,0),1.5)[...,None]); f=fill(bk,hole|(bk[...,3]<.98)); under=f*h[...,None]*np.array([.80,.84,.93,1],np.float32); bk=bk+(1-bk[...,3:])*under
    n,lab,st,ce=cv2.connectedComponentsWithStats((red[...,3]>.3).astype(np.uint8)); ids=[i for i in range(1,n) if st[i,4]>1500]
    ticks=[(red*(cv2.dilate((lab==i).astype(np.uint8),np.ones((7,7)))[...,None]).astype(np.float32),ce[i]) for i in ids]
    o=np.array([430,470.])
    def draw(cv,t):
        n=5; u=(t*n)%1; k=int(t*n)
        # open, then slam: quick shut, a small rebound
        gap=math.sin(math.pi*min(1,u/.62))**1.0 if u<.62 else 0
        hit=(lambda q:math.exp(-7*q)*math.cos(2*math.pi*1.6*q) if q>=0 else 0)((u-.62)/.38 if u>=.62 else -1) if k<n else 0
        put(cv,bk,M(730,810,rot=8*gap-2.5*hit,dx=60*gap,sx=1+.03*hit,sy=1-.03*hit)); put(cv,fr,M(240,730,rot=-10*gap+2.5*hit,dx=-62*gap,dy=6*gap,sx=1+.03*hit,sy=1-.03*hit))
        q=(u-.60)/.40 if u>=.60 else (u+.40)/.40*1 if False else -1
        for lay,c in ticks:
            d=np.array(c)-o; d=d/np.hypot(*d)
            if q>=0: e=1-(1-min(1,q*1.5))**3; put(cv,lay,M(*c,sx=.55+.5*e,sy=.55+.5*e,dx=d[0]*(-95+105*e),dy=d[1]*(-95+105*e)),o=float(ss(0,.12,q)))
            elif u<.30 and True: z=u/.30; put(cv,lay,M(*c,sx=1.05-.45*z,sy=1.05-.45*z,dx=d[0]*(10+70*z),dy=d[1]*(10+70*z)),o=float(1-z))
    return draw
def fire():
    a=load('fire'); al=np.maximum(a[...,3:],1e-3); rgb=a[...,:3]/al
    ye=((rgb[...,1]>140)&(rgb[...,2]>200)&(rgb[...,0]<110)).astype(np.uint8); ye[:400]=0; ye=cv2.morphologyEx(ye,cv2.MORPH_CLOSE,np.ones((25,25),np.uint8)); n,l,st,_=cv2.connectedComponentsWithStats(ye); ye=(l==1+np.argmax(st[1:,4])).astype(np.uint8)
    el=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(31,31)); hole=cv2.dilate(ye,el); f=fill(a,hole); hs=np.clip(cv2.GaussianBlur(cv2.dilate(hole,el).astype(np.float32),(0,0),6),0,1)[...,None]
    out=a*(1-hs)+f*hs; inn=a*cv2.GaussianBlur(cv2.dilate(ye,np.ones((7,7))).astype(np.float32),(0,0),1.6)[...,None]
    small=inn
    def lick(l,t,amp,ph,y0,y1,k):
        h=1-ss(y0,y1,yy); w=2*math.pi; 
        fx=amp*h**1.35*(np.sin(w*(k*t+ (yy/520.)) + ph)+.45*np.sin(w*((k+1)*t+yy/300.)+ph*2+xx/160.))
        fy=amp*.75*h*(np.sin(w*(k*t)+xx/130.+ph)); return warp(l,fx.astype(np.float32),fy.astype(np.float32))
    def draw(cv,t):
        w=2*math.pi*t; s=math.sin(w*4)
        B=M(500,900,sx=1-.03*s,sy=1+.055*s,rot=2.5*math.sin(w*2)); 
        tips=[(300,.02,480,140,-1),(690,.35,300,20,1),(560,.62,130,0,-1),(330,.80,300,10,-1),(720,.12,320,10,1)]
        put(cv,lick(out,t,46,0,40,820,3),B)
        put(cv,lick(inn,t,30,2.1,420,800,4),B@M(505,790,sx=1+.05*math.sin(w*5+1),sy=1+.10*math.sin(w*5)))
        for x,p,y,_,d in tips:
            u=((t-p)%1)/.42
            if u<1: z=.20*(1-.75*u)*ss(0,.15,u); lay=out if d>0 else inn; put(cv,lay,M(500,600,sx=max(z,.01),sy=max(z*1.15,.01),dx=x-500+d*40*u+18*math.sin(u*7),dy=y-600-230*u,rot=d*14*math.sin(u*6)),o=float(1-ss(.65,1,u)))
    return draw
def dynamite():
    a=load('dynamite'); al=np.maximum(a[...,3:],1e-3); rgb=a[...,:3]/al
    st=((rgb[...,1]>120)&(rgb[...,2]>170)&(rgb[...,0]<150)&(a[...,3]>.2)).astype(np.uint8); st[300:]=0; st[:,:560]=0; st=cv2.morphologyEx(st,cv2.MORPH_CLOSE,np.ones((21,21),np.uint8)); n,l,s_,c=cv2.connectedComponentsWithStats(st); i=1+np.argmax(s_[1:,4]); st=(l==i).astype(np.uint8); cs=c[i]
    sm=cv2.GaussianBlur(cv2.dilate(st,np.ones((7,7))).astype(np.float32),(0,0),1.5)[...,None]; star=a*sm; rest=a*(1-sm)
    fu=(1-ss(120,330,yy))*ss(440,640,xx); fu=cv2.GaussianBlur(fu.astype(np.float32),(0,0),18); P=(490,290)
    def draw(cv,t):
        w=2*math.pi*t; g=keys(t,(0,0),(.5,1),(.56,1),(.62,0),(1,0)); j=g*math.sin(w*17); j2=g*math.cos(w*13)
        up=max(0,math.sin(math.pi*np.clip((t-.60)/.2,0,1))); land=sp(t,.80,3.2,14)*(1-ss(.93,1,t)); sw=.10*g
        B=M(430,930,rot=5*j+7*up-0*land,sx=1+sw+.10*land-.05*up,sy=1+sw*.6-.13*land+.08*up,dx=9*j2,dy=-150*up)
        an=(11*math.sin(w*3)+5*math.sin(w*7))*edge(t)-16*up+26*land
        put(cv,bend(rest,*P,fu*an),B); r=math.radians(an); dx,dy=cs[0]-P[0],cs[1]-P[1]; nx,ny=dx*math.cos(r)-dy*math.sin(r)-dx,dx*math.sin(r)+dy*math.cos(r)-dy
        pu=1+.16*math.sin(w*9)*edge(t)+.25*g
        for q in range(14):
            u=((t*2-q/14)%1)/.42; an2=q*2.4
            if u<1: z=.26*(1-u); put(cv,star,B@M(*cs,sx=max(z,.01),sy=max(z,.01),rot=200*u+q*40,dx=nx+math.cos(an2)*(60+190*u),dy=ny+math.sin(an2)*(60+190*u)+90*u*u),o=float(1-ss(.7,1,u))*float(edge(t)))
        put(cv,star,B@M(*cs,rot=360*keys(t,(0,0),(.55,1),(1,2))*.4*0+72*keys(t,(0,0),(.6,2),(1,3)),sx=pu,sy=pu,dx=nx,dy=ny))
    return draw
def run(n):
    d=globals()[n](); os.makedirs(f'w1/{n}',exist_ok=True)
    for f in range(F):
        cv=np.zeros((C*BIG,C*BIG,4),np.float32); d(cv,f/F); cv=cv2.resize(cv,(C,C),interpolation=cv2.INTER_AREA); A=cv[...,3:]; o=np.dstack([np.clip(cv[...,:3]/np.maximum(A,1e-3),0,255),A*255]).astype(np.uint8); cv2.imwrite(f'w1/{n}/{f:03}.png',o,[cv2.IMWRITE_PNG_COMPRESSION,1])
if __name__=='__main__':
    cv2.setNumThreads(1); F_=sys.argv[1:] or ['joy','like','clap','fire','dynamite']; Pool(4).map(run,F_,1)
