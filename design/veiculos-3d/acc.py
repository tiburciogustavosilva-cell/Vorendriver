"""Acessórios em 3D: boné, coroa, antena com estrela e óculos."""
import numpy as np, studio as S
from sdf import *
from math import cos,sin,radians
def at(p,o,k): return [(p[i]-o[i])/k for i in range(3)]
def bbox(o,k,lo,hi): return [o[i]+lo[i]*k for i in range(3)],[o[i]+hi[i]*k for i in range(3)]
def make(kind,o,k,vox,surf=None,EX=0,EZ=0,lens=None,front=None,face=30):
    out=[]
    def add(n,f,lo,hi,m,v=1,raw=False):
        if raw: ob=mesh(n,f,lo,hi,vox*v,m)
        else:
            a,b=bbox(o,k,lo,hi);ob=mesh(n,lambda p:f(at(p,o,k))*k,a,b,vox*v,m)
        ob['g']='acc_'+kind;out.append(ob)
    if kind=='bone':
        red=S.mat('bone','#d8352e',.55,0,.15);wh=S.mat('bonev','#ffffff',.5)
        def dome(p):
            d=ell(p,(0,.02,0),(.215,.235,.205));a=np.arctan2(p[0],p[1]);kk=np.mod(a+np.pi/6,np.pi/3)-np.pi/6
            r=np.hypot(p[0],p[1]-.02);d=np.maximum(d,-(np.maximum(np.abs(kk)*r-.003,-(d+.006))))
            return smax(d,-p[2]-.01,.02)
        brim=lambda p:smax(ell([p[0],p[1],p[2]+1.1*p[0]*p[0]],(0,-.235,.012),(.185,.21,.022)),p[1]+.09,.02)
        add('cap1',lambda p:smin(dome(p),brim(p),.012),(-.23,-.47,-.08),(.23,.27,.22),red,.5)
        add('cap2',lambda p:ell(p,(0,.02,.205),(.026,.026,.014)),(-.03,-.01,.18),(.03,.05,.23),red,.3)
        q=.115/444;vv=np.minimum
        a=poly([((x-628)*q,-(y-625)*q+.095) for x,y in [(285,403),(468,403),(754,792),(612,847)]]);b=poly([((x-628)*q,-(y-625)*q+.095) for x,y in [(793,489),(972,489),(754,792),(664,670)]])
        add('cap3',lambda p:np.maximum(np.maximum(ell(p,(0,.02,0),(.215,.235,.205))-.006,p[1]),np.minimum(a(p[0],p[2]),b(p[0],p[2]))),(-.12,-.24,.02),(.12,-.1,.17),wh,.3)
    if kind=='coroa':
        g=S.mat('ouro','#ffcb4a',.24,.65,1);j=S.mat('joia','#2f6fe0',.08,0,1,.25)
        def top(p): a=np.arctan2(p[0],p[1])/(2*np.pi)*5;return .085+.115*np.abs(2*np.abs(np.mod(a,1)-.5))**1.2
        def ring(p):
            r=np.hypot(p[0],p[1]);R=.175+.22*np.maximum(p[2],0)
            return smax(smax(np.abs(r-R)-.013,-p[2],.012),p[2]-top(p),.012)*.8
        band=lambda p:np.hypot(np.hypot(p[0],p[1])-.180,(p[2]-.022)*.8)-.021
        add('cor1',lambda p:smin(ring(p),band(p),.01),(-.25,-.25,-.02),(.25,.25,.23),g,.5)
        def tips(p,n,z,R,rr,ph=0):
            d=9
            for i in range(n):
                t=2*np.pi*(i+ph)/n;d=np.minimum(d,np.sqrt((p[0]-R*np.sin(t))**2+(p[1]-R*np.cos(t))**2+(p[2]-z)**2)-rr)
            return d
        add('cor2',lambda p:tips(p,5,.212,.219,.024),(-.26,-.26,.17),(.26,.26,.25),g,.4)
        add('cor3',lambda p:tips(p,5,.060,.197,.022),(-.24,-.24,.03),(.24,.24,.09),j,.35)
    if kind=='antena':
        g=S.mat('estrela','#ffc13a',.25,.35,1,.12);t=S.mat('haste','#1a2134',.35,.3,.5)
        add('ant1',lambda p:np.minimum(path(p,[(0,0,0),(.01,.01,.16),(.035,.02,.32)],.011),ell(p,(0,0,0),(.04,.04,.03))),(-.06,-.06,-.03),(.08,.08,.34),t,.35)
        c,s=cos(radians(face)),sin(radians(face))
        P=[((.13 if i%2==0 else .062)*sin(np.pi*i/5),(.13 if i%2==0 else .062)*cos(np.pi*i/5)) for i in range(10)]
        st=poly(P,.014)
        def star(p):
            x,y,z=p[0]-.045,p[1]-.02,p[2]-.43;u,w=x*c+y*s,-x*s+y*c;d=st(u,z)
            return smax(d,np.abs(w)-.030+np.clip(np.hypot(u,z)*.10,0,.02),.022)
        add('ant2',star,(-.13,-.12,.27),(.22,.17,.6),g,.35)
    if kind=='oculos':
        fr=S.mat('armacao','#f5f7fb',.22,0,1);le=S.mat('lente','#0b1226',.16,0,1,spec=.5,coat_rough=.12)
        le.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value=.60
        L=lambda p:lens(np.abs(p[0])-EX,p[2]-EZ);lo,hi=front
        t=.018*k
        add('oc1',lambda p:smax(np.maximum(surf(p)-.030*k,-(surf(p)-.004)),L(p),.006),lo,hi,le,.45,True)
        def frame(p):
            s=surf(p)-.036*k;w=np.abs(L(p)-t*.4)-t
            br=np.maximum(np.abs(p[2]-EZ-.055*k)-t*1.1,np.abs(p[0])-EX*.6)
            return smax(np.maximum(s,-(surf(p)-.0)),np.minimum(w,np.maximum(br,-L(p))),.012*k)
        add('oc2',frame,lo,hi,fr,.4,True)
    return out
