# The iPhone frame of roarme.app (Alex, 26 Dec 2026: "a much better and more realistic iPhone"): writes phone.png here; then
# convert phone.png -quality 90 landing/phone.webp and -resize 720x landing/phone-s.webp
import math,asyncio
# units: the screen is 1000 wide, 2171.7 high; frame .037 a side
SW,SH=1000,1000*1303/600; B=37; M=20  # M: room round for the buttons
W=SW+2*B; H=SH+2*B; CW=W+2*M; CH=H+2*M
def sq(x,y,w,h,r,k=1.0):
    # continuous corner: straight sides end 1.28 r before the corner, as iOS draws it
    a=r*1.28; c1=r*.2; c2=r*.07
    p=lambda X,Y:f'{X:.2f} {Y:.2f}'
    def cor(cx,cy,dx1,dy1,dx2,dy2):
        # from side1 point to side2 point; (dx1,dy1) unit from corner back along side 1, (dx2,dy2) along side 2
        P=lambda s,t:p(cx+dx1*s+dx2*t,cy+dy1*s+dy2*t)
        m=r*.36;q=r*.155
        return f'C {P(r*.84,0)} {P(r*.6,r*.03)} {P(r*.44,r*.115)} S {P(r*.2,r*.25)} {P(r*.115,r*.44)} S {P(0,r*.84)} {P(0,a)} '
    return (f'M {p(x+a,y)} L {p(x+w-a,y)} '+cor(x+w,y,-1,0,0,1)+f'L {p(x+w,y+h-a)} '+cor(x+w,y+h,0,-1,-1,0)
      +f'L {p(x+a,y+h)} '+cor(x,y+h,1,0,0,-1)+f'L {p(x,y+a)} '+cor(x,y,0,1,1,0)+'Z')
R=182
defs='';body=''
def g(id,mul,ang=(0,0,1,1)):
    global defs
    # the light turns round the band: bright top left, a cool dip, a second glint low right
    st=[(0,238),(.08,250),(.2,176),(.34,120),(.5,150),(.64,104),(.8,140),(.92,214),(1,176)]
    s=''.join(f'<stop offset="{o}" stop-color="rgb({min(255,int(v*mul*.985))},{min(255,int(v*mul*.995))},{min(255,int(v*mul*1.03))})"/>' for o,v in st)
    defs+=f'<linearGradient id="{id}" x1="{ang[0]}" y1="{ang[1]}" x2="{ang[2]}" y2="{ang[3]}">{s}</linearGradient>'
def bar(id):
    global defs
    defs+=f'<linearGradient id="{id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3d42"/><stop offset=".04" stop-color="#c9cdd3"/><stop offset=".12" stop-color="#8c9198"/><stop offset=".88" stop-color="#7b8087"/><stop offset=".96" stop-color="#b3b7bd"/><stop offset="1" stop-color="#2b2d31"/></linearGradient>'
bar('btn')
# the buttons: action, volume up, volume down on the left; side button and camera control on the right
def btn(x,y,h,w=12): return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="4" fill="url(#btn)"/><rect x="{x+ (1.5 if x<100 else w-3)}" y="{y+5}" width="1.5" height="{h-10}" fill="#fff" opacity=".35"/>'
L=M-7; Rr=M+W-5
body+=btn(L,M+330,74)+btn(L,M+486,138)+btn(L,M+656,138)+btn(Rr,M+560,222)
body+=f'<rect x="{Rr-1}" y="{M+1372}" width="9" height="196" rx="4" fill="#4b4f55"/>'
# the band, in thin rings: dark lip, rounded shoulder, flat, a fine bevel, the seam
prof=[(0,.34),(1,.62),(2,.92),(3.2,1.04),(4.6,1.0),(6.4,.86),(8.4,.72),(10.4,.62),(12.2,.56),(13.6,.74),(14.6,.98),(15.4,.46),(16.2,.14)]
for i,(d,m) in enumerate(prof):
    g(f'm{i}',m); body+=f'<path d="{sq(M+d,M+d,W-2*d,H-2*d,R-d)}" fill="url(#m{i})"/>'
