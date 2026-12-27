from rig import *
R=lambda i,k=1: (math.sin(i*127.1+k*311.7)*43758.5453)%1      # the same chance every time
ctr=lambda b:((b[0]+b[2])/2,(b[1]+b[3])/2)
def rise(cv,bit,t,n,x0,x1,y0,h,z,life=.6,sway=4,spin=12,k=1,t0=0):
    """small ones going up and out"""
    for j in range(n):
        u=((t-t0-j/n)%1)/life
        if u<1: q=R(j,k); bit.at(cv,x0+(x1-x0)*q+sway*math.sin(5*u+q*6),y0-h*(1-(1-u)**1.6),z*(.7+.5*R(j,k+3))*ss(0,.18,u)*(1-.25*u),spin*math.sin(5*u+q*9),1-ss(.68,1,u))
def burst(cv,bit,t,t0,n,x,y,r,z,life=.4,a0=0,a1=360,g=14,k=1,spin=160):
    u=((t-t0)%1)/life
    if u<1:
        for j in range(n):
            a=math.radians(a0+(a1-a0)*(j+.5*R(j,k))/n); d=r*(.6+.5*R(j,k+1))*(1-(1-u)**2.4); (bit[j%len(bit)] if isinstance(bit,list) else bit).at(cv,x+math.cos(a)*d,y+math.sin(a)*d+g*u*u,z*(.65+.6*R(j,k+2))*ss(0,.1,u)*(1-.4*u),spin*u*(1 if j%2 else -1)+R(j)*90,1-ss(.65,1,u))
def drop(cv,bit,u,x,y,dx,dy,z,rot=0,g=0):
    if 0<u<1: bit.at(cv,x+dx*u,y+dy*u+g*u*u,z*ss(0,.15,u),rot,1-ss(.72,1,u))

def heart(c):
    def d(cv,t):
        b=hump(t,.0,.22)+.62*hump(t,.2,.42)+hump(t,.5,.72)+.62*hump(t,.7,.92); tw=S(t)
        over(cv,P().g(50,55,sx=1+.10*b,sy=1+.10*b-.02*tw,rot=3.5*tw,dy=-1.5*b).turn(50,46,62,5*S(t,1,.25),-2.5*b).draw(c.a)); shine(cv,t,.42,.8,.5)
        rise(cv,c.bit['heart'],t,5,8,92,30,34,15,.55)
    return d
def hearteyes(c):
    T=c.T
    def d(cv,t):
        b=hump(t,.02,.24)+.7*hump(t,.22,.42)+hump(t,.52,.74)+.7*hump(t,.72,.92); n=S(t); k=1+.24*b
        p=P().g(50,96,rot=5*n,sx=1+.015*b,sy=1-.02*b,dy=-1.2*abs(S(t))).turn(50,50,50,4.5*n,-1.5*b).hold().l(T['mouth'],8,sx=1+.05*b,sy=1+.22*b)
        p.l(T['eyeL'],7,sx=k,sy=k,rot=-5*b).l(T['eyeR'],7,sx=k,sy=k,rot=5*b); over(cv,p.keep(c.dt).draw(c.a))
        for i,e in enumerate(('eyeL','eyeR')): x,y=ctr(T[e]); rise(cv,c.bit['heart'],t,3,x-14,x+14,y-8,30,13,.5,k=i*5+1,t0=.12+.16*i)
    return d
def love(c):
    H=[cut(c.a,c.T[k]) for k in('hA','hB','hC','hD') if k in c.T]; base=lift(c.a,H); dt=dist(base); T=c.T
    def d(cv,t):
        n=S(t); G=lambda:P().g(50,90,rot=5*n,dy=-1.5*abs(n)); p=G().turn(*T.get('ball',(50,51)),42,3.5*n,0).hold(); q=1-.22*hump(t,.4,.62); p.l(T['mouth'],6,sx=1+.12*abs(n),sy=1+.1*abs(n)).l(T['eyeL'],5,sy=q,sx=1.08).l(T['eyeR'],5,sy=q,sx=1.08); over(cv,p.keep(dt).draw(base))
        for i,(k,h) in enumerate(zip(('hA','hB','hC','hD'),H)): x,y=ctr(T[k]); u=(t-.16*i)%1; b=hump(u,0,.3)+.5*hump(u,.28,.5); f=S(t,1,i*.33); over(cv,G().g(x,y,rot=11*f,sx=(1+.2*b)*(1-.10*abs(C(t,1,i*.33))),sy=1+.2*b,dy=2*f,dx=1.2*C(t,1,i*.33)).draw(h)); rise(cv,c.bit['heart'],t,2,x-7,x+7,y-5,24,11,.5,k=i*3+2,t0=.2*i)
    return d
def kiss(c):
    T=c.T; mx,my=ctr(T['mouth']); Hh=cut(c.a,T['heart']) if 'heart' in T else None; base=lift(c.a,[Hh]) if Hh is not None else c.a; dt=dist(base)
    def d(cv,t):
        w=keys(t,(0,0),(.2,1),(.32,0),(1,0)); s=keys(t,(0,0),(.2,0),(.34,1),(.5,.85),(.72,0),(1,0)); b=hump(t,.3,.5)+.5*hump(t,.5,.68)
        p=P().g(50,95,rot=-5*w+6*s,sx=1-.02*w+.03*s,sy=1+.02*w-.02*s,dx=-1.5*w+2*s).turn(48,50,47,-3*w+5*s,1.5*s-1.5*w).hold()
        p.l(T['mouth'],8,sx=1-.22*w+.32*s,sy=1-.18*w+.3*s).l(T['wink'],6,sy=1-.25*s,sx=1+.12*s).l(T['eye'],6,sy=1+.1*w-.12*s)
        over(cv,p.keep(dt).draw(base))
        if Hh is not None: x,y=ctr(T['heart']); over(cv,P().g(50,95,rot=-5*w+6*s,dx=-1.5*w+2*s).g(x,y,sx=1+.2*b,sy=1+.2*b,rot=7*S(t,2),dy=-1.5*b).draw(Hh))
        for j in range(3):
            u=(t-.32-.09*j)/.5
            if 0<u<1: c.bit['heart'].at(cv,mx+(30-9*j)*u+(j-1)*5*math.sin(4*u),my-(62-6*j)*u**1.15,(8+15*u)*ss(0,.12,u)*(1-.12*j),14*math.sin(7*u+j),1-ss(.7,1,u))
    return d
