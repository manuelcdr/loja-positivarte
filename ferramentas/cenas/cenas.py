import os
import bpy,bmesh,math,random,sys
from mathutils import Vector,Matrix,noise
MODO,OUT,N,SMP=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]); ART=os.path.abspath('branco.png'); EX=sys.argv[5] if len(sys.argv)>5 else ''; MAPA=EX=='mapa'
random.seed(7); import os; GR=float(os.environ.get('GR','150'))
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene; col=S.collection
def obj(n,me,mat=None,smooth=True):
    o=bpy.data.objects.new(n,me); col.objects.link(o)
    if mat: me.materials.append(mat)
    if smooth:
        for p in me.polygons: p.use_smooth=True
    return o
class M:  # atalho para montar materiais
    def __init__(s,n):
        s.m=bpy.data.materials.new(n); s.m.use_nodes=True; s.t=s.m.node_tree; s.b=next(x for x in s.t.nodes if x.type=='BSDF_PRINCIPLED')
        s.tc=s.t.nodes.new('ShaderNodeTexCoord')
    def n(s,k,**i):
        x=s.t.nodes.new(k)
        for a,v in i.items():
            if a.startswith('_'): setattr(x,a[1:],v)
            else: s.put(x,a.replace('_',' '),v)
        return x
    def put(s,x,a,v):
        inp=x.inputs[a] if a in x.inputs else x.inputs[int(a[1:])]
        if hasattr(v,'is_output'): s.t.links.new(v,inp)
        else: inp.default_value=v
    def map(s,sc,src='Object',rot=(0,0,0)):
        return s.n('ShaderNodeMapping',Vector=s.tc.outputs[src],Scale=sc,Rotation=rot).outputs[0]
    def ramp(s,f,st):
        r=s.n('ShaderNodeValToRGB',Fac=f); e=r.color_ramp.elements
        while len(e)<len(st): e.new(.5)
        for q,(p,c) in zip(e,st): q.position=p; q.color=(*c,1)
        return r.outputs[0]
    def noi(s,v,sc,det=6,ro=.6): return s.n('ShaderNodeTexNoise',Vector=v,Scale=sc,Detail=det,Roughness=ro)
    def bump(s,h,st,d=.02): return s.n('ShaderNodeBump',Height=h,Strength=st,Distance=d).outputs[0]
    def set(s,**k):
        for a,v in k.items(): s.put(s.b,a.replace('_',' '),v)
        return s.m
def rgb(h): 
    f=lambda c:(c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4)
    return tuple(f(int(h[i:i+2],16)/255) for i in (0,2,4))
# ---- materiais
def soma(x,*it):  # soma ponderada de alturas para o relevo
    acc=None
    for v,p in it:
        q=x.n('ShaderNodeMath',_operation='MULTIPLY'); q.inputs[1].default_value=p; x.t.links.new(v,q.inputs[0]); v=q.outputs[0]
        if acc is None: acc=v
        else:
            z=x.n('ShaderNodeMath',_operation='ADD'); x.t.links.new(acc,z.inputs[0]); x.t.links.new(v,z.inputs[1]); acc=z.outputs[0]
    return acc
def mistura(x,f,a,b,modo='MIX'):
    m=x.n('ShaderNodeMix',_data_type='RGBA',_blend_type=modo)
    for k,v in ((0,f),(6,a),(7,b)):
        if hasattr(v,'is_output'): x.t.links.new(v,m.inputs[k])
        else: m.inputs[k].default_value=v if k==0 else (*v,1)
    return m.outputs[2]
def rnd(x,sc):  # desloca a textura de objeto para objeto
    oi=x.n('ShaderNodeObjectInfo'); k=x.n('ShaderNodeMath',_operation='MULTIPLY'); k.inputs[1].default_value=37; x.t.links.new(oi.outputs['Random'],k.inputs[0]); cx=x.n('ShaderNodeCombineXYZ'); x.t.links.new(k.outputs[0],cx.inputs[0]); x.t.links.new(k.outputs[0],cx.inputs[1])
    a=x.n('ShaderNodeVectorMath',_operation='ADD'); x.t.links.new(x.tc.outputs['Object'],a.inputs[0]); x.t.links.new(cx.outputs[0],a.inputs[1]); mp=x.n('ShaderNodeMapping',Vector=a.outputs[0],Scale=sc); return mp.outputs[0],oi
