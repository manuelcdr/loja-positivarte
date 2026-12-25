# mapa de profundidade: a que distância da parede está cada ponto (0 a 2,4 dm), para cada ângulo
import sys,os,math
ang=[float(a) for a in sys.argv[1].split(',')]; sys.argv=['cenas.py','kit','gkit/x.png','1500','1','']
src=open('cenas.py').read(); exec(compile(src[:src.rindex('bpy.ops.render.render')],'cenas','exec'))
m=bpy.data.materials.new('p'); m.use_nodes=True; t=m.node_tree; t.nodes.clear(); g=t.nodes.new('ShaderNodeNewGeometry'); sp=t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(g.outputs['Position'],sp.inputs[0])
k=t.nodes.new('ShaderNodeMath'); k.operation='SUBTRACT'; k.inputs[0].default_value=1.65; t.links.new(sp.outputs[1],k.inputs[1]); d=t.nodes.new('ShaderNodeMath'); d.operation='DIVIDE'; d.inputs[1].default_value=2.4; t.links.new(k.outputs[0],d.inputs[0])
e=t.nodes.new('ShaderNodeEmission'); t.links.new(d.outputs[0],e.inputs[0]); u=t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(e.outputs[0],u.inputs[0])
for o in col.objects:
    if o.type=='LIGHT': o.hide_render=True
    elif hasattr(o.data,'materials'):
        if len(o.data.materials)==0: o.data.materials.append(m)
        for i in range(len(o.data.materials)): o.data.materials[i]=m
bg.inputs[1].default_value=0; C.use_denoising=False; C.use_adaptive_sampling=False; C.samples=1; C.max_bounces=0; C.pixel_filter_type='BOX'; C.filter_width=.01; cd.dof.use_dof=False; S.view_settings.view_transform='Raw'; S.render.use_persistent_data=True; S.render.image_settings.color_mode='BW'
for v in ang:
    a=math.radians(v); C0=Vector((0,1.575,5)); dist=19.925; b=math.asin(.2/dist); olha(C0+Vector((-math.sin(a)*dist,-math.cos(a)*dist,math.sin(b)*dist)),C0); S.render.filepath=os.path.abspath('gkit/p%+03d.png'%v); bpy.ops.render.render(write_still=True); print('FEITO',v,flush=True)