def wow(c):
    T=c.T
    def d(cv,t):
        o=keys(t,(0,0),(.12,-.35),(.3,1),(.68,1),(.86,0),(1,0)); q=(S(t,11)*.5)*ss(.28,.36,t)*(1-ss(.6,.72,t)); bl=hump(t,.88,1)
        p=P().g(50,96,sx=1-.02*o,sy=1+.03*o,dx=q,dy=-1.5*o).turn(50,50,50,q*2,-4.5*o).hold()
        for k,s in(('browL',-1),('browR',1)):
            if k in T: p.l(T[k],4,dy=-2.6*o,rot=s*5*o)
        e=1+.11*max(0,o)-.1*max(0,-o)*2; ey=e*(1-.5*bl)*(1-.35*max(0,-o)*2)
        p.l(T['eyeL'],6,sx=e,sy=ey).l(T['eyeR'],6,sx=e,sy=ey).l(T['mouth'],10,sx=1+.34*o,sy=1+T.get('open',.6)*o,dy=T.get('low',2)*o); over(cv,p.keep(c.dt).draw(c.a))
    return d
def sad(c):
    T=c.T; x,y=ctr(T['tear']); y1=T['tear'][3]
    def d(cv,t):
        g=hump(t,.05,.95); q=S(t,7)*hump(t,.15,.6); gr=keys(t,(0,0),(.3,1),(.4,0),(.75,.7),(.9,0),(1,0))
        p=P().g(50,97,rot=-4*g+.0*q,sx=1+.012*g,sy=1-.02*g).turn(50,50,50,-3*g+.5*q,3*g).hold().l(T['mouth'],6,sx=1+.10*g+.03*q,sy=1+.2*g,dy=.7*q)
        for k,s in(('browL',-1),('browR',1)):
            if k in T: p.l(T[k],5,rot=s*7*g,dy=-1.6*g)
        bl=1-.45*hump(t,.6,.76); p.l(T['eyeL'],4,sy=bl,dy=1.3*g).l(T['eyeR'],3,sy=bl,dy=1*g).l(T['tear'],7,sx=1+.07*gr,sy=1+.17*gr,dy=2.2*gr); over(cv,p.keep(c.dt).draw(c.a))
        for t0,z in((.36,14),(.86,11)): u=((t-t0)%1)/.42; drop(cv,c.bit['tear'],u,x-1,y1-5,-2,8,z,0,34)
    return d
def cry(c):
    T=c.T
    def d(cv,t):
        w=S(t,4); n=S(t,2); p=P().g(50,96,rot=3.5*n,sx=1+.018*w,sy=1-.024*w,dx=1.2*n).turn(50,50,50,3*n,-2+1.2*w+.0).hold()
        p.l(T['mouth'],9,sx=1-.05*w,sy=1+.10+.13*w)
        for k in('eyeL','eyeR'): p.l(T[k],4,sy=1-.13*w,dy=-.8*w)
        for k in('browL','browR'):
            if k in T: p.l(T[k],4,dy=-1.4*w)
        for k,f in(('tearL',0),('tearR',.3)): p.l(T[k],5,sx=1+.09*S(t,4,f),sy=1+.07*S(t,4,f+.25))
        over(cv,p.keep(c.dt).draw(c.a))
        for k,s in(('tearL',-1),('tearR',1)):
            X,_=ctr(T[k]); Y=T[k][3]
            for j in range(4): u=((t-j/4-(.12 if s>0 else 0))%1)/.36; drop(cv,c.bit['tear'],u,X+s*2,Y-9,s*(14+7*R(j)),-10-7*R(j,2),12,-s*(25+60*min(u,1)),40)
    return d
def joy(c):
    T=c.T; tr=Bit(cut(c.a,T['tearL'])) if T.get('own') else c.bit['tear']
    def d(cv,t):
        w=S(t,6); n=S(t,2); e=1
        p=P().g(50,96,rot=9*n,sx=1+.03*w,sy=1-.04*w,dx=2*n,dy=-1.6*abs(S(t,3))).turn(50,50,49,4*n,-1.5*w).hold().l(T['mouth'],8,sx=1+.03*w,sy=1+.03+.13*w)
        for k in('eyeL','eyeR'): p.l(T[k],4,sy=1-.16*w,dy=-1.1*w)
        for k,s in(('tearL',-1),('tearR',1)):
            if k in T: p.l(T[k],5,sx=1+.1*S(t,6,.1),sy=1+.12*S(t,6,.3),rot=-s*6*w)
        over(cv,p.keep(c.dt).draw(c.a))
        for k,s in(('tearL',-1),('tearR',1)):
            X,Y=ctr(T[k])
            for j in range(4): u=((t-j/4-(.12 if s>0 else 0))%1)/.4; drop(cv,tr,u,X,Y,s*(14+8*R(j)),-26-8*R(j,2),11,-s*(20+90*min(u,1)),46)
    return d