# antenna lines across the band
for (x,y,w,h) in [(M,M+232,17,8),(M+W-17,M+232,17,8),(M,M+H-240,17,8),(M+W-17,M+H-240,17,8)]:
    body+=f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="#1f2124" opacity=".55"/><rect x="{x}" y="{y+h}" width="{w}" height="1" fill="#fff" opacity=".18"/>'
d=17; body+=f'<path d="{sq(M+d,M+d,W-2*d,H-2*d,R-d)}" fill="#020203"/>'
defs+='<linearGradient id="rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset=".25" stop-color="#fff" stop-opacity=".05"/><stop offset=".7" stop-color="#fff" stop-opacity=".03"/><stop offset="1" stop-color="#fff" stop-opacity=".22"/></linearGradient>'
d=18.4; body+=f'<path d="{sq(M+d,M+d,W-2*d,H-2*d,R-d)}" fill="none" stroke="url(#rim)" stroke-width="1.6"/>'
scr=sq(M+B,M+B,SW,SH,145)
defs+=f'<mask id="hole"><rect width="{CW}" height="{CH}" fill="#fff"/><path d="{scr}" fill="#000"/></mask>'
over=''
# the glass: one wide soft sheen from the top right, almost nothing
defs+=f'<linearGradient id="sheen" x1="1" y1="0" x2=".35" y2=".5"><stop offset="0" stop-color="#fff" stop-opacity=".085"/><stop offset=".42" stop-color="#fff" stop-opacity=".03"/><stop offset=".425" stop-color="#fff" stop-opacity="0"/></linearGradient><clipPath id="sc"><path d="{scr}"/></clipPath>'
over+=f'<g clip-path="url(#sc)"><rect x="{M+B}" y="{M+B}" width="{SW}" height="{SH}" fill="url(#sheen)"/></g><path d="{scr}" fill="none" stroke="#000" stroke-width="3" opacity=".9"/>'
# the island, with its camera
iw,ih=286,84; ix=M+B+(SW-iw)/2; iy=M+B+32
defs+='<radialGradient id="lens" cx=".42" cy=".38" r=".62"><stop offset="0" stop-color="#31507e"/><stop offset=".35" stop-color="#15233c"/><stop offset=".7" stop-color="#080c14"/><stop offset="1" stop-color="#030406"/></radialGradient>'
cx,cy=ix+iw-42,iy+ih/2
over+=f'<rect x="{ix}" y="{iy}" width="{iw}" height="{ih}" rx="{ih/2}" fill="#000"/><circle cx="{cx}" cy="{cy}" r="21" fill="#0a0c10"/><circle cx="{cx}" cy="{cy}" r="16" fill="url(#lens)"/><circle cx="{cx}" cy="{cy}" r="16" fill="none" stroke="#2a3140" stroke-width="1.2" opacity=".7"/><circle cx="{cx-5}" cy="{cy-6}" r="3" fill="#a9c6ff" opacity=".55"/><circle cx="{cx+5}" cy="{cy+6}" r="2" fill="#7a5bd0" opacity=".45"/>'
svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {CW} {CH:.2f}" width="{CW}" height="{CH:.2f}"><defs>{defs}</defs><g mask="url(#hole)">{body}</g>{over}</svg>'
open('phone.svg','w').write(svg); print(CW,CH)
from playwright.async_api import async_playwright
async def m():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(executable_path='/usr/bin/google-chrome');p=await b.new_page(viewport={'width':int(CW),'height':math.ceil(CH)},device_scale_factor=1.5)
        await p.set_content(f'<style>body{{margin:0;background:transparent}}svg{{display:block}}</style>{svg}')
        await p.screenshot(path='phone.png',omit_background=True)
asyncio.run(m())
