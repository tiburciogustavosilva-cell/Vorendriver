import sys,time,numpy as np
from sdf import *; import studio as S
VOX=float(sys.argv[1]);W=int(sys.argv[2]);SMP=int(sys.argv[3]);OUT=sys.argv[4];COLOR='#1f5fdc'
t0=time.time();S.reset();S.studio();S.tag('chao',S.floor())
paint=S.mat('paint',COLOR,.38,.15,1);glass=S.mat('glass','#0b1326',.06,0,1);black=S.mat('black','#090e1b',.33,0,0,0,.35)
trim=S.mat('trim','#1a2134',.45);rubber=S.mat('rubber','#15181f',.62,spec=.3);rim=S.mat('rim','#dfe5ee',.28,.7,.5);dark=S.mat('dark','#0a0d15',.8)
led=S.mat('led','#e9f4ff',.3,emit=5);silver=S.mat('silver','#eef1f6',.22,.75,1);blue=S.mat('blue','#3f83f0',.3,.1,1);red=S.mat('red','#e23b3b',.2,0,1,.6)
WY=(-1.06,1.08);WZ=.37;WX=.77
side=curve([(-1.60,.36),(-1.63,.60),(-1.56,.80),(-1.36,.90),(-.90,.99),(.4,1.01),(1.50,1.02),(1.60,.86),(1.62,.45),(1.52,.30),(-1.5,.28)],.06)
plan=curve([(0,-1.57),(.44,-1.52),(.66,-1.30),(.74,-.9),(.76,0),(.75,.9),(.69,1.34),(.48,1.52),(0,1.55),(-.4,1.55),(-.4,-1.57)],.13,2,(0,8,9,10))
front=curve([(0,.26),(.74,.26),(.86,.42),(.875,.62),(.85,.80),(.78,1.02),(0,1.05),(-.3,1.05),(-.3,.26)],.03,2,(0,7,8))
gside=curve([(-1.0,.95),(-.44,1.45),(-.18,1.52),(.5,1.545),(1.12,1.50),(1.46,1.12),(1.50,.90)],.05)
gfront=curve([(0,.85),(.78,.85),(.765,1.0),(.63,1.46),(.48,1.55),(0,1.575),(-.3,1.575),(-.3,.85)],.03,2,(0,6,7))
gplan=curve([(0,-1.12),(.5,-1.04),(.74,-.72),(.77,0),(.75,1.0),(.6,1.42),(0,1.5),(-.3,1.5),(-.3,-1.12)],.03,2,(0,6,7,8))
ax=lambda p:[np.abs(p[0]),p[1],p[2]]
def green(p):
    x,y,z=ax(p); return smax(smax(gside(y,z),gfront(x,z),.09),gplan(x,y),.12)
def lower(p):
    x,y,z=ax(p)
    d=smax(smax(side(y,z),plan(x,y),.13),front(x,z),.11)
    for wy in WY: d=smin(d,np.maximum(cylx([x,y,z],wy,WZ,.475,.6,.29,.06),.2-z),.07)      # para-lamas
    return d
def shell(p): return smin(lower(p),green(p),.05)
win1=poly([(-.70,1.03),(-.36,1.38),(-.20,1.42),(.34,1.44),(.34,1.03)],.03)
win2=poly([(.46,1.03),(.46,1.44),(1.02,1.41),(1.26,1.12),(1.24,1.03)],.03)
ws=poly([(-.3,1.095),(.60,1.095),(.52,1.40),(.44,1.44),(-.3,1.455)],.04)
def windows(p):
    x,y,z=ax(p)
    s=np.maximum(np.minimum(win1(y,z),win2(y,z)),.45-x)
    f=np.maximum(ws(x,z),y+.33+(.0)*z);b=np.maximum(ws(x,z),1.0-y)
    return np.minimum(np.minimum(s,f),b)
panel=lambda x,z:rbox2(x,z,0,.675,.675,.175,.17)
grille=lambda x,z:rbox2(x,z,0,.375,.46,.052,.05)
def arches(p):
    x,y,z=ax(p);return np.minimum(*[cylx([x,y,z],wy,WZ,.425,.72,.40) for wy in WY])
