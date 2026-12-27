# a placa vista por trás, com o apoio de mesa encaixado e o de parede saindo do recorte: python3 apoios.py SAIDA LADO AMOSTRAS [fita]
# com "fita", é a versão só colar: uma chapa e duas tiras de fita. Usa mdf-real, verso-real, cola-real e sup-real.png,
# que são public/verso-cola-h, verso, verso-cola e o miolo de sup-p
import sys
OUT0,N0,SMP0=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); FITA='fita' in sys.argv; sys.argv=['x','parede-p',OUT0,'100','1']
src=open('cenas.py').read(); exec(src[:src.index("D=Vector((.62,.72")])
from math import sin,cos,pi,radians
def foto(arq,ru=.55):
    x=M('foto'); im=x.n('ShaderNodeTexImage',Vector=x.tc.outputs['UV']); im.image=bpy.data.images.load(os.path.abspath(arq)); return x.set(Base_Color=im.outputs[0],Roughness=ru)
def peca(n,P,t,face,vira=False): # contorno no plano XZ, com a face para -Y
    xs=[p[0] for p in P]; zs=[p[1] for p in P]; k=len(P); me=bpy.data.meshes.new(n)
    me.from_pydata([(x,0,z) for x,z in P]+[(x,t,z) for x,z in P],[],[tuple(range(k)),tuple(range(2*k-1,k-1,-1))]+[(i,i+k,(i+1)%k+k,(i+1)%k) for i in range(k)]); me.update(); o=obj(n,me,face,False); me.materials.append(mdf); l=me.uv_layers.new()
    for f in me.polygons:
        f.material_index=0 if f.index<2 else 1
        for j in f.loop_indices: q=me.vertices[me.loops[j].vertex_index].co; l.data[j].uv=((q.x-min(xs))/(max(xs)-min(xs)),(q.z-min(zs))/(max(zs)-min(zs)))
    b=o.modifiers.new('b','BEVEL'); b.width=.006; b.segments=3; b.limit_method='ANGLE'; return o
def redondo(w,h,r,n=12): return [(sx*(w/2-r)+r*cos(a0+pi/2*i/n),h/2+sz*(h/2-r)+r*sin(a0+pi/2*i/n)) for sx,sz,a0 in((1,1,0),(-1,1,pi/2),(-1,-1,pi),(1,-1,3*pi/2)) for i in range(n+1)]
tomba=radians(7); real=foto('mdf-real.png')
if FITA:
    pl=peca('placa',redondo(1.48,2.10,.10),.03,foto('cola-real.png')); pl.rotation_euler=(tomba,0,0); x=M('fita'); n=x.noi(x.map((1,1,1)),30,3); vm=x.set(Base_Color=x.ramp(n.outputs[0],[(.3,rgb('b51f28')),(.7,rgb('d4343d'))]),Roughness=.35)
    for z in(.42,1.68): f=box('fita',(0,-.012,z),(1.06,.022,.13),vm,.006); f.parent=pl
else:
    pl=peca('placa',redondo(1.48,2.10,.10),.09,foto('verso-real.png')); pl.rotation_euler=(tomba,0,0)
    # mesa: em pé, atravessado no rasgo, apoiado no tampo
    me_=peca('mesa',[(0,0),(.42,0),(.42,.02),(.03,.31),(0,.31)],.06,real); me_.rotation_euler=(0,0,-pi/2); me_.location=(-.03,.02,.002)
    # parede: solto na frente do recorte, para ver de onde ele sai
    w,h=.34,.53; arco=[(w/2*cos(pi*i/16)*1.0,h-.042+.042*sin(pi*i/16)) for i in range(17)]; pa=peca('parede',[(-w/2,.03),(-w/2+.03,0),(w/2-.03,0),(w/2,.03)][::1]+arco,.06,foto('sup-real.png')); d=.62; z=1.36; pa.rotation_euler=(tomba,0,0); pa.location=(0,-sin(tomba)*z*-1-d,z-.02)
bpy.ops.mesh.primitive_plane_add(size=30); ch=bpy.context.object; ch.is_shadow_catcher=True
D=Vector((.55,.62,-.75)).normalized(); su=bpy.data.lights.new('sol','SUN'); su.energy=4; su.angle=radians(6); su.color=(1,.94,.86); so=bpy.data.objects.new('s',su); col.objects.link(so); so.rotation_euler=D.to_track_quat('-Z','Y').to_euler()
w_=bpy.data.worlds.new('w'); S.world=w_; w_.use_nodes=True; bg=next(n for n in w_.node_tree.nodes if n.type=='BACKGROUND'); bg.inputs[0].default_value=(1,.97,.93,1); bg.inputs[1].default_value=.75
cd=bpy.data.cameras.new('c'); cam=bpy.data.objects.new('c',cd); col.objects.link(cam); S.camera=cam
al=Vector((.06,-.22,.98)); az,el,dist=radians(-38),radians(17),11; cam.location=al+Vector((sin(az)*cos(el),-cos(az)*cos(el),sin(el)))*dist; cam.rotation_euler=(al-cam.location).to_track_quat('-Z','Y').to_euler(); cd.sensor_width=36; cd.lens=36*dist/2.72
S.render.engine='CYCLES'; C=S.cycles; C.samples=SMP0; C.use_denoising=True; C.device='CPU'; S.render.film_transparent=True
S.render.resolution_x=S.render.resolution_y=N0; S.view_settings.view_transform='Khronos PBR Neutral'; S.render.image_settings.file_format='PNG'; S.render.image_settings.color_mode='RGBA'; S.render.filepath=os.path.abspath(OUT0)
bpy.ops.render.render(write_still=True)
