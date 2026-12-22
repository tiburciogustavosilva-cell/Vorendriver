"""Modelagem por funções de distância: formas macias, com recortes e folgas de painel, viram malha no Blender."""
import numpy as np, bpy
from skimage.measure import marching_cubes
F=np.float32
def smin(a,b,k):
    h=np.clip(.5+.5*(b-a)/k,0,1); return b*(1-h)+a*h-k*h*(1-h)
def smax(a,b,k): return -smin(-a,-b,k)
def poly(pts,r=0):
    """polígono 2D arredondado: função (u,v)->distância"""
    P=np.array(pts,F)
    def f(u,v):
        d=np.full(np.broadcast(u,v).shape,1e9,F); s=np.ones_like(d)
        n=len(P)
        for i in range(n):
            a,b=P[i],P[i-1]; ex,ey=b-a; wx,wy=u-a[0],v-a[1]
            t=np.clip((wx*ex+wy*ey)/(ex*ex+ey*ey),0,1); bx,by=wx-ex*t,wy-ey*t
            d=np.minimum(d,bx*bx+by*by)
            c1=v>=a[1];c2=v<b[1];c3=ex*wy>ey*wx
            s=np.where((c1&c2&c3)|(~c1&~c2&~c3),-s,s)
        return s*np.sqrt(d)-r
    return f
def box(p,c,h,r=0):
    q=[np.abs(p[i]-c[i])-(h[i]-r) for i in range(3)]
    return np.sqrt(sum(np.maximum(a,0)**2 for a in q))+np.minimum(np.maximum(np.maximum(q[0],q[1]),q[2]),0)-r
def rbox2(u,v,cu,cv,hu,hv,r):
    a=np.abs(u-cu)-(hu-r);b=np.abs(v-cv)-(hv-r)
    return np.hypot(np.maximum(a,0),np.maximum(b,0))+np.minimum(np.maximum(a,b),0)-r
def ell(p,c,h):
    k0=np.sqrt(sum(((p[i]-c[i])/h[i])**2 for i in range(3)));k1=np.sqrt(sum(((p[i]-c[i])/h[i]**2)**2 for i in range(3)))+1e-6
    return k0*(k0-1)/k1
def cylx(p,y,z,r,x0,h,rd=0):
    a=np.hypot(p[1]-y,p[2]-z)-(r-rd);b=np.abs(p[0]-x0)-(h-rd)
    return np.hypot(np.maximum(a,0),np.maximum(b,0))+np.minimum(np.maximum(a,b),0)-rd
def torx(p,x,y,z,R,r,flat=1):
    return np.hypot(np.hypot(p[1]-y,p[2]-z)-R,(p[0]-x)/flat)-r
def cap(p,a,b,r1,r2=None):
    r2=r1 if r2 is None else r2
    a=np.array(a,F);b=np.array(b,F);ba=b-a
    t=np.clip(sum((p[i]-a[i])*ba[i] for i in range(3))/float(ba@ba),0,1)
    return np.sqrt(sum((p[i]-a[i]-ba[i]*t)**2 for i in range(3)))-(r1+(r2-r1)*t)
def path(p,pts,r,k=.02):
    d=cap(p,pts[0],pts[1],r)
    for a,b in zip(pts[1:],pts[2:]): d=smin(d,cap(p,a,b,r),k)
    return d
def mesh(name,fn,lo,hi,vox,mat,mirror=False):
    """fn(p)->distância. Extrai a superfície, projeta os vértices nela e usa o gradiente como normal."""
    ax=[np.arange(lo[i]-2*vox,hi[i]+3*vox,vox,dtype=F) for i in range(3)]
    p=np.meshgrid(*ax,indexing='ij',sparse=True)
    d=np.broadcast_to(fn(p),tuple(len(a) for a in ax)).astype(F)
    if d.min()>0 or d.max()<0: raise SystemExit(f'{name}: vazio')
    v,f,_,_=marching_cubes(d,0,spacing=(vox,)*3)
    v=v.astype(np.float64)+np.array([a[0] for a in ax])
    ev=lambda q:np.asarray(fn([q[:,0].astype(F),q[:,1].astype(F),q[:,2].astype(F)]),np.float64)
    def grad(q,e):
        g=np.stack([(ev(q+np.eye(3)[i]*e)-ev(q-np.eye(3)[i]*e))/(2*e) for i in range(3)],1)
        return g
    for _ in range(2):
        g=grad(v,vox*.2);n2=(g*g).sum(1)+1e-9
        v-=np.clip(ev(v)/n2,-vox*.5,vox*.5)[:,None]*g
    n=grad(v,vox*.55);n/=np.linalg.norm(n,axis=1)[:,None]+1e-9
    f=f[:,::-1] if np.einsum('ij,ij->i',np.cross(v[f[:200,1]]-v[f[:200,0]],v[f[:200,2]]-v[f[:200,0]]),n[f[:200,0]]).mean()<0 else f
    me=bpy.data.meshes.new(name);me.from_pydata(v.tolist(),[],f.tolist());me.update()
    me.polygons.foreach_set('use_smooth',np.ones(len(f),bool));me.normals_split_custom_set_from_vertices(n.tolist())
    me.materials.append(mat);o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o)
    return o
def curve(pts,r=0,it=2,keep=()):
    """polígono com cantos suavizados (Chaikin); keep = índices que continuam retos"""
    P=[(np.array(p,float),i in keep) for i,p in enumerate(pts)]
    for _ in range(it):
        Q=[];n=len(P)
        for i,(p,k) in enumerate(P):
            if k: Q.append((p,True));continue
            a,b=P[i-1][0],P[(i+1)%n][0];Q+=[(p*.75+a*.25,False),(p*.75+b*.25,False)]
        P=Q
    return poly([p for p,_ in P],r)