# parede: relevo de rolo de pintura, ondulação larga e leves manchas
x=M('parede'); v=x.map((1,1,1)); a=x.noi(v,.55,5); b=x.noi(v,17,3,.5); c=x.noi(v,42,2,.5); d=x.noi(v,1.6,2); e=x.noi(v,5,6,.7)
h=soma(x,(b.outputs[0],1),(c.outputs[0],.5),(d.outputs[0],.7))
cor=mistura(x,.5,x.ramp(a.outputs[0],[(.3,rgb('d8cab2')),(.7,rgb('e8ddc9'))]),x.ramp(e.outputs[0],[(.35,rgb('dacdb7')),(.65,rgb('e6dbc7'))]))
parede=x.set(Base_Color=cor,Roughness=.86,Normal=x.bump(h,.40,.022))
# madeira em tábuas: veio largo, poros finos alongados, brilho irregular
x=M('madeira'); v,oi=rnd(x,(.34,2.6,2.6)); wp=x.noi(rnd(x,(.5,1.5,1))[0],1.3,3); w=x.n('ShaderNodeVectorMath',_operation='ADD'); x.t.links.new(v,w.inputs[0]); x.t.links.new(wp.outputs[1],w.inputs[1])
g=x.noi(w.outputs[0],1.5,9,.62); fib=x.noi(rnd(x,(1.6,46,46))[0],1,5,.7); por=x.n('ShaderNodeTexNoise',Vector=rnd(x,(5,95,95))[0],Scale=1,Detail=2)
base=x.ramp(g.outputs[0],[(.28,rgb('835734')),(.42,rgb('a17447')),(.56,rgb('b58758')),(.74,rgb('c79c6e'))])
c1=mistura(x,.55,base,x.ramp(fib.outputs[0],[(.32,(.52,.46,.40)),(.58,(1,1,1))]),'MULTIPLY')
c2=mistura(x,.75,c1,x.ramp(por.outputs[0],[(.30,(.34,.25,.19)),(.375,(1,1,1))]),'MULTIPLY')
tom=x.n('ShaderNodeHueSaturation',Color=c2); mr=x.n('ShaderNodeMapRange'); x.t.links.new(oi.outputs['Random'],mr.inputs[0]); mr.inputs[3].default_value=.84; mr.inputs[4].default_value=1.12; x.t.links.new(mr.outputs[0],tom.inputs['Value'])
gr=x.noi(x.map((1,1,1)),2.2,6,.7)
hh=soma(x,(fib.outputs[0],.6),(x.ramp(por.outputs[0],[(.30,(0,0,0)),(.375,(1,1,1))]),.8))
madeira=x.set(Base_Color=tom.outputs[0],Roughness=x.ramp(gr.outputs[0],[(.3,(.34,)*3),(.7,(.56,)*3)]),Normal=x.bump(hh,.42,.012))
# lateral da placa: MDF queimado pelo laser, com riscos atravessando a espessura
x=M('mdf'); r1=x.noi(x.map((26,1.5,26)),2.2,4,.7); r2=x.noi(x.map((3,60,3)),1.4,4,.7); n=x.noi(x.map((1,1,1)),40,4)
cm=mistura(x,.5,x.ramp(r1.outputs[0],[(.3,rgb('20110a')),(.52,rgb('412818')),(.75,rgb('6a452b'))]),x.ramp(r2.outputs[0],[(.3,rgb('2a180e')),(.7,rgb('573722'))]))
mdf=x.set(Base_Color=cm,Roughness=.78,Normal=x.bump(soma(x,(r1.outputs[0],1),(n.outputs[0],.4)),.6,.012))
# frente: impressão em papel perolado. Flocos minúsculos, cada um com um brilho e uma inclinação
x=M('arte'); im=x.n('ShaderNodeTexImage',Vector=x.tc.outputs['UV']); im.image=bpy.data.images.load(ART); v=x.map((1,1,1))
fl=x.n('ShaderNodeTexVoronoi',Vector=v,Scale=GR); s3=x.n('ShaderNodeSeparateXYZ',Vector=fl.outputs['Color']); gn=x.noi(v,GR*.62,2,.6); on=x.noi(v,3.2,3)
esc_=mistura(x,1,im.outputs[0],x.ramp(gn.outputs[0],[(.30,(.89,.89,.89)),(.70,(1.0,1.0,1.0))]),'MULTIPLY')
bri=mistura(x,1,esc_,x.ramp(s3.outputs[0],[(.60,(0,0,0)),(.86,(.016,.017,.019)),(1,(.060,.060,.064))]),'ADD')
nv=x.n('ShaderNodeBump',Height=soma(x,(gn.outputs[0],1),(s3.outputs[1],.7),(on.outputs[0],.5)),Strength=.20,Distance=.005)
arte=x.set(Base_Color=bri,Roughness=x.ramp(s3.outputs[2],[(0,(.30,)*3),(1,(.62,)*3)]),Normal=nv.outputs[0],Specular_IOR_Level=.62,Sheen_Weight=.12,Sheen_Roughness=.4)
# barro: grão, linhas do torno, manchas claras de sais e umidade
x=M('barro'); v=x.map((1,1,1)); n=x.noi(v,3,6); gg=x.noi(v,55,4,.7); tor=x.noi(x.map((.6,.6,20)),2,4); sal=x.noi(v,3.4,8,.72); pt=x.noi(v,30,2)
cb=x.ramp(n.outputs[0],[(.3,rgb('9c5433')),(.55,rgb('b56a45')),(.78,rgb('c4835f'))])
cb=mistura(x,x.ramp(sal.outputs[0],[(.55,(0,0,0)),(.72,(.62,)*3)]),cb,rgb('d9bda4')); cb=mistura(x,.6,cb,x.ramp(pt.outputs[0],[(.29,(.45,.38,.34)),(.35,(1,1,1))]),'MULTIPLY')
barro=x.set(Base_Color=cb,Roughness=.93,Normal=x.bump(soma(x,(gg.outputs[0],.8),(tor.outputs[0],1),(pt.outputs[0],.5)),.6,.016))
x=M('terra'); n=x.noi(x.map((1,1,1)),16,8,.8); terra=x.set(Base_Color=x.ramp(n.outputs[0],[(.35,rgb('1d120b')),(.7,rgb('4a3322'))]),Roughness=1,Normal=x.bump(n.outputs[0],1,.06))
# folha: nervura central, nervuras finas, manchas e brilho desigual
x=M('folha'); uv=x.tc.outputs['UV']; oi=x.n('ShaderNodeObjectInfo'); mw=x.n('ShaderNodeMath',_operation='MULTIPLY'); mw.inputs[1].default_value=40; x.t.links.new(oi.outputs['Random'],mw.inputs[0])
def n4(sc,de,ro=.6):
    q=x.n('ShaderNodeTexNoise',_noise_dimensions='4D',Vector=uv,Scale=sc,Detail=de,Roughness=ro); x.t.links.new(mw.outputs[0],q.inputs['W']); return q