def angry(c):
    T=c.T
    def d(cv,t):
        g=keys(t,(0,0),(.35,1),(.72,1),(.9,0),(1,0)); q=g*S(t,16)
        p=P().g(50,96,rot=.9*q,dx=1.1*q,sx=1+.045*g,sy=1+.02*g-.0*q).turn(50,50,50,.8*q,3.5*g).hold()
        for k,s in(('browL',1),('browR',-1)): p.l(T[k],6,rot=s*9*g,dy=2.6*g,dx=s*1.6*g)
        p.l(T['eyeL'],4,sy=1-.14*g).l(T['eyeR'],4,sy=1-.14*g).l(T['mouth'],8,sx=1+.16*g,sy=1+.25*g+.05*q); 
        im=p.keep(c.dt).draw(c.a); hot=np.array([.72,.72,1.12],np.float32); M=im[...,:3].max(-1); ct=ss(.3,.6,(M-im[...,:3].min(-1))/np.maximum(M,1e-3))[...,None]; im[...,:3]*=1+(hot-1)*g*.55*ct; im[...,:3]=np.minimum(im[...,:3],im[...,3:]); over(cv,im)
    return d
def cool(c):
    T=c.T; b=T['glasses']; gl=cut(c.a,(max(b[0],0),b[1],min(b[2],100),b[3])); base=lift(c.a,[gl],True,17); dt=dist(base); glm=P().draw(gl)[...,3]
    def d(cv,t):
        dn=keys(t,(0,0),(.22,1),(.4,1),(.52,-.16),(.62,0),(1,0)); nd=spr(t,.52,2.2,7)*(1-ss(.9,1,t)); n=S(t)
        p=P().g(50,96,rot=3*n-3*nd,sy=1-.035*nd,sx=1+.02*nd).turn(50,50,50,3*n,2.4*dn-5*nd)
        if T.get('warp'):
            b2=(b[0]-6,b[1]+3,b[2]+6,b[3]-3); p.l(b2,13,dy=5*dn-2*nd,rot=-2*dn).l(T['mouth'],7,sx=1+.14*hump(t,.5,1)); im=p.draw(c.a); g2=im.copy(); shine(g2,t,.56,.92,.85); m=np.roll(glm,int((5*dn-2*nd)/U),0)[...,None]; over(cv,im*(1-m)+g2*m); burst(cv,c.bit['star'],t,.62,1,b[2]-10,b[1]+7,0,20,.3,g=0,spin=90); return
        p.hold().l(T['mouth'],7,sx=1+.14*hump(t,.5,1),dx=1.5*hump(t,.5,1),rot=-7*hump(t,.5,1)); over(cv,p.keep(dt).draw(base))
        G=P().g(50,96,rot=3*n-3*nd,sy=1-.035*nd,sx=1+.02*nd).g((b[0]+b[2])/2,(b[1]+b[3])/2,dy=6*dn-2.5*nd,dx=2*n,rot=-3.5*dn).draw(gl); g2=G.copy(); shine(g2,t,.56,.92,.85); over(cv,g2)
        burst(cv,c.bit['star'],t,.62,1,b[2]-10,b[1]+7,0,20,.3,g=0,spin=90)
    return d
def think(c):
    T=c.T
    def d(cv,t):
        l=keys(t,(0,0),(.14,1),(.42,1),(.56,-1),(.84,-1),(1,0)); up=hump(t,.1,.5); tap=S(t,5)*hump(t,.45,1)
        p=P().g(50,96,rot=-3.5*l).turn(48,50,47,-3*l,-1.2*up).hold()
        if 'browR' in T: p.l(T['browR'],5,dy=-2.6*up,rot=-5*up)
        if 'browL' in T: p.l(T['browL'],5,dy=-2.2*(1-up)*abs(l))
        for k in('eyeL','eyeR'): p.l(T[k],3,dx=-2*l,dy=0,sy=1-.4*hump(t,.5,.6))
        p.l(T['mouth'],5,dx=-1.4*l,sx=1-.1*up,rot=5*l).l(T['hand'],5,rot=2.5*tap,dy=-1.6*tap,piv=(ctr(T['hand'])[0],T['hand'][3])); over(cv,p.keep(c.dt).draw(c.a))
    return d
def party(c):
    T=c.T; bx=T['blower']; hx,hy=ctr(T['hat']); s=T.get('dir',1); bl_=cut(c.a,bx); base=lift(c.a,[bl_],T.get('hull',False)) if T.get('hull') else lift(c.a,[bl_],False); dt=dist(base); ed=T['edge']; X0=bx[0] if s>0 else bx[2]; ym=T.get('by',(bx[1]+bx[3])/2)
    base=base*(1-ss(ed-.6,ed+.6,((np.mgrid[0:Q,0:Q][1]+.5)*100/Q)*s if s>0 else -((np.mgrid[0:Q,0:Q][1]+.5)*100/Q)).astype(np.float32)[...,None]*(bl_[...,3:]>.02))
    def d(cv,t):
        bl=keys(t,(0,0),(.12,-.5),(.26,1),(.5,.9),(.64,0),(1,0)); q=.04*S(t,14)*(bl>.7); n=S(t); sq=max(0,-bl)
        G=lambda:P().g(50,96,rot=4*n-3*bl*s,sx=1+.05*sq,sy=1-.03*max(0,bl)); p=G().turn(45,58,42,3*n,0).l(T['hat'],4,rot=5*S(t,2)-2*bl,dy=-3*hump(t,.2,.45),piv=T.get('hatp',(hx,T['hat'][3])))
        for k in('eyeL','eyeR'): p.l(T[k],4,sy=1-.2*max(0,bl),dy=-1.2*max(0,bl))
        if 'mouth' in T: p.l(T['mouth'],4,sx=1-.1*max(0,bl))
        if T.get('warp'):
            e0=abs(ed)-4*s; k=1+.42*bl+2*q; band=lambda y:1-ss((bx[3]-bx[1])/2+3,(bx[3]-bx[1])/2+12,np.abs(y-(bx[1]+bx[3])/2)); far=lambda x:np.maximum((x-e0)*s,0)
            p.off(lambda x,y:s*far(x)*(1-1/k)*band(y),lambda x,y:-2.5*bl*band(y)*ss(0,12,far(x))); over(cv,p.draw(c.a))
        else: over(cv,p.draw(base)); over(cv,G().g(X0,ym,sx=1+T.get('far',.22)*bl+q,sy=1+.10*bl,rot=-3*bl*s+3*S(t,3)*.4,dx=1.5*n).draw(bl_))
        X=bx[2] if s>0 else bx[0]; burst(cv,c.bit['conf']+[c.bit['star']],t,.22,12,X-6*s,bx[1]-4,40,11,.62,-165,-15,g=46,k=3); burst(cv,c.bit['conf'],t,.7,6,hx,hy-14,24,9,.4,-170,-10,g=26,k=5)
    return d
