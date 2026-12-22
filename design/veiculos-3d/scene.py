"""Cenário 3D (rua, calçada, árvores e cidade ao fundo) na mesma câmera dos veículos. Céu transparente: a cor vem do app.
uso: python scene.py <px por unidade> <amostras> <prefixo> [climas]"""
import bpy,sys,math,random,studio as S
U=float(sys.argv[1]);SMP=int(sys.argv[2]);OUT=sys.argv[3];MOODS=(sys.argv[4] if len(sys.argv)>4 else 'dia,tarde,folga').split(',')
# cena do app: 990x216 unidades, de x=-300 a 690; o quadro do veículo tem 310 de largura e centro em (CX,CY)
CX,CY,FW=197,119,310;X0,W,H=-300,990,216
M={ # névoa(horizonte), chão, rua, calçada, prédios, copa, sol(cor, força, direção), céu(cor, força)
 'dia':dict(fog='#e4eefd',ground='#bfdccf',road='#8f9dba',walk='#dfe7f4',b=('#a9c3ee','#c3d6f5','#93b2e6'),leaf=('#74bfa6','#8ccfb4'),sun=('#fff6e6',3.3,(50,0,-35)),sky=('#cfe0fb',.75)),
 'tarde':dict(fog='#ffdfca',ground='#d6cdd8',road='#a3a4bd',walk='#f0e6ea',b=('#a9a8d6','#c4b9dc','#918fc6'),leaf=('#9fb3a8','#b5bfb0'),sun=('#ffd0a8',3.3,(56,0,-55)),sky=('#dcdcf6',1.0)),
 'folga':dict(fog='#e6f5ee',ground='#b2dabd',road='#94a3b0',walk='#e2ede8',b=('#a6cfcb','#c2e0d8','#8fc0bb'),leaf=('#66b991','#84caa2'),sun=('#fff8e2',3.2,(48,0,-35)),sky=('#d6eee6',.75)),
}
def fogmat(n,c,fog,rough=.8,a=14,b=100,top=.88):
    m=bpy.data.materials.new(n);m.use_nodes=True;N=m.node_tree.nodes;L=m.node_tree.links;p=N['Principled BSDF']
    p.inputs['Base Color'].default_value=S.lin(c);p.inputs['Roughness'].default_value=rough;p.inputs['Specular IOR Level'].default_value=.2
    e=N.new('ShaderNodeEmission');e.inputs[0].default_value=S.lin(fog);cam=N.new('ShaderNodeCameraData');r=N.new('ShaderNodeMapRange')
    r.interpolation_type='SMOOTHSTEP';r.inputs['From Min'].default_value=a;r.inputs['From Max'].default_value=b;r.inputs['To Max'].default_value=top
    L.new(cam.outputs['View Distance'],r.inputs[0]);x=N.new('ShaderNodeMixShader');L.new(r.outputs[0],x.inputs[0]);L.new(p.outputs[0],x.inputs[1]);L.new(e.outputs[0],x.inputs[2]);L.new(x.outputs[0],N['Material Output'].inputs[0]);return m
def box(c,s,m,bev=.12,rot=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=c,rotation=(0,0,rot));o=bpy.context.object;o.scale=s;bpy.ops.object.transform_apply(location=False,rotation=False)
    if bev: b=o.modifiers.new('b','BEVEL');b.width=bev;b.segments=5;b.limit_method='NONE'
    o.data.materials.append(m);return o
def ball(c,s,m):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4,location=c);o=bpy.context.object;o.scale=s;bpy.ops.object.shade_smooth();o.data.materials.append(m);return o
def tree(x,y,h,leaf,trunk):
    bpy.ops.mesh.primitive_cylinder_add(radius=.07*h/2.4,depth=h*.6,location=(x,y,h*.3));bpy.context.object.data.materials.append(trunk)
    r=h*.27;ball((x,y,h-r*1.05),(r,r,r*1.12),leaf);ball((x+r*.55,y-r*.4,h-r*1.75),(r*.66,)*3,leaf);ball((x-r*.6,y+r*.1,h-r*1.65),(r*.62,)*3,leaf)