n=n4(4.5,6); cel=n4(42,3); sep=x.n('ShaderNodeSeparateXYZ',Vector=uv); ab=x.n('ShaderNodeMath',_operation='SUBTRACT'); ab.inputs[1].default_value=.5; x.t.links.new(sep.outputs[0],ab.inputs[0]); aa=x.n('ShaderNodeMath',_operation='ABSOLUTE'); x.t.links.new(ab.outputs[0],aa.inputs[0])
k=x.n('ShaderNodeMath',_operation='MULTIPLY_ADD'); k.inputs[1].default_value=-.95; x.t.links.new(aa.outputs[0],k.inputs[0]); x.t.links.new(sep.outputs[1],k.inputs[2])
sn=x.n('ShaderNodeMath',_operation='MULTIPLY_ADD'); sn.inputs[1].default_value=48; x.t.links.new(k.outputs[0],sn.inputs[0]); x.t.links.new(n.outputs[0],sn.inputs[2]); si=x.n('ShaderNodeMath',_operation='SINE'); x.t.links.new(sn.outputs[0],si.inputs[0])
cv=x.ramp(n.outputs[0],[(.33,rgb('24452a')),(.52,rgb('3d6638')),(.66,rgb('63864a')),(.77,rgb('b4bd80'))])
cv=mistura(x,.35,cv,x.ramp(cel.outputs[0],[(.35,(.62,.66,.55)),(.62,(1,1,1))]),'MULTIPLY')
mm=mistura(x,x.ramp(aa.outputs[0],[(0,(.85,)*3),(.020,(0,0,0))]),cv,rgb('97ad6c'))
x.set(Base_Color=mm,Roughness=x.ramp(n4(7,3).outputs[0],[(.3,(.30,)*3),(.7,(.50,)*3)]),Normal=x.bump(soma(x,(si.outputs[0],.32),(cel.outputs[0],.5)),.38,.008))
tr=x.n('ShaderNodeBsdfTranslucent'); x.t.links.new(mm,tr.inputs[0]); ms=x.n('ShaderNodeMixShader'); ms.inputs[0].default_value=.26; x.t.links.new(x.b.outputs[0],ms.inputs[1]); x.t.links.new(tr.outputs[0],ms.inputs[2]); o=next(q for q in x.t.nodes if q.type=='OUTPUT_MATERIAL'); x.t.links.new(ms.outputs[0],o.inputs[0]); folha=x.m
x=M('caule'); n=x.noi(x.map((1,1,1)),14,3); caule=x.set(Base_Color=x.ramp(n.outputs[0],[(.3,rgb('5b7340')),(.7,rgb('8a9a5c'))]),Roughness=.55)
# louça artesanal: pintinhas, linhas do torno e esmalte irregular
x=M('louca'); v=x.map((1,1,1)); pin=x.noi(v,46,2,.5); mp=x.noi(v,3,4); tor=x.noi(x.map((.4,.4,13)),2,3)
cl=mistura(x,.9,x.ramp(mp.outputs[0],[(.3,rgb('ddd0b8')),(.7,rgb('ede4d3'))]),x.ramp(pin.outputs[0],[(.270,(.30,.21,.15)),(.315,(1,1,1))]),'MULTIPLY')
louca=x.set(Base_Color=cl,Roughness=x.ramp(mp.outputs[0],[(.3,(.30,)*3),(.7,(.48,)*3)]),Coat_Weight=.2,Normal=x.bump(soma(x,(tor.outputs[0],1),(pin.outputs[0],.25)),.35,.016))
x=M('cera'); cera=x.set(Base_Color=(*rgb('f1e6d0'),1),Roughness=.5,Subsurface_Weight=.5,Subsurface_Radius=(.3,.18,.1))
def tecido(h):  # capa de livro em linho
    x=M('linho'); a=x.noi(x.map((90,6,6)),1,3); b=x.noi(x.map((8,8,120)),1,3); c=x.noi(x.map((1,1,1)),3,5); k=rgb(h)
    q=mistura(x,.55,k,x.ramp(a.outputs[0],[(.3,(.58,)*3),(.65,(1,1,1))]),'MULTIPLY'); q=mistura(x,.45,q,x.ramp(b.outputs[0],[(.3,(.58,)*3),(.65,(1,1,1))]),'MULTIPLY'); q=mistura(x,.5,q,x.ramp(c.outputs[0],[(.3,(.75,)*3),(.7,(1,1,1))]),'MULTIPLY')
    return x.set(Base_Color=q,Roughness=.92,Normal=x.bump(soma(x,(a.outputs[0],1),(b.outputs[0],1)),.5,.01))