def eyes(c):
    if 'ell' in c.T: return eyes2(c)
    T=c.T; E_=[T['eyeL'],T['eyeR']]; pu=[cut(c.a,b,(lambda a:(a[...,:3].max(-1)<T.get('dark',.42)).astype(np.uint8)) if T.get('ink',1) else None) for b in E_]; base=lift(c.a,pu,False,T.get('grow',13)); lo,hi=T.get('look',(-.1,1)); go=T.get('go',(17,3))
    def d(cv,t):
        l=keys(t,(0,0),(.12,1),(.36,1),(.46,0),(.62,0),(.74,1),(.86,1),(.96,0),(1,0)); l=lo+(hi-lo)*l if l else 0; l=keys(t,(0,0),(.12,hi),(.36,hi),(.48,lo),(.64,lo),(.74,0),(1,0)); u=hump(t,.72,1); sq=hump(t,.36,.5)+hump(t,.02,.14)
        G=lambda:P().g(50,75,sx=1+.045*sq-.05*u,sy=1-.08*sq+.12*u,dx=1.8*l,rot=2*l)
        over(cv,G().draw(base))
        for b,q in zip(E_,pu): x,y=ctr(b); over(cv,G().g(x,y,dx=go[0]*l,dy=go[1]*l-1.5*u,sx=1-.06*abs(l)+.12*u,sy=1+.12*u).draw(q))
    return d
def eyes2(c):
    """the pupil as an exact oval that slides behind the rim"""
    T=c.T; e=T['ell']; gx,gy=T['go']; lo,hi=T.get('look',(-.1,1)); g=((np.mgrid[0:Q,0:Q]+.5)*100/Q).astype(np.float32); Y,X=g
    oval=lambda q,x,y,f=.5,d=0:1-ss(1-f/min(q[2:]),1+f/min(q[2:]),np.hypot((x-q[0])/(q[2]+d),(y-q[1])/(q[3]+d)))
    ball=e[0::2]; pup=e[1::2]; pu=[(c.a*oval(q,X,Y)[...,None]).astype(np.float32) for q in pup]; hole=sum(oval(q,X,Y,.5,1.6 if T['mir'] else 3.2) for q in pup)>.02
    f=fill(c.a,hole); w=np.clip(cv2.GaussianBlur(cv2.dilate(hole.astype(np.uint8),np.ones((5,5),np.uint8)).astype(np.float32),(0,0),2.5),0,1)[...,None]
    inb=np.clip(sum(oval(b,X,Y,.8) for b in ball),0,1)[...,None]; w=w*inb; b0=(c.a*(1-w)+f*c.a[...,3:]*w).astype(np.float32); b1=b0
    if T['mir']:
        b1=b0.copy()
        for b,q in zip(ball,pup):
            s=1 if q[0]>b[0] else -1; m=cv2.remap(b0,((2*b[0]-X)*Q/100-.5).astype(np.float32),(Y*Q/100-.5).astype(np.float32),cv2.INTER_LINEAR); k=(oval(b,X,Y,.8,-.6)*ss(-1.5,3.5,(X-b[0])*s))[...,None]; b1=(b1*(1-k)+m*k).astype(np.float32)
    def d(cv,t):
        l=keys(t,(0,0),(.12,hi),(.36,hi),(.48,lo),(.64,lo),(.74,0),(1,0)); u=hump(t,.72,1); sq=hump(t,.36,.5)+hump(t,.02,.14); r=min(1,abs(l)*2.2); far=max(hi,-lo)
        G=lambda:P().g(50,75,sx=1+.045*sq-.05*u,sy=1-.08*sq+.12*u,dx=1.8*l,rot=2*l); over(cv,G().draw(b0*(1-r)+b1*r if r else b0))
        for b,q,a in zip(ball,pup,pu):
            p=G(); lim=oval(b,p.x,p.y,.6,.6)[...,None]; z=p.g(q[0],q[1],dx=gx*l,dy=gy*l-1.2*u,sx=1-.07*abs(l)+.05*u,sy=1+.05*u).draw(a); k=ss(0,.15,abs(l))[()] if abs(l)>0 else 0; over(cv,z*(1-k+k*lim))
    return d
def lion(c):
    T=c.T; mx,my=ctr(T['mouth'])
    def d(cv,t):
        r=keys(t,(0,0),(.16,-.4),(.32,1),(.7,1),(.86,0),(1,0)); q=max(0,r)*S(t,12); ro=max(0,r)
        def rad(x,y):
            X,Y=x-50,y-50; D=np.hypot(X,Y)+1e-3; an=np.arctan2(Y,X); return D,an,X,Y
        k=lambda x,y:(lambda D,an,X,Y:ss(30,50,D)*(1.3*np.sin(an*8+2*math.pi*3*t)*(0.35+ro)+3.0*ro)/D)(*rad(x,y))
        p=P().g(50,96,rot=.7*q+2.5*S(t)*(1-ro),sx=1-.03*r,sy=1+.03*r).off(lambda x,y:k(x,y)*(x-50),lambda x,y:k(x,y)*(y-50)).turn(50,50,42,.7*q+2*S(t)*(1-ro),-3.2*r)
        p.l(T['mouth'],11,sx=1+.18*r,sy=1+.46*r+.04*q,dy=2.4*r)
        for e in('eyeL','eyeR'): p.l(T[e],4,sy=1-.34*ro-.4*hump(t,.88,1),dy=-1.5*ro)
        over(cv,p.draw(c.a))
    return d
