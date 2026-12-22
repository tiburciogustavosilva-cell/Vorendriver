import sys,time,numpy as np
from sdf import *; import studio as S
VOX=float(sys.argv[1]);W=int(sys.argv[2]);SMP=int(sys.argv[3]);OUT=sys.argv[4];COLOR='#1f5fdc'
t0=time.time();S.reset();S.studio();S.tag('chao',S.floor())
paint=S.mat('paint',COLOR,.38,.15,1);black=S.mat('black','#090e1b',.33,0,0,0,.35);trim=S.mat('trim','#1a2134',.45);rubber=S.mat('rubber','#15181f',.62,spec=.3)
rim=S.mat('rim','#dfe5ee',.28,.7,.5);steel=S.mat('steel','#b9c2d0',.25,.9);seatm=S.mat('seat','#1c2333',.55);boxm=S.mat('box','#1b2742',.5,0,.25);led=S.mat('led','#e9f4ff',.3,emit=5)
silver=S.mat('silver','#eef1f6',.22,.75,1);blue=S.mat('blue','#3f83f0',.3,.1,1);amber=S.mat('amber','#ff9d2e',.2,0,1,.4);glass=S.mat('mir','#9fb4d6',.05,.9)
ax=lambda p:[np.abs(p[0]),p[1],p[2]]
FY,RY,WZ,WR=-.70,.64,.285,.285
def wheels(p,f):
    return np.minimum(f([np.abs(p[0]),p[1]-FY,p[2]-WZ]),f([np.abs(p[0]),p[1]-RY,p[2]-WZ]))
def tire(q):
    d=np.hypot(np.hypot(q[1],q[2])-.215,q[0]*.98)-.070;return d
def rimf(q):
    r=np.hypot(q[1],q[2]);a=np.arctan2(q[2],q[1]);n=5;k=np.mod(a+np.pi/n,2*np.pi/n)-np.pi/n
    ring=np.maximum(np.maximum(r-.168,.146-r),q[0]-.052);sp=np.maximum(np.maximum(np.abs(r*np.sin(k))-.016,q[0]-.030),r-.16)
    return smin(smin(ring,sp,.008),np.maximum(r-.045,q[0]-.065),.015)
mesh('tire',lambda p:wheels(p,tire),(-.12,-1.0,0),(.12,.94,.58),VOX*.7,rubber)
RODAS={n:S.wheel(mesh('rim_'+n,lambda p:wheels(p,rimf),(-.09,wy-.2,.08),(.09,wy+.2,.49),VOX*.45,rim),(0,wy,WZ)) for n,wy in (('frente',FY),('tras',RY))}
# disco escuro atrás dos raios: dá contraste para o giro aparecer
mesh('disc',lambda p:wheels(p,lambda q:np.maximum(np.hypot(q[1],q[2])-.152,q[0]-.010)),(-.03,-.9,.1),(.03,.84,.47),VOX*.5,S.mat('disc','#101626',.5))
# para-lama dianteiro e garfo
def fender(p):
    x,y,z=ax(p);q=[x,y-FY,z-WZ];r=np.hypot(q[1],q[2])
    d=smax(smax(r-.335,x-.098,.06),-(z-.405-.42*q[1]),.03)
    return smax(d,-np.maximum(r-.305,x-.082),.012)
mesh('fender',fender,(-.13,-1.07,.12),(.13,-.32,.66),VOX*.7,paint)
mesh('fork',lambda p:np.minimum(cap(ax(p),(.092,FY,WZ),(.075,-.50,.74),.020),cylx(ax(p),FY,WZ,.035,.095,.022,.008)),(-.15,-.8,.2),(.15,-.4,.8),VOX*.6,steel)
# escudo frontal: curvo, largo no peito e fino embaixo
sh_s=curve(it=3,r=.03,pts=[(-.46,1.08),(-.585,.86),(-.56,.62),(-.44,.40),(-.32,.30),(-.24,.30),(-.30,.44),(-.40,.66),(-.40,.90),(-.34,1.08)])
sh_f=curve([(0,1.10),(.15,1.10),(.25,.98),(.315,.80),(.30,.58),(.215,.38),(.17,.29),(0,.27),(-.2,.27),(-.2,1.10)],.04,2,(0,7,8,9))
def shield(p):
    x,y,z=ax(p);return smax(sh_s(y-.62*x*x-.12*x,z),sh_f(x,z),.09)