x=M('papel'); n=x.noi(x.map((160,2,2)),1,2); papel=x.set(Base_Color=x.ramp(n.outputs[0],[(.3,rgb('b9a988')),(.7,rgb('eadfc8'))]),Roughness=.95)
def livro(cx,cy,z,w,p,h,cor,rot=0,faixa=None):
    e=bpy.data.objects.new('livro',None); col.objects.link(e); t=tecido(cor); L=[]
    for c,sz,m,b in [((-w/2+.013,0,h/2),(.026,p,h),t,.008),((w/2-.013,0,h/2),(.026,p,h),t,.008),((0,-p/2+.012,h/2),(w,.032,h),t,.012),((0,.02,h/2-.01),(w-.05,p-.05,h-.030),papel,.004)]: L.append(box('l',c,sz,m,b))
    if faixa:
        for zz in (.16,.80): L.append(box('fx',(0,-p/2-.0045,h*zz),(w-.02,.004,.022),flat('ouro',faixa,.35),.001))
    for q in L: q.parent=e
    e.location=(cx,cy,z); e.rotation_euler=(0,rot,0); return e
def flat(n,h,r=.7):
    x=M(n); return x.set(Base_Color=(*rgb(h),1),Roughness=r)
# ---- formas
def lathe(n,prof,mat,seg=96):
    me=bpy.data.meshes.new(n); V=[];F=[]
    for (r,z) in prof:
        for i in range(seg): t=i/seg*math.tau; V.append((r*math.cos(t),r*math.sin(t),z))
    for j in range(len(prof)-1):
        for i in range(seg): F.append((j*seg+i,j*seg+(i+1)%seg,(j+1)*seg+(i+1)%seg,(j+1)*seg+i))
    me.from_pydata(V,[],F); me.update(); return obj(n,me,mat)
def rr(w,h,r,k=14):
    P=[]
    for cx,cy,a0 in [(w/2-r,h/2-r,0),(-w/2+r,h/2-r,90),(-w/2+r,-h/2+r,180),(w/2-r,-h/2+r,270)]:
        for i in range(k+1): t=math.radians(a0+90*i/k); P.append((cx+r*math.cos(t),cy+r*math.sin(t)))
    return P
def arte_de(f):
    a=arte.copy(); next(q for q in a.node_tree.nodes if q.type=='TEX_IMAGE').image=bpy.data.images.load(f); return a
def placa(img_mat,w=1.48,h=2.1,t=.09):
    e=bpy.data.objects.new('placa',None); col.objects.link(e)
    P=rr(w,h,.105); N=len(P); g=.0025
    for c in range(3): # tres MDFs colados, com um fio de sombra entre eles
        z0,z1=t/3*c+g,t/3*(c+1)-g; b=.004; L=[(-b,z0),(0,z0+b),(0,z1-b),(-b,z1)]
        V=[];F=[]
        for d,z in L:
            for (px,py) in P: s=1+d/.74; V.append((px*s,z-t,py*(1+d/1.05)))
        for j in range(3):
            for i in range(N): F.append((j*N+i,j*N+(i+1)%N,(j+1)*N+(i+1)%N,(j+1)*N+i))
        F+= [tuple(range(N)),tuple(range(3*N,4*N))]
        me=bpy.data.meshes.new('mdf'); me.from_pydata(V,[],F); me.update(); o=obj('mdf',me,mdf,False); o.parent=e
    me=bpy.data.meshes.new('arte'); me.from_pydata([(px*.997,-t-.0012,py*.997) for px,py in P],[],[tuple(range(N))]); u=me.uv_layers.new()
    for l in me.loops: px,_,py=me.vertices[l.vertex_index].co; u.data[l.index].uv=(px/w+.5,py/h+.5)
    me.update(); o=obj('arte',me,img_mat,False); o.parent=e
    return e