def seams(p):
    """linhas de porta, capô e porta-malas"""
    x,y,z=ax(p)
    door=np.abs(rbox2(y,z,-.09,.86,.50,.56,.12))-.0085; door=np.maximum(np.maximum(door,.5-x),np.maximum(.36-z,z-1.02))
    hood=np.abs(rbox2(x,y,0,-1.3,.60,.42,.10))-.0085; hood=np.maximum(hood,np.maximum(.82-z,y+.93))
    return np.minimum(door,hood)
def body(p):
    x,y,z=ax(p);s=shell(p)
    d=smax(s,-smax(windows(p),-(s+.035),.006),.012)
    d=smax(d,-arches(p),.018)
    fr=y+1.0
    d=smax(d,-np.maximum(np.maximum(panel(x,z)-.008,fr),-(s+.05)),.012)
    d=smax(d,-np.maximum(np.maximum(grille(x,z),fr),-(s+.07)),.02)
    d=smax(d,-np.maximum(seams(p),-(s+.014)),.006)
    d=np.maximum(d,-np.maximum(rbox2(x,z,.55,.74,.14,.05,.05),np.maximum(1.2-y,-(s+.02))))
    return d
lo,hi=(-.95,-1.75,.2),(.95,1.72,1.66)
mesh('body',body,lo,hi,VOX,paint)
mesh('glass',lambda p:smax(shell(p)+.006,windows(p)+.004,.012),lo,hi,VOX,glass)
mesh('inner',lambda p:np.maximum(shell(p)+.045,.02-arches(p)),lo,hi,VOX*1.6,dark)
fr=lambda p:p[1]+1.0
mesh('panel',lambda p:smax(np.maximum(shell(p)+.006,fr(p)),panel(np.abs(p[0]),p[2])+.004,.012),(-.75,-1.75,.45),(.75,-1.0,.9),VOX*.7,black)
mesh('sill',lambda p:smax(smax(shell(p)-.005,p[2]-.295,.02),-arches(p)+.006,.02),lo,(.95,1.72,.4),VOX,trim)
# lanternas traseiras
mesh('tail',lambda p:np.maximum(np.maximum(shell(p)+.004,1.2-p[1]),rbox2(np.abs(p[0]),p[2],.55,.74,.134,.044,.044)),(-.8,1.2,.6),(.8,1.75,.9),VOX,red)
# maçanetas e retrovisores
mesh('handle',lambda p:np.minimum(cap(ax(p),(.868,.19,.90),(.872,.32,.90),.014),1),(-.92,.1,.85),(.92,.4,.95),VOX*.6,paint)
mir=lambda p:smin(ell(ax(p),(.90,-.66,1.085),(.095,.06,.068)),cap(ax(p),(.76,-.62,1.03),(.86,-.64,1.06),.022),.03)
mesh('mirror',mir,(-1.03,-.75,.98),(1.03,-.55,1.18),VOX*.7,paint)
# rodas
def tire(p):
    x=np.abs(p[0]);d=9
    for wy in WY:
        q=cylx([x,p[1],p[2]],wy,WZ,.355,WX,.115,.055);q=smax(q,-cylx([x,p[1],p[2]],wy,WZ,.245,WX+.05,.2),.012);d=np.minimum(d,q)
    return d
def rims(p):
    x=np.abs(p[0]);d=9
    for wy in WY:
        y,z=p[1]-wy,p[2]-WZ;r=np.hypot(y,z);a=np.arctan2(z,y);n=5;k=np.mod(a+np.pi/n,2*np.pi/n)-np.pi/n
        ring=np.maximum(np.maximum(r-.248,.212-r),np.abs(x-WX-.03)-.075)
        u,v=r*np.cos(k),r*np.sin(k)
        spoke=np.maximum(np.maximum(np.abs(v)-(.050-.05*u),np.abs(x-WX-.075+.10*r)-.018),r-.235)
        hub=np.maximum(r-.06,np.abs(x-WX-.065)-.028)
        d=np.minimum(d,smin(smin(ring,spoke,.025),hub,.02))
    return d