def mind(c):
    T=c.T; b=T['cloud']; cx=(b[0]+b[2])/2
    def d(cv,t):
        g=.5-.5*C(t,2); q=S(t,16)*.5; e=.5-.5*C(t,1)
        p=P().g(50,97,dx=.6*q,sx=1+.015*q,sy=1-.01*g)
        top=lambda y:1-ss(b[3]-6,b[3]+14,y)      # the cloud boils and swells from its stem
        s=1+.075*g; p.off(lambda x,y:top(y)*((x-cx)*(1-1/s)+1.5*np.sin(y/7+6.283*2*t)+1.0*np.sin(y/4.2-6.283*3*t)),lambda x,y:top(y)*((y-b[3]-8)*(1-1/s)+1.6*np.sin(x/7.5+6.283*2*t)))
        for k in('eyeL','eyeR'): p.l(T[k],4,sx=1+.12*g,sy=1+.16*g)
        p.l(T['mouth'],6,sx=1+.12*g,sy=1+.3*g)
        for k,s in(('puffL',-1),('puffR',1)):
            if k in T: p.l(T[k],4,sx=1+.16*g,sy=1+.16*g,dx=s*2.2*g,dy=-2*g)
        burst(cv,c.puffs,t,.05,8,cx,b[3]-12,56,17,.5,-200,20,g=10,k=2,spin=60); burst(cv,c.puffs,t,.55,8,cx,b[3]-12,56,16,.5,-195,15,g=10,k=7,spin=60); over(cv,p.draw(c.a))
    return d
def skull(c):
    T=c.T; j=T['jaw']; X=T.get('hinge',(78,70)); s=1 if X[0]>50 else -1
    def d(cv,t):
        g=hump(t,.06,.94); o=g*abs(S(t,3.5 if 0 else 4)); n=S(t,2)*g
        w=lambda x,y:ss(j-2.5,j+2.5,y+T.get('slope',0)*(x-50))
        p=P().g(50,94,rot=6*n,dy=-2.2*o,sy=1+.015*o).turn(50,45,50,2.5*n,-1*o)
        p.off(lambda x,y:0*x,lambda x,y:w(x,y-3*o)*5.6*o)
        for k in('eyeL','eyeR'): p.l(T[k],5,sy=1-.2*o,sx=1+.05*o)
        over(cv,p.draw(c.a))
    return d
def check(c):
    T=c.T; b=T['tick']; tk=cut(c.a,b); base=lift(c.a,[tk],False,13); x,y=ctr(b)
    def d(cv,t):
        s=keys(t,(0,1),(.10,T.get('small',.45)),(.24,1.2),(.34,.94),(.44,1),(1,1)); q=keys(t,(0,0),(.12,1),(.24,-.8),(.38,.25),(.5,0),(1,0)); burst(cv,c.bit['star'],t,.16,9,50,50,62,15,.5,g=4,k=4)
        G=lambda:P().g(50,55,sx=1-.06*q,sy=1-.06*q,rot=-7*q); w=G().draw(base); over(w,G().g(x,y,sx=s,sy=s,rot=-18*q).draw(tk)); shine(w,t,.34,.8,.6); over(cv,w)
    return d
def rocket(c):
    T=c.T; f=T['flame']; X,Y=T.get('dirv',(.7,-.71)); bx,by=(T.get('nozzle') or (32,68))
    def d(cv,t):
        cr=keys(t,(0,0),(.26,1),(.34,1),(.46,0),(1,0)); q=S(t,18)*(.5*cr+.18); go=ss(.34,.62,t)**1.6 if t<.66 else 0; back=1-ss(.66,.95,t) if t>=.66 else 0
        z=1-.86*go if t<.66 else 1-.55*back; D=95*go-(46*back if t>=.66 else 0); o=1-ss(.75,1,go) if t<.66 else 1-ss(.55,1,back)
        fl=.16*S(t,9)+.10*S(t,14)+.45*cr+.9*(0<go)+.35*back
        along=lambda x,y:(x-bx)*-X+(y-by)*-Y       # how far behind the nozzle
        def st(x,y): A=along(x,y); return np.maximum(A-1,0)*(1-1/(1+.11*fl))
        def wob(x,y): A=np.maximum(along(x,y),0); return A*.07*np.sin(A/4-6.283*7*t)
        p=P().g(50,50,sx=z,sy=z,dx=X*D-X*1.2*cr+q*.8,dy=Y*D-Y*1.2*cr+q*.6,rot=1.5*q); p.off(lambda x,y:-X*st(x,y)+Y*wob(x,y),lambda x,y:-Y*st(x,y)-X*wob(x,y)); over(cv,p.draw(c.a),o)
        if t<.7: burst(cv,c.puffs,t,.26,9,bx-X*8,by-Y*8,28,15,.42,60,215,g=0,k=6,spin=40)
    return d
def crown(c):
    T=c.T
    def d(cv,t):
        burst(cv,c.bit['star'],t,.40,9,50,48,58,12,.5,-190,10,g=14,k=8); h=hop(t,.12,.42); l=spr(t,.42,3,7)*(1-ss(.9,1,t)); pr=hump(t,0,.16)
        over(cv,P().g(50,92,rot=7*h*1-4*l,sx=1+.06*pr+.06*l-.03*h,sy=1-.09*pr-.09*l+.05*h,dy=-11*h).turn(50,55,60,3*S(t),0).draw(c.a)); shine(cv,t,.45,.85,.75)
        for i,(x,y) in enumerate(T['tips']): u=((t-.42-.14*i)%1)/.42; c.bit['star'].at(cv,x,y,20*math.sin(math.pi*min(u,1))*(u<1),90*u)
    return d