def folha_me(L=1,dob=.35,cai=.6,on=.05):
    nu,nv=22,12; V=[];F=[];U=[]
    for i in range(nu+1):
        u=i/nu; wd=.47*(math.sin(math.pi*min(1,(u*.93+.07))**.62))**.85*(1-u**5) if u<1 else 0
        for j in range(nv+1):
            q=j/nv*2-1; back=-.13*math.exp(-((u)/.12)**2)*math.sin(abs(q)*math.pi)  # lobulos do coracao
            X=q*wd; Y=u+back; an=-cai*u*u; Z=abs(q)**1.3*wd*dob+on*math.sin(u*9+q*3)*abs(q)
            yy=Y*math.cos(an*.6)-0; zz=Z+Y*math.sin(an)
            V.append((X*L,yy*L,zz*L)); U.append((j/nv,u))
    for i in range(nu):
        for j in range(nv): a=i*(nv+1)+j; F.append((a,a+1,a+nv+2,a+nv+1))
    me=bpy.data.meshes.new('folha'); me.from_pydata(V,[],F); l=me.uv_layers.new()
    for k in me.loops: l.data[k.index].uv=U[k.vertex_index]
    me.update(); me.materials.append(folha)
    for p in me.polygons: p.use_smooth=True
    return me
FM=[folha_me(1,random.uniform(.2,.5),random.uniform(.35,.95),random.uniform(.02,.07)) for _ in range(7)]
def tubo(P,r,mat):
    c=bpy.data.curves.new('t','CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=3; s=c.splines.new('BEZIER'); s.bezier_points.add(len(P)-1)
    for b,p in zip(s.bezier_points,P): b.co=p; b.handle_left_type=b.handle_right_type='AUTO'
    c.materials.append(mat); o=bpy.data.objects.new('t',c); col.objects.link(o); return o
def poe_folha(p,dirv,tam,roll=0):
    y=dirv.normalized(); up=Vector((0,0,1)); xx=y.cross(up); xx=xx.normalized() if xx.length>.05 else Vector((1,0,0)); zz=xx.cross(y)
    m=Matrix((xx,y,zz)).transposed().to_4x4(); m=Matrix.Translation(p)@m@Matrix.Rotation(roll,4,'Y')@Matrix.Scale(tam,4)
    o=bpy.data.objects.new('f',random.choice(FM)); col.objects.link(o); o.matrix_world=m
    sd=o.modifiers.new('s','SUBSURF') if False else None
def jiboia(cx,cy,z,R):
    for i in range(27): # folhas saindo do vaso
        a=i*2.399+random.uniform(-.25,.25); el=random.uniform(.25,1.25) if i>8 else random.uniform(1,1.45); l=random.uniform(.55,1.05)*(1.1 if el>1 else 1)
        b=Vector((cx+math.cos(a)*R*.35,cy+math.sin(a)*R*.35,z)); d=Vector((math.cos(a)*math.cos(el),math.sin(a)*math.cos(el),math.sin(el)))
        t=b+d*l; mid=b+d*l*.5+Vector((0,0,.10)); tubo([b,mid,t],.011,caule); out=Vector((math.cos(a),math.sin(a),random.uniform(-.75,.05))); poe_folha(t,out,random.uniform(.36,.58),random.uniform(-.5,.5))
    for a,ln in [(-2.2,7),(-.9,6),(-1.6,4)]: # ramos caindo pela borda
        P=[Vector((cx+math.cos(a)*R*.5,cy+math.sin(a)*R*.5,z+.02)),Vector((cx+math.cos(a)*R*1.02,cy+math.sin(a)*R*1.02,z+.16))]
        for k in range(1,ln): P.append(Vector((cx+math.cos(a)*(R*1.12+.02*k)+.05*math.sin(k*1.7),cy+math.sin(a)*(R*1.12+.02*k),z+.12-k*.17)))
        tubo(P,.012,caule)
        for k,p in enumerate(P[2:]):
            s=1 if k%2 else -1; tv=Vector((-math.sin(a)*s,math.cos(a)*s,-.55))+Vector((math.cos(a),math.sin(a),0))*.6; q=p+tv.normalized()*.10; tubo([p,q],.007,caule); poe_folha(q,tv,random.uniform(.28,.42),random.uniform(-.4,.4))
def box(n,c,s,mat,bev=.02,rot=0):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); bmesh.ops.scale(bm,verts=bm.verts,vec=s); me=bpy.data.meshes.new(n); bm.to_mesh(me); o=obj(n,me,mat,False); o.location=c; o.rotation_euler[2]=rot
    b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=4; return o
def pote(x,y,z,k,mat):
    p=[(0,0),(.40,0),(.42,.02),(.53,.86),(.60,.87),(.615,.90),(.62,1.08),(.61,1.10),(.56,1.10),(.545,1.08),(.53,.93),(.52,.90),(0,.90)]
    v=lathe('v',p,mat); v.scale=(k,)*3; v.location=(x,y,z); t=lathe('t',[(0,.965),(.25,.975),(.53,.94)],terra); t.scale=(k,)*3; t.location=(x,y,z)