def polar(D,ux):
    """ponto no chão à distância D que aparece na coluna ux da cena"""
    t=math.radians(30)-math.atan((ux-CX)/(FW*76/36));a=math.radians(30);x0,y0=.04+9.2*math.sin(a),-9.2*math.cos(a);return x0-D*math.sin(t),y0+D*math.cos(t)
for mood in MOODS:
    c=M[mood];s=S.reset();w=bpy.data.worlds.new('w');s.world=w;w.use_nodes=True;bg=w.node_tree.nodes['Background'].inputs;bg[0].default_value=S.lin(c['sky'][0]);bg[1].default_value=c['sky'][1]
    l=bpy.data.lights.new('sol','SUN');l.energy=c['sun'][1];l.color=S.lin(c['sun'][0])[:3];l.angle=.16;o=bpy.data.objects.new('sol',l);o.rotation_euler=[math.radians(v) for v in c['sun'][2]];bpy.context.collection.objects.link(o)
    f=c['fog'];gm=fogmat('chao',c['ground'],f,b=95,top=1);rm=fogmat('rua',c['road'],f,.75,b=110,top=.95);wm=fogmat('calcada',c['walk'],f);ln=fogmat('faixa','#ffffff',f);tr=fogmat('tronco','#7d7f97',f)
    bs=[fogmat('b%d'%i,k,f) for i,k in enumerate(c['b'])];win=fogmat('jan','#eef5ff' if mood!='tarde' else '#ffe9b8',f,.3);lv=[fogmat('f%d'%i,k,f) for i,k in enumerate(c['leaf'])]
    bpy.ops.mesh.primitive_plane_add(size=900,location=(0,300,-.03));bpy.context.object.data.materials.append(gm)
    box((1.7,150,-.02),(7.4,400,.04),rm,0);box((-1.72,150,.003),(.10,400,.006),ln,0);box((5.12,150,.003),(.10,400,.006),ln,0)
    box((-3.05,150,.02),(2.1,400,.24),wm,.05);box((6.45,150,.02),(2.1,400,.24),wm,.05)
    R=random.Random(11)
    # árvores da calçada de trás
    for ux,D,h in ((-268,17,2.5),(-150,21,3.0),(-46,19,2.6),(26,24,3.0),(318,23,2.7),(372,31,3.2),(424,40,3.4),(466,54,3.6)):
        x,y=polar(D,ux);x=min(x,-4.9);tree(x,y,h,lv[R.randrange(2)],tr)
    for y in (9,17,27,40): tree(8.9,y,2.7,lv[R.randrange(2)],tr)
    # cidade ao fundo
    ux=-330
    while ux<700:
        D=R.uniform(58,92);wd=R.uniform(3.6,6.4);h=1.9+D*R.uniform(16,40 if not 250<ux<340 else 24)/654;x,y=polar(D,ux);m=bs[R.randrange(3)];rot=0
        box((x,y,h/2),(wd,wd*.8,h),m,.35)
        n=int(h/1.15)
        for k in range(1,n):
            for j in (-1,0,1): box((x+j*wd*.27,y-wd*.4,k*1.15+.25),(wd*.13,.08,.5),win,.03)
            for j in (-1,1): box((x+wd*.5,y+j*wd*.18,k*1.15+.25),(.08,wd*.12,.5),win,.03)
        ux+=R.uniform(24,44)
    cam=S.camera(30,6.5,9.2,(.04,0,.84),lens=76).data;k=W/FW;cam.sensor_width=36*k
    cam.shift_x=(X0+W/2-CX)/W;cam.shift_y=(CY-H/2)/W
    cam.dof.use_dof=True;cam.dof.focus_distance=9.2;cam.dof.aperture_fstop=1.3
    S.render(f'{OUT}-{mood}.png',int(W*U),int(H*U),SMP)
