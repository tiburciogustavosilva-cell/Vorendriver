import bpy, math, numpy as np
from mathutils import Vector
def lin(h):
    c=[int(h[i:i+2],16)/255 for i in (1,3,5)];return tuple(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c)+(1,)
def mat(name,color,rough=.4,metal=0,coat=0,emit=0,spec=.5,coat_rough=.03):
    m=bpy.data.materials.new(name);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF'].inputs
    b['Base Color'].default_value=lin(color);b['Roughness'].default_value=rough;b['Metallic'].default_value=metal
    b['Coat Weight'].default_value=coat;b['Coat Roughness'].default_value=coat_rough;b['Coat IOR'].default_value=1.7;b['Specular IOR Level'].default_value=spec
    if emit:b['Emission Color'].default_value=lin(color);b['Emission Strength'].default_value=emit
    return m
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene
    s.render.engine='CYCLES';p=bpy.context.preferences.addons['cycles'].preferences;p.compute_device_type='METAL';p.get_devices()
    for d in p.devices:d.use=d.type=='METAL'
    s.cycles.device='GPU';s.render.film_transparent=True;s.cycles.use_denoising=True
    s.view_settings.view_transform='Khronos PBR Neutral';s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA'
    return s
def area(loc,to,size,power,color='#ffffff',shape=None):
    l=bpy.data.lights.new('a','AREA');l.energy=power;l.color=lin(color)[:3];l.shape='RECTANGLE';l.size,l.size_y=size
    o=bpy.data.objects.new('a',l);o.location=loc;o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler();bpy.context.collection.objects.link(o);return o
def studio():
    w=bpy.data.worlds.new('w');bpy.context.scene.world=w;w.use_nodes=True;n=w.node_tree.nodes;l=w.node_tree.links
    g=n.new('ShaderNodeTexGradient');t=n.new('ShaderNodeTexCoord');m=n.new('ShaderNodeSeparateXYZ');r=n.new('ShaderNodeValToRGB')
    l.new(t.outputs['Generated'],m.inputs[0]);mr=n.new('ShaderNodeMapRange');mr.inputs['From Min'].default_value=-1;l.new(m.outputs['Z'],mr.inputs['Value']);l.new(mr.outputs[0],r.inputs[0])
    e=r.color_ramp.elements;e[0].position=.44;e[0].color=lin('#8d9bb8');e[1].position=.56;e[1].color=lin('#eaf1ff')
    x=e.new(.5);x.color=lin('#c3cfe6')
    l.new(r.outputs[0],n['Background'].inputs[0]);n['Background'].inputs[1].default_value=.42
    area((0,-1.2,5.2),(0,0,.4),(2.6,5.5),175)              # luz grande de cima
    area((-5,-3.2,2.6),(0,0,.7),(.9,4.5),150,'#f4f8ff')    # faixa lateral: reflexo comprido na lataria
    area((3.6,-5.2,2.2),(0,-.6,.6),(3.4,1.2),55)           # frente
    area((4.5,4.2,3.4),(0,0,.9),(3,2),230,'#dfeaff')
    area((-.9,-1.0,4.6),(0,-.2,.6),(.22,5),70)             # filete de luz no teto e no capô        # contorno por trás
def floor():
    bpy.ops.mesh.primitive_plane_add(size=30);o=bpy.context.object;o.is_shadow_catcher=True;return o
def camera(az,el,dist,target,lens=70,shift=(0,0)):
    c=bpy.data.cameras.new('c');c.lens=lens;c.shift_x,c.shift_y=shift;o=bpy.data.objects.new('c',c);bpy.context.collection.objects.link(o)
    a,e=math.radians(az),math.radians(el);t=Vector(target)
    o.location=t+Vector((math.sin(a)*math.cos(e),-math.cos(a)*math.cos(e),math.sin(e)))*dist
    o.rotation_euler=(t-o.location).to_track_quat('-Z','Y').to_euler();bpy.context.scene.camera=o;return o
def render(path,w,h,samples):
    s=bpy.context.scene;s.render.resolution_x,s.render.resolution_y=w,h;s.cycles.samples=samples;s.render.filepath=path;bpy.ops.render.render(write_still=True)

import os
def show(vis,hold=()):
    """vis: grupos visíveis; hold: grupos que só recortam (não aparecem)"""
    for o in bpy.data.objects:
        if o.type!='MESH':continue
        g=o.get('g','base');o.hide_render=not(g in vis or g in hold);o.is_holdout=g in hold and g not in vis
def tag(g,o):o['g']=g;return o
def layers(prefix,w,h,smp,colors,paint,states,accs):
    """camadas para o app: sombra, base por cor (sem as rodas), rosto por estado e acessórios"""
    F=lambda n:f'{prefix}-{n}.png'
    show({'chao'},{'base','roda'});render(F('sombra'),w,h,smp)
    for n,c in colors.items():
        paint.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=lin(c);show({'base'});render(F('cor-'+n),w,h,smp)
    for s in states: show({'led_'+s},{'base','roda'});render(F('led-'+s),w,h,24)
    for a in accs: show({'acc_'+a},{'base','roda'});render(F('acc-'+a),w,h,smp)
def wheel(o,c):
    """aro que gira em torno do próprio eixo; c = centro"""
    for v in o.data.vertices: v.co-=Vector(c)
    o.location=c;o['g']='roda';return o
def spin(prefix,w,h,smp,wheels,n=10,spokes=5):
    """giro das rodas, de um raio até o próximo, recortado: 1 quadro parado e n com borrão de movimento (média de 2 ângulos)"""
    import numpy as np
    from PIL import Image
    from bpy_extras.object_utils import world_to_camera_view as proj
    s=bpy.context.scene;r=s.render;r.resolution_x,r.resolution_y=w,h;show({'roda'},{'base'});bpy.context.view_layer.update();out={}
    for name,o in wheels.items():
        for q in wheels.values(): q.is_holdout=q is not o
        P=[proj(s,s.camera,o.matrix_world@v.co) for v in list(o.data.vertices)[::5]]
        x0=int(min(p.x for p in P)*w)-3;x1=int(max(p.x for p in P)*w)+4;y0=int((1-max(p.y for p in P))*h)-3;y1=int((1-min(p.y for p in P))*h)+4
        r.use_border=r.use_crop_to_border=True;r.border_min_x,r.border_max_x=x0/w,x1/w;r.border_min_y,r.border_max_y=1-y1/h,1-y0/h
        F=[];t=f'{prefix}-tmp.png'
        for i in range(n*2):
            o.rotation_euler=(math.radians(360/spokes)*i/(n*2),0,0);render(t,w,h,smp)
            a=np.asarray(Image.open(t).convert('RGBA')).astype(float)/255;a[...,:3]*=a[...,3:];F.append(a)
        o.rotation_euler=(0,0,0);S=[F[0]]+[(F[i]+F[i+1])/2 for i in range(0,n*2,2)];a=np.concatenate(S)
        a[...,:3]/=np.maximum(a[...,3:],1e-4);Image.fromarray((a.clip(0,1)*255+.5).astype('uint8')).save(f'{prefix}-roda-{name}.png')
        k=310/w;hh,ww=F[0].shape[:2];out[name]=[round(v*k,2) for v in(x0,y0,ww,hh)]
    os.remove(t);r.use_border=r.use_crop_to_border=False;print('RODAS',out)