from bpy_extras.object_utils import world_to_camera_view as w2c
def copo(x,y,z):
    c=lathe('copo',[(0,0),(.20,0),(.235,.02),(.25,.10),(.25,.46),(.243,.475),(.23,.46),(.228,.33),(0,.33)],louca); c.location=(x,y,z)
    c=lathe('vela',[(0,.36),(.05,.352),(.227,.345)],cera); c.location=(x,y,z); tubo([(x,y,z+.35),(x+.005,y,z+.44)],.008,flat('pavio','2a211b'))
def jarro(x,y,z,k=1):
    v=lathe('jarro',[(0,0),(.20,0),(.29,.10),(.33,.30),(.28,.52),(.13,.70),(.10,.84),(.13,.90),(.115,.90),(.085,.84),(0,.80)],louca); v.modifiers.new('s','SUBSURF').render_levels=2; v.location=(x,y,z); v.scale=(k,)*3
def esconde(e):
    for o in e.children: o.visible_camera=False
D=Vector((.62,.72,-.50)).normalized(); E=5.4; EE=float(os.environ.get('E','0')); dist=8.6; pontos={}; pl=None
hz=MODO.endswith('-h'); pw,ph=(2.1,1.48) if hz else (1.48,2.1); m0=MODO.split('-')[0]; frente=[]
cd=bpy.data.cameras.new('c'); cam=bpy.data.objects.new('c',cd); col.objects.link(cam); S.camera=cam
def olha(p,a): cam.location=p; cam.rotation_euler=(Vector(a)-Vector(p)).to_track_quat('-Z','Y').to_euler()
def livros(x0,y,z,k=1):
    for w,h,c,fx in [(.20,1.02,'332a55','c9a45a'),(.27,1.16,'b98a3c',None),(.17,.94,'a4573c','e3cda2'),(.23,1.08,'d8c9ad',None),(.19,.98,'3f625c','d8c08a')]: livro(x0+w/2,y,z,w-.01,.74,h,c,0,fx); x0+=w
    livro(x0+.12,y,z+.005,.19,.72,1.0,'c08b78',.20)
def prateleira(z,l):
    box('prat',(0,1.12,z-.10),(l,1.06,.20),madeira,.025)
    for q in (-l*.36,l*.36): box('mao',(q,1.28,z-.35),(.10,.72,.30),flat('ferro','1b1a19',.45),.01)
def planta(x,y,z,k):
    pote(x,y,z,k,barro); jiboia(x,y,z+.98*k,.56*k)
if m0=='mesa':
    for q in range(9): box('tabua',(random.uniform(-.4,.4),1.10-q*1.22,-.15),(26,1.212,.3),madeira,.012)
    box('parede',(0,1.75,6),(40,.2,24),parede,.01)
    pl=placa(arte,pw,ph); inc=math.radians(7); pl.location=(0,-.3,ph/2*math.cos(inc)+.012); pl.rotation_euler=(-inc,0,math.radians(17))
    planta(3.0,.75,.02,1.0); lathe('prato',[(0,0),(.55,0),(.66,.09),(.68,.10),(.69,.085),(.58,-.01),(0,-.01)],barro).location=(3.0,.75,.012)
    livros(-3.62,1.05,0); copo(-2.08,.75,0)
    olha((0,-.3-dist*math.cos(math.radians(8.8)),.86+dist*math.sin(math.radians(8.8))),(0,-.3,.86)); alvo_luz=Vector((.2,1.0,1.4)); f=2.6
elif m0=='parede':
    box('parede',(0,1.75,4),(40,.2,30),parede,.01); C0=Vector((0,1.625,4)); pl=placa(arte,pw,ph); pl.location=C0
    z=4-3.0; prateleira(z,9.2); livros(-3.3,1.08,z); copo(-1.35,.98,z); jarro(.95,1.0,z,1.15); planta(2.75,1.0,z,.72)
    a=math.radians(6.6); b=math.radians(2); olha(C0+Vector((-math.sin(a)*dist,-math.cos(a)*dist,math.sin(b)*dist)),C0); alvo_luz=C0+Vector((0,0,-.1)); f=2.6
elif m0=='kit':
    E=18; dist=20; cd.shift_y=-.17; box('parede',(0,1.75,5),(50,.2,40),parede,.01); C0=Vector((0,1.65,5)); z=5-5.2
    if not os.environ.get('LISA'): prateleira(z,8.2); livros(-3.4,1.08,z); copo(-1.2,.98,z); jarro(1.0,1.0,z,1.1); planta(2.75,1.0,z,.58)
    olha((0,1.65-dist,5.2),C0); alvo_luz=C0+Vector((0,0,-.6)); f=4