mesh('tire',tire,(-.92,-1.45,0),(.92,1.46,.75),VOX*.8,rubber)
RODAS={n:S.wheel(mesh('rim_'+n,rims,(.55,wy-.29,.08),(.92,wy+.29,.66),VOX*.5,rim),(WX,wy,WZ)) for n,wy in zip(('frente','tras'),WY)}
mesh('disc',lambda p:np.minimum(*[cylx(ax(p),wy,WZ,.23,WX-.03,.03) for wy in WY]),(-.85,-1.35,.1),(.85,1.36,.65),VOX,dark)
# V da marca: medidas do símbolo oficial, no centro do painel
def V(pts,cx,cz,size):
    k=size/444;return poly([((a-628)*k+cx,-(b-625)*k+cz) for a,b in pts])
vs=V([(285,403),(468,403),(754,792),(612,847)],0,.675,.18);vb=V([(793,489),(972,489),(754,792),(664,670)],0,.675,.18)
sh=lambda p:np.maximum(shell(p)-.010,fr(p))
mesh('v1',lambda p:smax(sh(p),vs(p[0],p[2]),.005),(-.2,-1.75,.55),(.2,-1.3,.78),VOX*.35,silver)
mesh('v2',lambda p:smax(sh(p),vb(p[0],p[2]),.005),(-.2,-1.75,.55),(.2,-1.3,.78),VOX*.35,blue)
# rosto de LED
EX,EZ=.40,.675

def eyes(state,o=0):
    def f(p):
        x,z=np.abs(p[0])-EX,p[2]-EZ
        if state=='medium': d=rbox2(x,z,0,0,.080,.112,.080)
        elif state=='happy': zz=z+.055;d=smin(np.maximum(np.abs(np.hypot(x,zz)-.105)-.030,-zz),np.hypot(np.abs(x)-.105,zz)-.030,.001)
        elif state=='tired': d=smax(rbox2(x,z,0,0,.090,.112,.080),z-(.020-.34*x),.02)
        else: zz=z-.04;d=smin(np.maximum(np.abs(np.hypot(x,zz)-.10)-.021,zz),np.hypot(np.abs(x)-.10,zz)-.021,.001)
        return smax(np.maximum(shell(p)-(.002+o*.3),fr(p)),d+o,.006)
    return f
ledb=S.mat('ledb','#4d9dff',.3,emit=3.2)
for st in ('medium','happy','tired','resting'):
    dim=st in('tired','resting')
    S.tag('led_'+st,mesh('ea_'+st,eyes(st),(-.62,-1.75,.48),(.62,-1.1,.86),VOX*.4,ledb))
    S.tag('led_'+st,mesh('eb_'+st,eyes(st,.012 if st!='resting' else .009),(-.62,-1.75,.48),(.62,-1.1,.86),VOX*.4,led))
import acc
acc.make('bone',(0,.18,1.572),1.55,VOX);acc.make('coroa',(0,.22,1.575),1.45,VOX);acc.make('antena',(.18,1.02,1.555),1.15,VOX)
lens=curve([(-.185,.12),(.20,.13),(.235,.06),(.17,-.135),(0,-.17),(-.13,-.14),(-.19,-.02)],0,2)
acc.make('oculos',(0,0,0),1.0,VOX,surf=lambda p:np.maximum(shell(p),fr(p)),EX=.355,EZ=.70,lens=lambda x,z:lens(x,z),front=((-.8,-1.8,.4),(.8,-1.0,1.0)))
print('malha',round(time.time()-t0,1))
S.camera(30,6.5,9.2,(0.04,.0,.84),lens=76)
import json;COL=json.loads(sys.argv[5]) if len(sys.argv)>5 else {'azul':'#1f5fdc'}
S.spin(OUT,W,int(W*.8),64,RODAS)
S.layers(OUT,W,int(W*.8),SMP,COL,paint,('medium','happy','tired','resting'),('bone','oculos','antena','coroa'));print('total',round(time.time()-t0,1))
