# fotografa os objetos da cena da parede em vários ângulos: a câmera orbita a placa, como no giro da loja
# h = objetos recortados; s = parede só com as sombras deles; b = parede vazia
import sys,os,math,time,json
ang=[float(a) for a in sys.argv[1].split(',')]; N,SP=int(sys.argv[2]),int(sys.argv[3])
sys.argv=['cenas.py','kit','gkit/x.png',str(N),str(SP),'']
src=open('cenas.py').read(); k=src.rindex('bpy.ops.render.render'); exec(compile(src[:k],'cenas','exec'))
S.render.use_persistent_data=True; par=[o for o in col.objects if o.name.startswith('parede')]; luz={'LIGHT','CAMERA','EMPTY'}
ob=[o for o in col.objects if o.type not in luz and o not in par and o.name[:1]!='g' and not(o.parent and o.parent==pl)]
gob=[o for o in col.objects if o.name.startswith('fg') or o.name.split('.')[0]=='g']; ob=[o for o in ob if o not in gob]
print('OBJ',len(ob),'JANELA',len(gob),flush=True)
def tira(nome,n,sp,box=None):
    S.render.resolution_x=S.render.resolution_y=n; C.samples=sp; S.render.use_border=bool(box); S.render.use_crop_to_border=False
    if box: S.render.border_min_x,S.render.border_max_x,S.render.border_min_y,S.render.border_max_y=box
    S.render.filepath=os.path.abspath(nome); bpy.ops.render.render(write_still=True)
import numpy as np
for v in ang:
    t0=time.time(); a=math.radians(v); C0=Vector((0,1.575,5)); dist=19.925; b=math.asin(.2/dist); olha(C0+Vector((-math.sin(a)*dist,-math.cos(a)*dist,math.sin(b)*dist)),C0); n='gkit/%s%+03d'
    # recorte: objetos com a parede vazada
    S.render.film_transparent=True; S.render.image_settings.color_mode='RGBA'
    for o in par: o.is_holdout=True
    for o in ob: o.hide_render=False; o.visible_camera=True
    C.use_denoising=False; tira('gkit/t.png',160,4)
    im=bpy.data.images.load(os.path.abspath('gkit/t.png')); m=np.array(im.pixels[:]).reshape(160,160,4)[...,3]>.02; bpy.data.images.remove(im); ys,xs=np.where(m); f=lambda x:min(1,max(0,x))
    bx=(f(xs.min()/160-.02),f(xs.max()/160+.03),f(ys.min()/160-.02),f(ys.max()/160+.03))
    C.use_denoising=True; tira(n%('h',v)+'.png',N,SP,bx)
    # sombras: objetos fora da foto, mas ainda no caminho do sol
    S.render.film_transparent=False; S.render.image_settings.color_mode='RGB'
    for o in par: o.is_holdout=False
    for o in ob: o.visible_camera=False
    sb=(f(bx[0]-.02),f(bx[1]+.12),f(bx[2]-.12),f(bx[3]+.02)); tira(n%('s',v)+'.png',N*6//10,max(16,SP*2//3),sb)
    for o in ob: o.hide_render=True
    tira(n%('b',v)+'.png',N*6//10,16,sb)
    json.dump(dict(h=bx,s=sb),open(n%('c',v)+'.json','w')); print('FEITO',v,round(time.time()-t0),flush=True)