else: # caixa e tampa, vistas de cima
    if m0=='caixa':
        for q in range(9): box('tabua',(random.uniform(-.4,.4),4.4-q*1.22,-.15),(18,1.212,.3),madeira,.012)
        x=M('cartao'); n=x.noi(x.map((1,1,1)),70,3); ind=x.set(Base_Color=mistura(x,.5,rgb('2f2168'),x.ramp(n.outputs[0],[(.3,rgb('261a55')),(.7,rgb('3a2b7a'))])),Roughness=.6,Normal=x.bump(n.outputs[0],.25,.006))
        bw,bh=1.78,2.40; t=.035
        box('fundo',(0,0,.02),(bw,bh,.04),ind,.01)
        for c,z_ in [((-bw/2+t/2,0,.25),(t,bh,.5)),((bw/2-t/2,0,.25),(t,bh,.5)),((0,-bh/2+t/2,.25),(bw,t,.5)),((0,bh/2-t/2,.25),(bw,t,.5))]: box('lado',c,z_,ind,.008)
        # papel de seda amassado
        G=190; V=[];F=[]; iw,ih=bw-2*t-.01,bh-2*t-.01
        for a in range(G+1):
            for b in range(G+1):
                px,py=(a/G-.5)*iw,(b/G-.5)*ih; q=Vector((px*2.6,py*2.6,1.7)); r1=1-abs(noise.noise(q))*2.2; r2=1-abs(noise.noise(q*2.3+Vector((5,3,1))))*2; bd=max(abs(px)/iw,abs(py)/ih)*2; sobe=max(0,(bd-.80)/.2)**1.5
                V.append((px,py,.20+.055*r1+.025*r2+.17*sobe))
        for a in range(G):
            for b in range(G): i0=a*(G+1)+b; F.append((i0,i0+G+1,i0+G+2,i0+1))
        me=bpy.data.meshes.new('seda'); me.from_pydata(V,[],F); me.update(); x=M('seda'); n=x.noi(x.map((1,1,1)),50,3); obj('seda',me,x.set(Base_Color=(*rgb('f6ecd9'),1),Roughness=.7,Subsurface_Weight=.25,Subsurface_Radius=(.1,.08,.06),Normal=x.bump(n.outputs[0],.12,.004)),False)
        pl=placa(arte,1.48,2.1); pl.rotation_euler=(-math.pi/2,0,0); pl.location=(0,0,.30)
    else:
        lw,lh=(2.48,1.86) if hz else (1.86,2.48); x=M('tampa'); im=x.n('ShaderNodeTexImage',Vector=x.n('ShaderNodeMapping',Vector=x.tc.outputs['Generated']).outputs[0]); im.image=bpy.data.images.load(os.path.abspath(f"tampa-{'h' if hz else 'p'}.png")); n=x.noi(x.map((1,1,1)),70,3)
        sp=x.n('ShaderNodeSeparateColor',Color=im.outputs[0]); fo=x.ramp(sp.outputs[0],[(.12,(0,0,0)),(.35,(1,1,1))]); cor=mistura(x,.35,im.outputs[0],x.ramp(n.outputs[0],[(.3,(.6,)*3),(.7,(1,1,1))]),'MULTIPLY')
        tm=x.set(Base_Color=cor,Roughness=x.ramp(sp.outputs[0],[(.12,(.6,)*3),(.35,(.28,)*3)]),Metallic=fo,Normal=x.bump(n.outputs[0],.22,.006)); box('tampa',(0,0,.62),(lw,lh,.34),tm,.018)
        x=M('fita'); a=x.noi(x.map((1,120,1) if not hz else (120,1,1)),1,3); ft=x.set(Base_Color=x.ramp(a.outputs[0],[(.3,rgb('b9822f')),(.7,rgb('e2b660'))]),Roughness=.32,Sheen_Weight=.3,Normal=x.bump(a.outputs[0],.2,.006),Metallic=.25)
        u,v=(lw,lh); box('f1',(-u/2+.30,0,.622),(.15,v+.012,.352),ft,.006); box('f2',(0,-v/2+.36,.624),(u+.012,.15,.36),ft,.006)
        ch=box('sombra',(0,0,-.05),(30,30,.1),flat('ch','ffffff'),.01); ch.is_shadow_catcher=True; S.render.film_transparent=True
    olha((0,-.02,dist),(0,0,.3)); cam.rotation_euler=(0,0,0); cam.location=(0,0,dist+.3); D=Vector((.55,-.48,-.80)).normalized(); alvo_luz=Vector((0,0,.3)); f=2.5
if pl:
    bpy.context.view_layer.update(); mw=pl.matrix_world; Q=lambda x,z:tuple(round(q,4) for q in w2c(S,cam,mw@Vector((x,-.09,z)))[:2])
if not MAPA and pl: esconde(pl)
if EX in('sem','vazio','escuro'):
    for o in pl.children: o.hide_render=True