def ok(c):
    T=c.T; F_=T['fingers']; rg=T['ring']
    def d(cv,t):
        p=P().g(T.get('wx',50),98,rot=5*S(t),sx=1+.025*hump(t,.42,.62),sy=1-.04*hump(t,.42,.62)+.03*hump(t,.58,.8))
        for i,(bx,by,tx,ty) in enumerate(F_):
            L=math.hypot(tx-bx,ty-by); ux,uy=(tx-bx)/L,(ty-by)/L; w=S(t,2,-.12*i)*T.get('amp',9)*(.55+.45*S(t,1,.2))
            p.bend(bx,by,w,lambda x,y,bx=bx,by=by,ux=ux,uy=uy,L=L:ss(.05,.8,((x-bx)*ux+(y-by)*uy)/L)*(1-ss(5.5,9.5,np.abs((x-bx)*uy-(y-by)*ux))))
        s=1+.13*hump(t,.4,.66)-.08*hump(t,.24,.42); p.l(rg,9,sx=s,sy=s); x,y=ctr(rg); burst(cv,c.bit['star'],t,.5,8,x,y,36,13,.45,g=4,k=5); over(cv,p.draw(c.a))
    return d
def pray(c):
    def d(cv,t):
        b=keys(t,(0,0),(.3,1),(.5,1),(.78,0),(1,0)); s=spr(t,.02,4,9)*0; n=hump(t,.8,1)
        k=lambda x,y:(1-ss(0,88,y))
        p=P().g(50,97,sy=1-.13*b+.02*n,sx=1+.05*b).off(lambda x,y:(x-50)*k(x,y)*.10*b,lambda x,y:0*x)
        q=.018*S(t,8)*hump(t,.25,.6); p.g(50,60,sx=1+q); over(cv,p.draw(c.a)); shine(cv,t,.5,.95,.45)
        for i in range(8):
            a=math.radians(-172+i*164/7); u=((t-.1-.03*(i%3))%1)/.75
            if u<1: r=42+15*u; c.bit['star'].at(cv,50+math.cos(a)*r,44+math.sin(a)*r*.98,9.5*math.sin(math.pi*u),60*u)
    return d
def strong(c):
    T=c.T; e=T['elbow']; bi=T['biceps']; s=T.get('dir',1)
    def d(cv,t):
        f=keys(t,(0,0),(.09,-.25),(.24,1),(.4,.75),(.5,-.1),(.64,1),(.78,.9),(.94,0),(1,0)); q=S(t,20)*.35*(f>.8)
        x,y=ctr(bi); burst(cv,c.bit['star'],t,.6,7,x,y,46,14,.38,-170,-10,g=8,k=9)
        w=lambda x,y:(1-ss(30,72,y))*(1-ss(.5*0+58,82,x if s>0 else 100-x))
        p=P().g(50,96,sx=1+.02*f,sy=1+.02*f,dx=q,rot=-1.5*f*s).bend(*e,s*7*f,w).l(bi,14,sx=1+.10*f,sy=1+.30*f,dy=-3.2*f); over(cv,p.draw(c.a)); shine(cv,t,.24,.55,.4)
        
    return d
def thumb(c,up):
    T=c.T; b=T['base']; tip=T['tip']; w0=T['wrist']; s=1 if w0[0]>50 else -1; L=math.hypot(tip[0]-b[0],tip[1]-b[1]); ux,uy=(tip[0]-b[0])/L,(tip[1]-b[1])/L
    def d(cv,t):
        wd=keys(t,(0,0),(.2,1),(.34,0),(1,0))+.55*keys(t,(0,0),(.5,0),(.62,1),(.72,0),(1,0)); k=(1.15*spr(t,.3,2.6,6.5)+.55*spr(t,.68,3,8))*(1-ss(.9,1,t)); v=1 if up else -1
        p=P().g(*w0,rot=v*s*(11*wd-15*k),sx=1+.04*wd-.04*k,sy=1-.06*wd+.06*k,dy=v*(3.2*wd-5*k)).bend(*b,v*s*(12*wd-17*k),lambda x,y:ss(.0,.75,((x-b[0])*ux+(y-b[1])*uy)/L)*(1-ss(17,27,np.abs((x-b[0])*uy-(y-b[1])*ux)))); 
        if 'fing' in T: p.l(T['fing'],8,sx=1+.05*wd-.05*k,sy=1-.05*wd)
        if up: burst(cv,c.bit['star'],t,.34,8,tip[0],tip[1]+18,36,13,.45,-195,15,g=10,k=3)
        over(cv,p.draw(c.a))
    return d
like=lambda c:thumb(c,1); down=lambda c:thumb(c,0)
def tada(c):
    T=c.T; m=T['mouth']; ti=T['tip']; ux,uy=m[0]-ti[0],m[1]-ti[1]; L=math.hypot(ux,uy); ux/=L; uy/=L; a0=math.degrees(math.atan2(uy,ux))
    def d(cv,t):
        r=hump(t,0,.2); k=spr(t,.18,3,6)*(1-ss(.9,1,t)); f=hump(t,.16,.5)
        A=lambda x,y:np.maximum((x-m[0])*ux+(y-m[1])*uy-T.get('out',6),0)
        p=P().g(*ti,rot=-6*r+9*k,sx=1-.06*r+.05*k,sy=1-.06*r+.05*k,dx=-ux*3*k,dy=-uy*3*k)
        st=1+.10*k-.12*r; p.off(lambda x,y:ux*A(x,y)*(1-1/st)-uy*A(x,y)*.07*np.sin(A(x,y)/7-6.283*2*t),lambda x,y:uy*A(x,y)*(1-1/st)+ux*A(x,y)*.07*np.sin(A(x,y)/7-6.283*2*t)); over(cv,p.draw(c.a))
        B=c.bit['conf']+[c.bit['star']]; burst(cv,B,t,.17,16,*m,62,13,.75,a0-62,a0+62,g=34,k=1); burst(cv,B,t,.5,9,*m,46,10,.5,a0-50,a0+50,g=26,k=6)
    return d