floor_=lambda p:box(ax(p),(0,-.06,.325),(.19,.34,.045),.04)
rb_s=curve([(.14,.34),(.10,.56),(.16,.74),(.60,.79),(1.0,.80),(1.04,.72),(.92,.58),(.78,.46),(.46,.36)],.03)
rb_p=curve([(0,.06),(.17,.10),(.225,.35),(.215,.62),(.13,1.0),(0,1.07),(-.2,1.07),(-.2,.06)],.03,2,(0,5,6,7))
def rear(p):
    x,y,z=ax(p);d=smax(rb_s(y,z),rb_p(x,y),.09)
    g=np.abs(rbox2(y,z,.52,.60,.33,.085,.08))-.0075
    d=np.maximum(d,-np.maximum(np.maximum(g,.1-x),-(d+.012)))
    return smax(d,-cylx([x,y,z],RY,WZ,.325,0,.11),.03)
def bodyf(p): return smin(smin(shield(p),floor_(p),.05),rear(p),.05)
mesh('body',bodyf,(-.42,-.72,.22),(.42,1.12,1.18),VOX,paint)
mesh('mat',lambda p:box(ax(p),(0,-.08,.375),(.15,.27,.008),.006),(-.2,-.4,.34),(.2,.25,.4),VOX*.6,trim)
seat_s=curve([(.10,.77),(.13,.85),(.30,.845),(.55,.86),(.62,.85),(.62,.77)],.03)
mesh('seat',lambda p:smax(seat_s(p[1],p[2]),rbox2(np.abs(p[0]),p[1],0,.35,.185,.32,.15),.05),(-.24,.0,.7),(.24,.72,.92),VOX*.7,seatm)
# motor, tampa e escape
mesh('engine',lambda p:smin(cap(p,(-.12,.28,.30),(-.13,.64,.285),.065),cylx(p,RY,WZ,.10,-.13,.04,.02),.04),(-.24,.1,.1),(-.0,.85,.48),VOX*.7,trim)
mesh('exh',lambda p:cap(p,(-.175,.46,.25),(-.19,.98,.36),.045,.055),(-.27,.36,.17),(-.1,1.08,.45),VOX*.6,steel)
# conjunto do guidão: é o rosto
HC=(0,-.44,1.20)
hs=curve([(-.62,1.10),(-.655,1.22),(-.60,1.36),(-.46,1.42),(-.30,1.38),(-.24,1.22),(-.30,1.08),(-.46,1.03)],.03)
def head(p):
    x,y,z=ax(p);return smax(hs(y-.55*x*x,z),rbox2(x,z,0,1.215,.335,.205,.17),.09)
hpan=lambda x,z:rbox2(x,z,0,1.225,.275,.142,.135)
hfr=lambda p:p[1]+.46
mesh('head',lambda p:smax(head(p),-np.maximum(np.maximum(hpan(p[0],p[2])-.007,hfr(p)),-(head(p)+.04)),.010),(-.4,-.75,.95),(.4,-.1,1.5),VOX*.8,paint)
mesh('hpanel',lambda p:smax(np.maximum(head(p)+.005,hfr(p)),hpan(p[0],p[2])+.004,.012),(-.33,-.75,1.0),(.33,-.42,1.42),VOX*.55,black)
mesh('bar',lambda p:cap(ax(p),(.2,-.34,1.20),(.44,-.24,1.20),.017),(-.5,-.42,1.15),(.5,-.2,1.25),VOX*.5,steel)
mesh('grip',lambda p:cap(ax(p),(.355,-.275,1.20),(.485,-.222,1.20),.032),(-.55,-.35,1.13),(.55,-.17,1.27),VOX*.5,rubber)
mesh('stem',lambda p:cap(ax(p),(.26,-.36,1.30),(.40,-.37,1.475),.011),(-.45,-.42,1.25),(.45,-.3,1.6),VOX*.5,trim)
mfn=lambda p:rbox3(ax(p))
def rbox3(p):
    q=[p[0]-.435,p[1]+.372,p[2]-1.505];return smax(ell(q,(0,0,0),(.10,.050,.066)),q[1]-.018,.012)