# ---- luz
su=bpy.data.lights.new('sol','SUN'); su.energy=0 if EX=='escuro' else 4.3; su.angle=math.radians(3.2); su.color=(1,.92,.81); so=bpy.data.objects.new('sol',su); col.objects.link(so); so.rotation_euler=D.to_track_quat('-Z','Y').to_euler()
esc=flat('esc','101010'); base=alvo_luz-D*9; ux=D.cross(Vector((0,0,1))).normalized(); uz=ux.cross(D).normalized(); es=1.5 if m0=='kit' else 1
def placa_sombra(a,b,w,h):
    me=bpy.data.meshes.new('g'); q=[base+ux*(a+i*w/2)+uz*(b+j*h/2) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]]; me.from_pydata(q,[],[(0,1,2,3)]); o=obj('g',me,esc,False); o.visible_camera=False; o.visible_diffuse=False; o.visible_glossy=False
if m0=='caixa':
    for a,b,w,h in [(0,5.6,16,6),(0,-6.2,16,6),(-6.2,0,6,16),(6.4,0,6,16)]: placa_sombra(a,b,w,h)
elif m0!='tampa': # janela grande: as travessas e as folhas só caem longe da peça
    ab=2.75*(2.1 if m0=='kit' else 1); 
    for a,b,w,h in [(0,ab+9,60,12),(0,-ab*1.5-9,60,12),(-ab*1.75-9,0,18,60),(ab*1.75+9,0,18,60),(-ab*.98,0,.20,60),(ab*.98,0,.20,60)]: placa_sombra(a,b,w,h)
    for i in range(22):
        p=base+ux*(ab*1.15+random.uniform(0,1.3))+uz*(ab*.75-i*.14+random.uniform(-.3,.3))-D*.6; o=bpy.data.objects.new('fg',random.choice(FM)); col.objects.link(o); o.location=p; o.scale=(.6,)*3; o.rotation_euler=[random.uniform(0,6) for _ in range(3)]; o.visible_camera=False
ar=bpy.data.lights.new('ceu','AREA'); ar.energy=230 if m0!='kit' else 420; ar.size=5; ar.color=(.88,.93,1); ao=bpy.data.objects.new('ceu',ar); col.objects.link(ao)
ao.location=(-6,-6,5.5) if m0 not in('caixa','tampa') else (-4,4,8); ao.rotation_euler=(Vector((0,0,1))-ao.location).to_track_quat('-Z','Y').to_euler()
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; bg=next(n for n in w.node_tree.nodes if n.type=='BACKGROUND'); bg.inputs[0].default_value=(1,.96,.91,1); bg.inputs[1].default_value=.42
E=EE or E; cd.sensor_width=36; cd.lens=36*dist/E; cd.dof.use_dof=True; cd.dof.focus_distance=dist; cd.dof.aperture_fstop=f
S.render.engine='CYCLES'; C=S.cycles; C.samples=SMP; C.use_denoising=True; C.use_adaptive_sampling=True; C.adaptive_threshold=.04; C.max_bounces=5; C.device='CPU'
S.render.resolution_x=S.render.resolution_y=N; S.view_settings.view_transform='Khronos PBR Neutral'
S.render.image_settings.file_format='PNG'; S.render.image_settings.color_mode='RGBA' if m0=='tampa' else 'RGB'; S.render.filepath=os.path.abspath(OUT)
if pl:
    bpy.context.view_layer.update(); q=[Q(-pw/2,ph/2),Q(pw/2,ph/2),Q(pw/2,-ph/2),Q(-pw/2,-ph/2)]; print('PTS',MODO,q,'centro',Q(0,0),'base',Q(0,-ph/2))
    if EX in('mapa','sem'):
        xs=[a for a,_ in q]; ys=[b for _,b in q]; S.render.use_border=True; S.render.use_crop_to_border=False; S.render.border_min_x,S.render.border_max_x,S.render.border_min_y,S.render.border_max_y=min(xs)-.01,max(xs)+.01,min(ys)-.01,max(ys)+.01
if MAPA:
    for o in col.objects:
        if o.parent!=pl: o.visible_camera=False
if os.environ.get('MASCARA'): # parede branca, resto preto: mesma câmera e mesmo desfoque
    def chapa(v):
        m=bpy.data.materials.new('k'); m.use_nodes=True; t=m.node_tree; t.nodes.clear(); e=t.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value=(v,v,v,1); u=t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(e.outputs[0],u.inputs[0]); return m
    br,pt=chapa(1),chapa(0)
    for o in col.objects:
        if o.type=='LIGHT': o.hide_render=True
        elif hasattr(o.data,'materials'):
            k=br if o.name.startswith('parede') else pt
            if len(o.data.materials)==0: o.data.materials.append(k)
            for i in range(len(o.data.materials)): o.data.materials[i]=k
    bg.inputs[1].default_value=0; C.use_denoising=False; C.use_adaptive_sampling=False; C.max_bounces=0; S.view_settings.view_transform='Raw'
for _o in col.objects:   # sem janela: nada de travessas e folhas fazendo sombra na parede
    if _o.name.startswith('fg') or _o.name.split('.')[0]=='g': _o.hide_render=True
bpy.ops.render.render(write_still=True)