def hundred(c):
    T=c.T; B=[T['a'],T['b'],T['c']]+T['lines']; g=(np.mgrid[0:Q,0:Q]+.5)*100/Q; Y,X=g[0],g[1]
    def sd(b): qx=np.abs(X-(b[0]+b[2])/2)-(b[2]-b[0])/2; qy=np.abs(Y-(b[1]+b[3])/2)-(b[3]-b[1])/2; return np.hypot(np.maximum(qx,0),np.maximum(qy,0))+np.minimum(np.maximum(qx,qy),0)
    own=np.argmin([sd(b) for b in B],0) if 'sep' not in T else T['sep'](X,Y); L=[c.a*cv2.GaussianBlur((own==i).astype(np.float32),(0,0),.7)[...,None] for i in range(5)]
    n,lab,st,_=cv2.connectedComponentsWithStats((c.a[...,3]>.3).astype(np.uint8))      # what is whole of itself goes whole to one
    own2=own.copy(); 
    for i in range(1,n): m=lab==i; v=np.bincount(own[m],minlength=5); own2[m]=np.where(v[own[m]]<.06*v.sum(),v.argmax(),own[m])
    L=[c.a*cv2.GaussianBlur(((own2==i)|((cv2.dilate((own2==i).astype(np.uint8),np.ones((3,3),np.uint8))>0)&(lab==0))).astype(np.float32),(0,0),.6)[...,None] for i in range(5)]
    def d(cv,t):
        burst(cv,c.bit['star'],t,.44,10,50,42,62,14,.5,-195,15,g=10,k=2); w=np.zeros_like(cv); G=lambda:P().g(50,60,rot=2*S(t))
        k=keys(t,(0,0),(.3,0),(.42,1),(.56,.2),(.66,.8),(.9,0),(1,0))
        if T.get('wave'):       # nothing cut: a wave goes through the three of them
            H=[(ctr(B[i])[0],hop(t,.04+.11*i,.30+.11*i),spr(t,.30+.11*i,4,10)*(1-ss(.85,1,t))) for i in range(3)]; y0=T['lines'][0][1]; hw=17
            f=lambda x,y:sum((9*h-3*l)*np.exp(-((x-cx)/hw)**2) for cx,h,l in H)*(1-ss(y0-26,y0+10,y)); p=G().off(lambda x,y:0*x,lambda x,y:-f(x,y))
            for i,b in enumerate(T['lines']): p.l(b,3,sy=1+.12*k,dx=1.2*S(t,3)*k)
            over(w,p.draw(c.a)); shine(w,t,.5,.92,.65); over(cv,w); return
        for i,b in enumerate(T['lines']): x,y=ctr(b); over(w,G().g(b[0],y,sx=1+.07*k*(1-i*.4),sy=1+.2*k,dx=1.5*S(t,3)*k).draw(L[3+i]))
        for i in range(3):
            b=B[i]; t0=.04+.11*i; h=hop(t,t0,t0+.24); l=spr(t,t0+.24,4,10)*(1-ss(.85,1,t)); over(w,G().g((b[0]+b[2])/2,b[3],dy=-11*h,rot=(i-1)*5*h,sy=1+.06*h-.12*l,sx=1-.04*h+.07*l).draw(L[i]))
        shine(w,t,.5,.92,.65); over(cv,w)
    return d
def camera(c):
    T=c.T; g=((np.mgrid[0:Q,0:Q]+.5)*100/Q).astype(np.float32); Y,X=g[0],g[1]; D=[]; rs=T['reels']
    for i,(x,y,r,ry) in enumerate(rs):
        in_=lambda q,e=0:np.hypot(X-q[0],(Y-q[1])/q[3])<q[2]+e
        a=c.a.copy(); hid=np.zeros((Q,Q),bool)
        for q in rs[i+1:]: hid|=in_(q,.8)
        if 'hide' in T: hid|=T['hide'](X,Y)
        for k in (180,90,270,120,240):        # what another one covers is taken from its own other side
            if not hid.any(): break
            p=np.radians(k); u,v=X-x,(Y-y)/ry; sx_,sy_=u*np.cos(p)-v*np.sin(p)+x,(u*np.sin(p)+v*np.cos(p))*ry+y; m=lambda z,f:cv2.remap(z,(sx_*Q/100-.5).astype(np.float32),(sy_*Q/100-.5).astype(np.float32),f); bad=m(hid.astype(np.float32),0)>.01; ok=hid&~bad; a[ok]=m(a,1)[ok]; hid=hid&bad
        D.append(a*(1-ss(r*.86,r*.93,np.hypot(X-x,(Y-y)/ry)))[...,None].astype(np.float32))
    def d(cv,t):
        q=S(t,12)*.35; n=S(t); G=lambda:P().g(50,92,rot=2.4*n+.4*q,dy=.5*q,sx=1+.012*S(t,4),sy=1-.018*S(t,4)); p=G().hold()
        if 'lens' in T: s=1+.1*hump(t,.1,.4)+.1*hump(t,.55,.85); p.l(T['lens'],5,sx=s,sy=s)
        over(cv,p.draw(c.a))
        for (x,y,r,ry),a in zip(rs,D): over(cv,G().spin(x,y,r+3,360/T.get('sym',1)*T.get('turns',1)*t,.5,ry).draw(a))
        if 'light' in T: x,y=T['light']; u=(t-.5)/.3; c.bit['star'].at(cv,x,y,24*math.sin(math.pi*u) if 0<u<1 else 0,70*u)
    return d