mesh('mirror',mfn,(-.56,-.45,1.42),(.56,-.31,1.6),VOX*.5,paint)
_p=mesh('pisca',lambda p:cap(ax(p),(.235,-.545,.93),(.275,-.515,.93),.028),(-.33,-.6,.88),(.33,-.46,.98),VOX*.4,amber);_p.visible_glossy=False
# baú
BC=(0,.80,1.165);BH=(.33,.30,.29)
bx=lambda p:box(p,BC,BH,.055)
mesh('box',lambda p:np.maximum(bx(p),p[2]-1.335),(-.36,.46,.84),(.36,1.13,1.36),VOX*.8,boxm)
mesh('lid',lambda p:np.maximum(box(p,BC,(.345,.315,.30),.06),1.345-p[2]),(-.38,.44,1.32),(.38,1.16,1.5),VOX*.7,paint)
mesh('strip',lambda p:np.maximum(bx(p)-.004,np.abs(p[2]-1.275)-.014),(-.36,.46,1.24),(.36,1.13,1.31),VOX*.5,silver)
mesh('rack',lambda p:box(p,(0,.80,.845),(.20,.24,.018),.015),(-.24,.5,.8),(.24,1.1,.9),VOX*.6,trim)
def V(pts,cu,cz,size):
    k=size/444;return poly([((a-628)*k+cu,-(b-625)*k+cz) for a,b in pts])
A=[(285,403),(468,403),(754,792),(612,847)];B=[(793,489),(972,489),(754,792),(664,670)]
# lateral visível (+x): o V corre no sentido de y
for n,pts,m in (('v1',A,silver),('v2',B,blue)):
    f=V(pts,.80,1.065,.24);mesh(n,lambda p,f=f:smax(np.abs(p[0]-.333)-.007,f(p[1],p[2]),.005),(.32,.5,.9),(.35,1.1,1.24),VOX*.35,m)
    g=V(pts,0,.80,.17);mesh(n+'f',lambda p,g=g:smax(np.maximum(shield(p)-.008,p[1]+.45),g(p[0],p[2]),.005),(-.2,-.72,.65),(.2,-.45,.95),VOX*.35,m)
EX,EZ=.148,1.225

def eyes(state,o=0):
    def f(p):
        x,z=np.abs(p[0])-EX,p[2]-EZ
        if state=='medium': d=rbox2(x,z,0,0,.058,.084,.058)
        elif state=='happy': zz=z+.04;d=smin(np.maximum(np.abs(np.hypot(x,zz)-.076)-.022,-zz),np.hypot(np.abs(x)-.076,zz)-.022,.001)
        elif state=='tired': d=smax(rbox2(x,z,0,0,.066,.082,.058),z-(.014-.34*x),.015)
        else: zz=z-.03;d=smin(np.maximum(np.abs(np.hypot(x,zz)-.072)-.016,zz),np.hypot(np.abs(x)-.072,zz)-.016,.001)
        return smax(np.maximum(head(p)-(.002+o*.3),hfr(p)),d+o,.005)
    return f
ledb=S.mat('ledb','#4d9dff',.3,emit=3.2)
for st in ('medium','happy','tired','resting'):
    S.tag('led_'+st,mesh('ea_'+st,eyes(st),(-.27,-.72,1.1),(.27,-.46,1.36),VOX*.3,ledb))
    S.tag('led_'+st,mesh('eb_'+st,eyes(st,.009 if st!='resting' else .007),(-.27,-.72,1.1),(.27,-.46,1.36),VOX*.3,led))
import acc
acc.make('bone',(0,-.45,1.405),1.0,VOX);acc.make('coroa',(0,-.45,1.41),.95,VOX);acc.make('antena',(.18,.98,1.465),.85,VOX,face=33)
lens=curve([(-.115,.085),(.125,.09),(.145,.04),(.105,-.09),(0,-.11),(-.085,-.09),(-.12,-.01)],0,2)
acc.make('oculos',(0,0,0),.7,VOX,surf=lambda p:np.maximum(head(p),hfr(p)),EX=.15,EZ=1.235,lens=lambda x,z:lens(x,z),front=((-.4,-.8,1.05),(.4,-.46,1.42)))
print('malha',round(time.time()-t0,1))
S.camera(30,6.5,7.3,(0.03,.06,.88),lens=76)
import json;COL=json.loads(sys.argv[5]) if len(sys.argv)>5 else {'azul':'#1f5fdc'}
S.spin(OUT,W,int(W*.8),64,RODAS)
S.layers(OUT,W,int(W*.8),SMP,COL,paint,('medium','happy','tired','resting'),('bone','oculos','antena','coroa'));print('total',round(time.time()-t0,1))
