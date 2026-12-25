# parede vazia, com a luz da janela, no mesmo enquadramento da foto de longe
import sys,os
kt=sys.argv[1]=='kit'
if not kt: os.environ['E']='10.5'
SA='n/kit-v.png' if kt else 'n/parede-l-v.png'; sys.argv=['cenas.py','kit' if kt else 'parede-p',SA,'1000' if kt else '1200','36','' if kt else 'vazio']
src=open('cenas.py').read(); exec(compile(src[:src.rindex('bpy.ops.render.render')],'cenas','exec'))
par=[o for o in col.objects if o.name.startswith('parede')]; gob=[o for o in col.objects if o.name.startswith('fg') or o.name.split('.')[0]=='g']
for o in col.objects:
    if o.type not in {'LIGHT','CAMERA','EMPTY'} and o not in par and o not in gob: o.hide_render=True
S.render.filepath=os.path.abspath(SA); bpy.ops.render.render(write_still=True)