def fire(c):
    T=c.T; b=T['inner']; ix,iy=(b[0]+b[2])/2,b[3]
    def d(cv,t):
        h=lambda y:1-ss(4,86,y); w=2*math.pi
        p=P().g(50,96,sx=1-.03*S(t,4),sy=1+.05*S(t,4),rot=2*S(t,2))
        p.off(lambda x,y:4.6*h(y)**1.3*(np.sin(w*3*t+y/8.3)+.45*np.sin(w*4*t+y/4.8+x/25)),lambda x,y:3.4*h(y)*np.sin(w*3*t+x/20))
        k=S(t,5); p.l(b,7,sx=1+.05*k,sy=1+.11*k,dy=-1.5*k); over(cv,p.draw(c.a))
        for x,p0,y,s in((26,.02,34,-1),(70,.35,24,1),(55,.62,8,-1),(36,.8,26,-1),(76,.14,30,1)):
            u=((t-p0)%1)/.42
            if u<1: c.fl.at(cv,x+s*4*u+1.8*math.sin(u*7),y+6-28*u,19*(1-.7*u)*ss(0,.15,u),s*14*math.sin(u*6),1-ss(.65,1,u))
    return d
def dynamite(c):
    T=c.T; st=T['star']; sx,sy=ctr(st); P0=T['fuse']; L=math.hypot(sx-P0[0],sy-P0[1])
    def d(cv,t):
        g=keys(t,(0,0),(.5,1),(.56,1),(.62,0),(1,0)); up=hop(t,.6,.8); ld=spr(t,.8,3.2,14)*(1-ss(.93,1,t)); j=g*S(t,17); j2=g*C(t,13); e=ss(0,.12,t)*(1-ss(.86,1,t)); an=(9*S(t,3)+4*S(t,7))*e-8*up+16*ld
        p=P().g(43,93,rot=4.5*j+7*up,sx=1+.09*g+.1*ld-.05*up,sy=1+.055*g-.13*ld+.05*up,dx=.9*j2,dy=-5*up)
        z=1+.12*S(t,9)*e+.12*g; p.bend(*P0,an,lambda x,y:ss(.1,.8,((x-P0[0])*(sx-P0[0])+(y-P0[1])*(sy-P0[1]))/L/L)).l(st,6,sx=z,sy=z,rot=9*S(t,5)*e); over(cv,p.draw(c.a))
        for q in range(12):
            u=((t*2-q/12)%1)/.42; a=q*2.4
            if u<1: c.bit['star'].at(cv,sx+.9*j2+math.cos(a)*(6+20*u),sy-7*up+math.sin(a)*(6+20*u)+9*u*u,8.5*(1-u),200*u+q*40,(1-ss(.7,1,u))*e)
    return d
def clap(c):
    """two hands: each side follows its own wrist, so they part and meet"""
    if c.pack=='puffy': return oldclap(c)
    T=c.T; tk=comps(c.a); o=T.get('o',(45,45)); body=c.a.copy(); 
    for a,_ in tk: body=body*(1-(a[...,3:]>0))
    tk=[(Bit(a),ce,max(np.ptp(np.where(a[...,3]>.3)[0]),np.ptp(np.where(a[...,3]>.3)[1]))*100/Q) for a,ce in tk]; X=T.get('mid',(50,50))
    if 'split' in T:
        g=((np.mgrid[0:Q,0:Q][1]+.5)*100/Q); w=(g<T['split']).astype(np.float32)[...,None]; HL,HR=body*w,body*(1-w)
    def d(cv,t):
        n=4; u=(t*n)%1; gap=math.sin(math.pi*u/.6) if u<.6 else 0; hit=math.exp(-7*(u-.6)/.4)*math.cos(10*(u-.6)/.4) if u>=.6 else 0
        nx,ny=T.get('ax',(1,0)); 
        side=lambda x,y:np.tanh(((x-X[0])*nx+(y-X[1])*ny)/16)
        p=P().g(50,95,sx=1-.05*gap+.05*hit,sy=1+.04*gap-.055*hit,dy=-1.5*gap,rot=2*S(t,2))
        p.off(lambda x,y:side(x,y)*(-5*gap*-1)*(1-ss(35,105,y)),lambda x,y:0*x).turn(50,45,45,0,-2.5*gap+3*hit); 
        if 'split' in T: over(cv,P().g(50,95,sy=1-.04*hit,rot=2*S(t,2)).g(14,92,rot=-9*gap,dx=-3.5*gap).draw(HL)); over(cv,P().g(50,95,sy=1-.04*hit,rot=2*S(t,2)).g(86,92,rot=9*gap,dx=3.5*gap).draw(HR))
        else: over(cv,p.draw(body))
        q=(u-.58)/.42
        for B,ce,z in tk:
            dx,dy=ce[0]-o[0],ce[1]-o[1]; l=math.hypot(dx,dy); dx/=l; dy/=l
            if q>=0: e=1-(1-min(1,q*1.5))**3; B.at(cv,ce[0]+dx*(-10+11.5*e),ce[1]+dy*(-10+11.5*e),z*(.55+.5*e),0,ss(0,.12,q))
            elif u<.32: v=u/.32; B.at(cv,ce[0]+dx*(1.5+7*v),ce[1]+dy*(1.5+7*v),z*(1.05-.45*v),0,1-v)
    return d

def oldclap(c):
    import oldpup as o; b=bb(png('puffy','clap')[...,3]); H,w=png('puffy','clap').shape[:2]; b=[b[0]*1000/w,b[1]*1000/H,b[2]*1000/w,b[3]*1000/H]; n=bb(c.a[...,3]*255); k=100/Q; sx=(n[2]-n[0])*k/(b[2]-b[0]); sy=(n[3]-n[1])*k/(b[3]-b[1])
    o.C=W; o.BIG=1; o.V=np.array([[sx/U,0,(n[0]*k-b[0]*sx+14)/U],[0,sy/U,(n[1]*k-b[1]*sy+14)/U],[0,0,1.]]); os.chdir('/tmp/tg'); d=o.clap()
    def f(cv,t): z=np.zeros((W,W,4),np.float32); d(z,t); z[...,:3]/=255; over(cv,z)
    return f
