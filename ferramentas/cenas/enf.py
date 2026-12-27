# enfeites da galeria: python3 enf.py NOME SAIDA ALTURA AMOSTRAS [mascara|vazio]
import sys
nome,OUT0,N0,SMP0=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]); EXX=sys.argv[5] if len(sys.argv)>5 else ''
sys.argv=['x','parede-p',OUT0,'100','1']
src=open('cenas.py').read(); exec(src[:src.index("D=Vector((.62,.72")]); exec(src[src.index("def olha("):src.index("if m0=='mesa':")].replace("def olha(p,a): cam","def olha(p,a): cam"))
from math import sin,cos,pi,tau
random.seed({'jiboia':3,'avenca':5,'filtro':8,'macrame':2,'sol':4,'suculentas':6,'livros':9,'cestos':1,'mudas':12}.get(nome,1)); R=random.uniform
PY=1.65; VID=[]; cd=bpy.data.cameras.new('c'); cam=bpy.data.objects.new('c',cd); col.objects.link(cam); S.camera=cam
def malha(n,V,F,mat,smooth=True,UV=None):
    me=bpy.data.meshes.new(n); me.from_pydata(V,[],F); me.update()
    if UV:
        l=me.uv_layers.new()
        for k in me.loops: l.data[k.index].uv=UV[k.vertex_index]
    return obj(n,me,mat,smooth)
def corda(h1,h2,esc=60):
    x=M('corda'); s=x.n('ShaderNodeTexWave',Vector=x.map((1,1,1),rot=(0,.75,0)),Scale=esc/6,Distortion=1.2,Detail=2); n=x.noi(x.map((1,1,1)),30,4)
    c=mistura(x,.5,x.ramp(s.outputs[1],[(.1,rgb(h1)),(.6,rgb(h2))]),x.ramp(n.outputs[0],[(.3,rgb(h1)),(.7,rgb(h2))])); return x.set(Base_Color=c,Roughness=.95,Sheen_Weight=.3,Normal=x.bump(soma(x,(s.outputs[1],1),(n.outputs[0],.5)),.8,.02))
algodao=corda('cdbb9b','f6ecd8'); 
def metal(h,r=.3): x=M('metal'); n=x.noi(x.map((1,1,1)),8,4); return x.set(Base_Color=(*rgb(h),1),Metallic=1,Roughness=r,Normal=x.bump(n.outputs[0],.12,.01))
latao=metal('d8ab58',.30)
def esfera(p,r,mat):
    bm=bmesh.new(); bmesh.ops.create_uvsphere(bm,u_segments=24,v_segments=14,radius=r); me=bpy.data.meshes.new('e'); bm.to_mesh(me); o=obj('e',me,mat); o.location=p; return o
def toro(c,R0,r,mat,ns=160,nr=14,eixo='y'):
    V=[];F=[]
    for i in range(ns):
        t=i/ns*tau
        for j in range(nr): u=j/nr*tau; q=R0+r*cos(u); V.append((c[0]+q*cos(t),c[1]+r*sin(u),c[2]+q*sin(t)))
    for i in range(ns):
        for j in range(nr): F.append((i*nr+j,i*nr+(j+1)%nr,((i+1)%ns)*nr+(j+1)%nr,((i+1)%ns)*nr+j))
    return malha('toro',V,F,mat)
def folhao(p,d,tam,roll=0): # não deixa a folha atravessar a parede
    d=Vector(d); q=Vector(p)+d.normalized()*tam
    if q.y>PY-.06: d.y-=(q.y-PY+.06)/tam*1.3
    poe_folha(Vector(p),d,tam,roll)
def jib(cx,cy,z,r,k,ramos,nf=22,pa=.17):
    for i in range(nf):
        a=-pi/2+R(-1.75,1.75); el=R(.15,1.2); l=R(.5,1.0)*k; b=Vector((cx+cos(a)*r*.35,cy+sin(a)*r*.35,z)); d=Vector((cos(a)*cos(el),sin(a)*cos(el)*.7,sin(el))); t=b+d*l; t.y=min(t.y,PY-.12); tubo([b,(b+t)/2+Vector((0,0,.08*k)),t],.011*k,caule); folhao(t,(cos(a),sin(a)*.8-.15,R(-.8,0)),R(.40,.60)*k,R(-.5,.5))
    for a,ln in ramos:
        P=[Vector((cx+cos(a)*r*.5,cy+sin(a)*r*.5,z+.02)),Vector((cx+cos(a)*r*1.02,cy+sin(a)*r*1.02,z+.13*k))]; f=R(0,6)
        for j in range(1,ln): P.append(Vector((cx+cos(a)*(r*1.12)+.07*sin(j*.9+f),min(PY-.12,cy+sin(a)*(r*1.10)+.03*cos(j+f)+.012*j),z+.1-j*pa)))
        tubo(P,.012*k,caule)
        for j,p in enumerate(P[2:]):
            s=1 if j%2 else -1; q=p+Vector((s*.10,-.05,-.03))*k; tubo([p,q],.007*k,caule); folhao(q,(s*.8,-.28,-.75),R(.36,.50)*k*(1-.25*j/ln),R(-.4,.4))
def tigela(x,y,z,k,mat,prof=None):
    v=lathe('tig',prof or [(0,0),(.16,.0),(.36,.10),(.52,.30),(.60,.56),(.61,.60),(.585,.61),(.565,.56),(.49,.34),(.3,.16),(0,.12)],mat); v.scale=(k,)*3; v.location=(x,y,z)
def chao(x,y,z,r): t=lathe('t',[(0,.02),(r*.5,.03),(r,0)],terra); t.location=(x,y,z)
def espadas(cx,cy,z,k):
    x=M('esp'); v=x.tc.outputs['UV']; s=x.n('ShaderNodeTexNoise',Vector=x.n('ShaderNodeMapping',Vector=v,Scale=(1.2,16,1)).outputs[0],Scale=1.3,Detail=5,Distortion=.6); sp=x.n('ShaderNodeSeparateXYZ',Vector=v)
    g=mistura(x,x.ramp(sp.outputs[0],[(.10,(1,1,1)),(.14,(0,0,0)),(.86,(0,0,0)),(.90,(1,1,1))]),x.ramp(s.outputs[0],[(.38,rgb('29452f')),(.5,rgb('4d6f4a')),(.62,rgb('8fa67c'))]),rgb('d3c36c')); mt=x.set(Base_Color=g,Roughness=.38,Normal=x.bump(s.outputs[0],.2,.01))
    for i in range(9):
        a=i*2.4; r=R(.02,.17)*k; h=R(.75,1.35)*k; w=R(.09,.13)*k; tw=R(-.6,.6); li=Vector((cos(a)*R(.03,.16),sin(a)*.05,0)); V=[];F=[];U=[]
        for u in range(25):
            t=u/24; ww=w*(1-t**4)*(.75+.5*sin(t*pi)*.6); th=a+tw*t+pi/2
            for j in range(7): q=j/6*2-1; V.append((cx+cos(a)*r+li.x*t*k+cos(th)*q*ww-sin(th)*.35*ww*q*q,cy+sin(a)*r+li.y*t*k+sin(th)*q*ww*.6+cos(th)*.35*ww*q*q,z+h*t)); U.append((j/6,t))
        for u in range(24):
            for j in range(6): b=u*7+j; F.append((b,b+1,b+8,b+7))
        malha('esp',V,F,mt,True,U).modifiers.new('s','SOLIDIFY').thickness=.012*k
def cacto(cx,cy,z,k):
    x=M('cac'); n=x.noi(x.map((1,1,1)),7,5); mt=x.set(Base_Color=x.ramp(n.outputs[0],[(.3,rgb('3b6242')),(.7,rgb('64905c'))]),Roughness=.6,Normal=x.bump(n.outputs[0],.2,.02)); es=flat('espi','efe3c4')
    def gomo(base,dirv,r,h):
        NG=13; V=[];F=[]; q=Vector((0,0,1)).rotation_difference(Vector(dirv).normalized()); nu=26; ns=NG*8
        for u in range(nu+1):
            t=u/nu; rr_=r*(min(1,(t*6+.55))**.5)*(max(0,1-max(0,(t-.72)/.28)**2.2))**.5
            for s in range(ns): a=s/ns*tau; e=rr_*(1+.10*cos(a*NG)); V.append(tuple(Vector(base)+q@Vector((e*cos(a),e*sin(a),h*t))))
        for u in range(nu):
            for s in range(ns): F.append((u*ns+s,u*ns+(s+1)%ns,(u+1)*ns+(s+1)%ns,(u+1)*ns+s))
        malha('gomo',V,F,mt); SV=[];SF=[]
        for g in range(NG):
            for u in range(2,nu-1,2):
                p=Vector(V[u*ns+g*8]); c=Vector(base)+q@Vector((0,0,h*u/nu)); o=(p-c).normalized()
                for m in range(3 if r>.15*k else 1): d=(o+Vector((R(-.7,.7),R(-.7,.7),R(-.7,.7)))).normalized(); w=d.cross(Vector((0,0,1))).normalized()*.004*k; i0=len(SV); SV+= [tuple(p-w),tuple(p+w),tuple(p+d*.075*k)]; SF.append((i0,i0+1,i0+2))
        malha('esp',SV,SF,es,False)
    gomo((cx,cy,z),(0,0,1),.19*k,1.0*k); gomo((cx+.30*k,cy-.02,z+.48*k),(.10,0,1),.10*k,.40*k); gomo((cx+.12*k,cy-.02,z+.40*k),(1,0,.35),.085*k,.24*k); gomo((cx-.29*k,cy-.02,z+.34*k),(-.08,0,1),.095*k,.32*k); gomo((cx-.12*k,cy-.02,z+.30*k),(-1,0,.3),.08*k,.22*k)
    pe=flat('petala','e0537a',.5)
    for i in range(16): petala((cx,cy,z+1.0*k),i*2.4,.35+.05*i,.17*k,.05*k,pe)
    esfera((cx,cy-.02*k,z+1.05*k),.035*k,flat('mio','f2c14e'))
def petala(c,a,el,l,w,mat,dob=.3):
    V=[];F=[]; ex=Vector((cos(a)*cos(el),sin(a)*cos(el),sin(el))); la=Vector((-sin(a),cos(a),0)); no=ex.cross(la)*-1
    if no.z<0: no=-no
    for u in range(11):
        t=u/10; ww=w*(sin(pi*min(1,t*.92+.06))**.7)*(1 if t<.9 else .75)
        for j in range(5): q=j/4*2-1; V.append(tuple(Vector(c)+ex*l*t+la*q*ww+no*(dob*ww*q*q+l*.25*t*t)))
    for u in range(10):
        for j in range(4): b=u*5+j; F.append((b,b+1,b+6,b+5))
    o=malha('pet',V,F,mat); s=o.modifiers.new('s','SOLIDIFY'); s.thickness=w*.35; return o
def roseta(cx,cy,z,k):
    x=M('ros'); n=x.noi(x.map((1,1,1)),5,4); mt=x.set(Base_Color=x.ramp(n.outputs[0],[(.3,rgb('6f9a80')),(.7,rgb('a9c6a8'))]),Roughness=.5,Subsurface_Weight=.15,Subsurface_Radius=(.05,.08,.04))
    for i in range(46): f=i/45; petala((cx,cy,z+.03*k+.16*k*f),i*2.39996,.10+1.25*f**1.2,(.44-.30*f)*k,(.125-.075*f)*k,mt,.55)
def vidro(prof,x,y,z,k):
    m=bpy.data.materials.new('vidro'); m.use_nodes=True; t=m.node_tree; t.nodes.clear(); o=t.nodes.new('ShaderNodeOutputMaterial'); a=t.nodes.new('ShaderNodeBsdfTransparent'); a.inputs[0].default_value=(.93,.965,.955,1); g=t.nodes.new('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value=.03; lw=t.nodes.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value=.28; mx=t.nodes.new('ShaderNodeMixShader'); t.links.new(lw.outputs[1],mx.inputs[0]); t.links.new(a.outputs[0],mx.inputs[1]); t.links.new(g.outputs[0],mx.inputs[2]); t.links.new(mx.outputs[0],o.inputs[0])
    v=lathe('vidro',prof,m); v.scale=(k,)*3; v.location=(x,y,z); VID.append(v)
def pena(top,ang,l,w,c1,c2,yy):
    x=M('pena'); at=x.tc.outputs['UV']; sp=x.n('ShaderNodeSeparateXYZ',Vector=at); n=x.noi(x.map((1,1,1)),9,4); ad=soma(x,(sp.outputs[1],1),(n.outputs[0],.25)); mt=x.set(Base_Color=x.ramp(ad,[(.70,rgb(c1)),(.80,rgb(c2))]),Roughness=.7,Sheen_Weight=.4); V=[];F=[];U=[]; q=Matrix.Rotation(ang,3,'Y'); top=Vector(top)
    P=lambda a,b,c: tuple(top+q@Vector((a,c,b)))
    for s in (-1,1):
        falha=[R(.25,.95) for _ in range(3)]
        for i in range(110):
            t=.05+.95*i/109; ww=w*(sin(pi*min(1,t*.9+.04))**.55)*(1-.55*t**6)*R(.93,1.05); y0=-l*t*.96; sob=.55*ww; d=min(abs(t-f) for f in falha); sob+=(-.05 if d<.012 else 0)*l; i0=len(V); e=l*.0085
            V+= [P(0,y0+e,0),P(0,y0-e,0),P(s*ww*.6,y0-sob*.75-e,-.02*sin(t*3)),P(s*ww*.6,y0-sob*.75+e,-.02*sin(t*3)),P(s*ww,y0-sob*1.45,-.05*w)]; U+=[(0,t)]*2+[(.6,t+.03)]*2+[(1,t+.06)]; F+=[(i0,i0+1,i0+2,i0+3),(i0+3,i0+2,i0+4)]
    malha('pena',V,F,mt,False,U); tubo([Vector(P(0,.10,0)),Vector(P(0,-l*.5,-.012)),Vector(P(0,-l*.97,0))],.010,flat('raque','8a6a48'))
S_=2.2
if nome in('jiboia','avenca','filtro','macrame','sol'): FW,FH=.92*S_,1.55*S_
else: FW,FH=1.48*S_,1.05*S_
wm=flat('wall','d9d9d9',.9); 
if EXX!='vazio':
  if nome=='jiboia':
    tigela(0,1.20,.62,.86,louca); chao(0,1.20,1.09,.46); jib(0,1.20,1.10,.44,.70,[(-2.75,11),(-2.2,15),(-.95,13),(-.45,9)],15,.165)
  elif nome=='avenca':
    toro((0,1.35,1.60),.075,.018,latao,60); c=Vector((0,1.20,.05)); k=.62; pote(c.x,c.y,c.z-.75,k,barro); topo=c.z-.75+1.08*k
    for sx,sy in((-1,-.35),(1,-.35),(-.55,.6),(.55,.6)): tubo([Vector((0,1.35,1.54)),Vector((sx*.30,1.18+sy*.1,1.0)),Vector((sx*.53*k*1.02,c.y+sy*.45*k,topo+.02)),Vector((sx*.46*k,c.y+sy*.42*k,c.z-.55)),Vector((sx*.2*k,c.y+sy*.2,c.z-.80)),Vector((0,c.y,c.z-.93))],.022,algodao)
    for i in range(5): a=i/5*tau; esfera((.035*cos(a),c.y+.035*sin(a),c.z-.95),.06,algodao)
    for i in range(34): a=R(0,tau); r=R(.02,.09); l=R(.50,.68); tubo([Vector((.02*cos(a),c.y+.02*sin(a),c.z-.97)),Vector((r*cos(a),c.y+r*sin(a)*.6,c.z-.97-l*.5)),Vector((r*1.5*cos(a),c.y+r*sin(a),c.z-.97-l))],.011,algodao)
    x=M('fern'); n=x.noi(x.map((1,1,1)),6,4); mt=x.set(Base_Color=x.ramp(n.outputs[0],[(.3,rgb('3f7039')),(.55,rgb('649347')),(.75,rgb('94b45f'))]),Roughness=.5); V=[];F=[]
    for i in range(46):
        a=-pi/2+R(-2.1,2.1); el=R(.45,1.35); l=R(.62,1.02); d=Vector((cos(a),sin(a)*.62,0)); p0=Vector((cos(a)*.15,c.y+sin(a)*.15,topo-.08)); H=sin(el)*l*.75; W=cos(el)*l*.55+.32; Q=[]
        for u in range(27): t=u/26; p=p0+d*W*t*1.25+Vector((0,0,H*(1-(1.55*t-.72)**2/.52)-(.35*t*t))); p.y=min(p.y,PY-.05); Q.append(p)
        tubo([Q[0],Q[7],Q[13],Q[20],Q[26]],.007,caule)
        for u in range(3,27):
            t=u/26; tg=(Q[u]-Q[u-1]).normalized(); lat=tg.cross(Vector((0,0,1))); lat=lat.normalized() if lat.length>.1 else Vector((1,0,0)); fl=.17*(sin(pi*min(1,t*.88+.1))**.6)
            for s in(-1,1):
                dd=(lat*s+tg*.35+Vector((0,-.05,-.22))).normalized(); w=tg*.030; b=Q[u]; i0=len(V); V+=[tuple(b),tuple(b+dd*fl*.35+w),tuple(b+dd*fl*.8+w*.6),tuple(b+dd*fl),tuple(b+dd*fl*.75-w*.7),tuple(b+dd*fl*.3-w)]
                for m in range(i0,i0+6): V[m]=(V[m][0],min(V[m][1],PY-.02),V[m][2])
                F.append(tuple(range(i0,i0+6)))
    malha('fern',V,F,mt,False)
  elif nome=='filtro':
    cz=.72; y=1.50; r=.72; toro((0,y,cz),r,.055,corda('8a4f2b','c27a48',150)); tubo([Vector((0,y,cz+r)),Vector((0,y+.05,1.62))],.014,flat('couro','7a4b2c')); NW=12; fio=flat('fio','f2e6cc',.8); pt=[Vector((cos(i/NW*tau+pi/2)*r*.96,y,cz+sin(i/NW*tau+pi/2)*r*.96)) for i in range(NW)]; ct=Vector((0,y,cz))
    for v in range(6):
        q=[]
        for i in range(NW): m=(pt[i]+pt[(i+1)%NW])/2; z=ct+(m-ct)*(.86 if v else .90); q.append(z); tubo([pt[i],z],.0085,fio); tubo([z,pt[(i+1)%NW]],.0085,fio)
        pt=q
    toro((0,y,cz),(pt[0]-ct).length*.96,.012,fio,60); tq=flat('turq','2f8f8a',.35); vm=flat('verm','b83a44',.35); am=flat('amb','d6a449',.35); esfera((-.22,y-.02,cz+.22),.040,am); esfera((.28,y-.02,cz-.16),.040,vm); esfera((.02,y-.02,cz-.02),.055,tq)
    for px,pz,ln,cs in((-.50,cz-.52,.42,(tq,)),(0,cz-.72,.50,(am,vm)),(.50,cz-.52,.42,(tq,))):
        tubo([Vector((px,y-.03,pz)),Vector((px,y-.03,pz-ln))],.010,flat('couro','7a4b2c'))
        for j,cc in enumerate(cs): esfera((px,y-.03,pz-ln+.05+j*.11),.055,cc)
        k=1.12 if px==0 else .88
        pena((px-.05,y-.02,pz-ln+.02),.16,.92*k,.13*k,'f3e8d3','a8683f' if px else '2c7f7c',0); pena((px+.05,y-.05,pz-ln+.03),-.14,.80*k,.12*k,'e6cfa9','6d4128',0)
  elif nome=='macrame':
    y=1.50; zt=1.18; c=lathe('vara',[(0,-.98),(.045,-.98),(.052,-.96),(.052,.96),(.045,.98),(0,.98)],madeira); c.rotation_euler=(0,pi/2,0); c.location=(0,y,zt); tubo([Vector((-.80,y,zt+.04)),Vector((0,y+.05,1.60)),Vector((.80,y,zt+.04))],.022,algodao); NC=30
    for i in range(NC):
        px=-.78+1.56*i/(NC-1); b=-1.42+.95*abs(px)/.78+R(-.04,.04); P=[Vector((px,y-.045,zt+.07))]; f=R(0,6)
        for j in range(1,8): t=j/7; P.append(Vector((px+.012*sin(j*1.7+f),y-.04+.012*cos(j+f),zt-(zt-b)*t)))
        tubo(P,.027,algodao); toro((px,y,zt),.070,.026,algodao,40,8) if False else None; e=esfera((px,y-.055,zt),.034,algodao); e.scale=(.9,.8,2.0)
        for m in range(5): a=R(0,tau); tubo([Vector((px,y-.04,b+.06)),Vector((px+.03*cos(a),y-.05+.03*sin(a),b-R(.16,.26)))],.008,algodao)
    def cruz(P,r=.034):
        tubo(P,r,algodao)
    def nos(a,b,n):
        a=Vector(a);b=Vector(b); a,b=(b,a) if b.x<a.x else (a,b); d=(b-a).normalized()
        for i in range(n): p=a+(b-a)*(i+.5)/n; e=esfera(tuple(p),.050,algodao); e.scale=(1,.75,.72); e.rotation_euler=(0,-math.atan2(d.z,d.x)+.5,0)
    ly=y-.10
    for cx,cz,rr1,q in((0,.46,.50,13),(0,.46,.27,7)):
        L=[(cx,ly,cz+rr1),(cx+rr1,ly,cz),(cx,ly,cz-rr1),(cx-rr1,ly,cz)]
        for i in range(4): nos(L[i],L[(i+1)%4],q)
    lathe('conta',[(0,-.09),(.05,-.085),(.095,-.035),(.095,.035),(.05,.085),(0,.09)],madeira).location=(0,ly-.03,.46)
    nos((-.78,ly,.42),(0,ly,-.42),19); nos((0,ly,-.42),(.78,ly,.42),19); nos((-.78,ly,.26),(0,ly,-.58),19); nos((0,ly,-.58),(.78,ly,.26),19)
  elif nome=='sol':
    y=1.52; NR=36; x=M('vime'); n=x.noi(x.map((1,1,1)),5,5); vm=x.set(Base_Color=x.ramp(n.outputs[0],[(.3,rgb('a87738')),(.7,rgb('dcb271'))]),Roughness=.55,Normal=x.bump(n.outputs[0],.4,.02))
    for i in range(NR):
        a=i/NR*tau; l=(.98,.76,.88)[i%3]; V=[];F=[]; q=8
        for u,(rad,w) in enumerate([(.44,.040),(.62,.050),(l*.9,.030),(l,.004)]):
            for j in range(q): b=j/q*tau; V.append((cos(a)*rad-sin(a)*w*cos(b),y+w*.8*sin(b)+(.03 if i%2 else -.01),sin(a)*rad+cos(a)*w*cos(b)))
        for u in range(3):
            for j in range(q): F.append((u*q+j,u*q+(j+1)%q,(u+1)*q+(j+1)%q,(u+1)*q+j))
        malha('raio',V,F,latao if i%3==0 else vm)
    toro((0,y-.06,0),.50,.050,corda('9a6b32','deb878',140)); toro((0,y-.08,0),.43,.022,latao); x=M('espelho'); q=x.noi(x.map((.9,.9,.9)),1.6,2); g=x.n('ShaderNodeTexGradient',Vector=x.map((1.1,.7,1),rot=(0,0,.6))); es=x.set(Base_Color=x.ramp(soma(x,(g.outputs[0],1),(q.outputs[0],.35)),[(.0,rgb('b9c9cb')),(.30,rgb('dfe7e4')),(.42,rgb('fbfaf4')),(.50,rgb('d3dedd')),(.85,rgb('aebfc2'))]),Roughness=.12,Metallic=.25); d=lathe('esp',[(0,0),(.40,0),(.43,-.015)],es); d.rotation_euler=(pi/2,0,0); d.location=(0,y-.07,0)
  elif nome in('suculentas','livros','mudas'):
    z=-.62 if nome!='mudas' else -.84; box('prat',(0,1.275,z-.09),(3.0,.75,.18),madeira,.025); [box('mao',(q,1.36,z-.29),(.09,.52,.24),flat('ferro','1b1a19',.45),.01) for q in (-1.08,1.08)]
    if nome=='suculentas':
        x=M('azul'); n=x.noi(x.map((1,1,1)),4,5); az=x.set(Base_Color=x.ramp(n.outputs[0],[(.3,rgb('41668a')),(.7,rgb('6f94b4'))]),Roughness=.25,Coat_Weight=.4)
        pote(-1.0,1.25,z,.50,barro); roseta(-1.0,1.25,z+.50,1.05); pote(0,1.25,z,.46,az); cacto(0,1.25,z+.44,.98); pote(1.0,1.25,z,.50,louca); espadas(1.0,1.25,z+.44,.95)
    elif nome=='livros': livros(-1.45,1.27,z,1); copo(.18,1.24,z); pote(1.02,1.24,z,.50,louca); jib(1.02,1.24,z+.48,.30,.62,[(-2.1,5),(-1.2,8),(-.6,4)],18,.13)
    else:
        pr=[(0,0),(.22,0),(.25,.03),(.25,.42),(.22,.52),(.10,.66),(.085,.72),(.085,.90),(.105,.92),(.105,.95),(.075,.95),(.075,.72),(.09,.64),(.20,.52),(.232,.42),(.232,.04),(0,.03)]
        for px,k in((-1.0,1.0),(0,1.12),(1.0,.96)):
            vidro(pr,px,1.25,z,k); ag=lathe('vidro',[(0,.04),(.226,.04),(.226,.38),(0,.38)],VID[-1].data.materials[0]); ag.scale=(k,)*3; ag.location=(px,1.25,z); VID.append(ag); hz=z+.95*k
            for q in range(3): a=R(0,6); tubo([Vector((px,1.25,z+.55*k)),Vector((px+.05*cos(a),1.05,z+.3*k)),Vector((px+.12*cos(a),1.25+.05*sin(a),z+.08*k))],.006,flat('raiz','d9cda9'))
            if px==0:
                for s,h,t in((-1,.12,.55),(1,.26,.60),(-1,.46,.58),(1,.62,.50),(0,.70,.50)): p=Vector((px,1.25,hz)); b=Vector((px+s*.14,1.20,hz+h*.8)); tubo([Vector((px,1.25,z+.5*k)),p,b],.012,caule); folhao(b,(s*.8,-.35,.35 if s else 1),t,R(-.2,.2))
            else:
                m=folha; tubo([Vector((px,1.25,z+.4*k)),Vector((px,1.25,hz)),Vector((px+.05,1.23,hz+.75))],.014,caule); g=flat('al' ,'7f9f86' if px<0 else '5f8a4c',.5)
                for j in range(9 if px>0 else 7): s=1 if j%2 else -1; hh=hz+.03+j*(.085 if px>0 else .11); petala((px+.01*j*.5,1.24,hh),(0 if s>0 else pi)+R(-.35,.1)*s,R(.25,.6),R(.26,.34) if px>0 else R(.24,.30),.038 if px>0 else .115,g,.25)
                petala((px+.05,1.23,hz+.74),0,1.4,.30,.06,g,.25)
  elif nome=='cestos':
    pa=corda('a9803f','e2bf80',170); 
    def cesto(cx,cz,r,h1,f):
        dk=corda(h1,h1,170); n=int(r/.052); y0=PY-.10
        for i in range(n):
            q=.03+i*.052; t=q/r; y=y0-.28*r*t**2.4; V=[];F=[];mi=[]; ns=192; nr=8; rr0=.031
            for a in range(ns):
                an=a/ns*tau; w=1+.16*sin(a*pi/2*1.0+i*pi)
                for j in range(nr): u=j/nr*tau; V.append((cx+(q+rr0*w*cos(u))*cos(an),y+rr0*w*sin(u),cz+(q+rr0*w*cos(u))*sin(an)))
            for a in range(ns):
                for j in range(nr): F.append((a*nr+j,a*nr+(j+1)%nr,((a+1)%ns)*nr+(j+1)%nr,((a+1)%ns)*nr+j)); mi.append(1 if f(t,a/ns) else 0)
            o=malha('ces',V,F,pa); o.data.materials.append(dk)
            for p,m_ in zip(o.data.polygons,mi): p.material_index=m_
    cesto(-.62,.0,.86,'6d3f24',lambda t,a: t<.12 or .93<t or (.42<t<.80 and abs((a*14)%1-.5)*2<(t-.42)/.38))
    cesto(.78,.42,.60,'34666a',lambda t,a: .30<t<.40 or (.52<t<.86 and abs((a*10)%1-.5)*2>(t-.52)/.34) or t>.95)
    cesto(.76,-.66,.42,'b5613a',lambda t,a: t<.2 or ((a*9)%1<.5 and .45<t<.75) or t>.93)
  elif nome.startswith('papel'):
    x=M('pp'); n=x.noi(x.map((1,1,1)),14,6,.7); q=x.noi(x.map((1,1,1)),1.1,3); cc={'papel1':('f7eedc','fffaf0'),'papel2':('f4e0b4','fdeecb'),'papel3':('d9e6e4','ebf4f1')}[nome]; mt=x.set(Base_Color=x.ramp(n.outputs[0],[(.3,rgb(cc[0])),(.7,rgb(cc[1]))]),Roughness=.92,Normal=x.bump(soma(x,(n.outputs[0],.35),(q.outputs[0],2.2)),.55,.05)); V=[];F=[]; nx,nz=60,44; w,h=2.86,2.0
    ro={'papel1':2.2,'papel2':-2,'papel3':1.2}[nome]*pi/180
    for i in range(nz+1):
        for j in range(nx+1):
            u=j/nx*2-1; v=i/nz*2-1; b=(.30*max(0,-v)**2.6*(.65+.35*abs(u)**1.5)+.16*abs(u)**3*(.6-.4*v)); X=u*w/2; Z=v*h/2-.08; V.append((X*cos(ro)-Z*sin(ro),PY-.02-b-.012*sin(u*5+v*3)*(1-v)*.5,X*sin(ro)+Z*cos(ro)))
    for i in range(nz):
        for j in range(nx): b=i*(nx+1)+j; F.append((b,b+1,b+nx+2,b+nx+1))
    malha('papel',V,F,mt); x=M('fitac'); n=x.noi(x.map((3,1,30)),2,4); ft=x.set(Base_Color=x.ramp(n.outputs[0],[(.3,rgb('cfa75c')),(.7,rgb('e6c786'))]),Roughness=.6,Normal=x.bump(n.outputs[0],.5,.02)); V=[];F=[]
    for i in range(3):
        for j in range(25): u=j/24*2-1; X=u*.46; Z=(i-1)*.15+.90; V.append((X*cos(ro*2.2)-(Z-.9)*sin(ro*2.2)+.02,PY-.05-.008*sin(u*9),X*sin(ro*2.2)+(Z-.9)*cos(ro*2.2)+.9+(.012*((j*7)%3-1) if j in(0,24) else 0)))
    for i in range(2):
        for j in range(24): b=i*25+j; F.append((b,b+1,b+26,b+25))
    malha('fc',V,F,ft)
  elif nome in('vinil','resina','camadas','relevo'):
    # os diferenciais: plaquinhas como as de verdade, cantos redondos e lateral queimada pelo laser
    def pontos(w,h,r,n=14): return [(sx*(w/2-r)+r*cos(a0+pi/2*i/n),sz*(h/2-r)+r*sin(a0+pi/2*i/n)) for sx,sz,a0 in((1,1,0),(-1,1,pi/2),(-1,-1,pi),(1,-1,3*pi/2)) for i in range(n+1)]
    def solido(n,P,yf,t,mf,x0=0,z0=0,bev=.012):
        xs=[p[0] for p in P]; zs=[p[1] for p in P]; k=len(P); me=bpy.data.meshes.new(n)
        me.from_pydata([(x+x0,yf,z+z0) for x,z in P]+[(x+x0,yf+t,z+z0) for x,z in P],[],[tuple(range(k)),tuple(range(2*k-1,k-1,-1))]+[(i,i+k,(i+1)%k+k,(i+1)%k) for i in range(k)]); me.update(); o=obj(n,me,mf,False); me.materials.append(mdf)
        l=me.uv_layers.new()
        for f in me.polygons:
            f.material_index=0 if f.index==0 else 1
            for j in f.loop_indices: q=me.vertices[me.loops[j].vertex_index].co; l.data[j].uv=((q.x-x0-min(xs))/(max(xs)-min(xs)),(q.z-z0-min(zs))/(max(zs)-min(zs)))
        b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=3; b.limit_method='ANGLE'; return o
    def impressa(arq,ru=.5):
        x=M('imp'); im=x.n('ShaderNodeTexImage',Vector=x.tc.outputs['UV']); im.image=bpy.data.images.load(os.path.abspath(arq)); n=x.noi(x.map((1,1,1)),60,3); return x.set(Base_Color=im.outputs[0],Roughness=ru,Normal=x.bump(n.outputs[0],.12,.006))
    def cru(a,b,ru=.7):
        x=M('cru'); n=x.noi(x.map((1,1,1)),46,5,.75); q=x.noi(x.map((1,1,1)),1.6,4); return x.set(Base_Color=mistura(x,.45,x.ramp(n.outputs[0],[(.3,rgb(a)),(.7,rgb(b))]),x.ramp(q.outputs[0],[(.3,rgb(a)),(.7,rgb(b))])),Roughness=ru,Normal=x.bump(n.outputs[0],.3,.008))
    w,h=2.82,1.98
    if nome=='vinil':
        yf=PY-.20; solido('pl',pontos(w,h,.15),yf,.18,impressa('arte-vinil.png'))
        an=math.radians(38); nx_,nz_=cos(an),sin(an); s0=.80; R0=.15; V=[];F=[];SO=[]; a,b=150,106
        for i in range(b+1):
            for j in range(a+1):
                X=(j/a-.5)*(w-.05); Z=(i/b-.5)*(h-.05); s=X*nx_+Z*nz_; al=0
                if s>s0: tt=(s-s0)/R0; k=R0*(1+.05*tt); ds=k*sin(tt)-(s-s0); al=k*(1-cos(tt)); X+=ds*nx_; Z+=ds*nz_
                V.append((X,yf-.012-al,Z)); SO.append(.10 if s<=s0 else min(.62,.10+(s-s0)*1.6))
        # os cantos da película acompanham os da placa
        rc=.14; ok=lambda i,j:(lambda X,Z:not(X>(w-.05)/2-rc and Z>(h-.05)/2-rc and math.hypot(X-(w-.05)/2+rc,Z-(h-.05)/2+rc)>rc))(abs((j+.5)/a-.5)*(w-.05),abs((i+.5)/b-.5)*(h-.05))
        for i in range(b):
            for j in range(a):
                if ok(i,j): q=i*(a+1)+j; F.append((q,q+1,q+a+2,q+a+1))
        x=M('filme'); tb=x.n('ShaderNodeBsdfTransparent'); gl=x.n('ShaderNodeBsdfGlossy',Roughness=.13); df=x.n('ShaderNodeBsdfDiffuse',Color=(.95,.97,1,1)); m1=x.n('ShaderNodeMixShader'); m1.inputs[0].default_value=.35; x.t.links.new(gl.outputs[0],m1.inputs[1]); x.t.links.new(df.outputs[0],m1.inputs[2])
        lw=x.n('ShaderNodeLayerWeight',Blend=.42); rp=x.ramp(lw.outputs['Facing'],[(0,(.10,)*3),(.5,(.24,)*3),(1,(.92,)*3)]); m2=x.n('ShaderNodeMixShader'); x.t.links.new(rp,m2.inputs[0]); x.t.links.new(tb.outputs[0],m2.inputs[1]); x.t.links.new(m1.outputs[0],m2.inputs[2]); ou=next(q for q in x.t.nodes if q.type=='OUTPUT_MATERIAL'); x.t.links.new(m2.outputs[0],ou.inputs[0]); ob=malha('filme',V,F,x.m); at=ob.data.attributes.new('solta','FLOAT','POINT'); at.data.foreach_set('value',SO); aq=x.n('ShaderNodeAttribute',_attribute_name='solta'); mx=x.n('ShaderNodeMath',_operation='MAXIMUM'); x.t.links.new(rp,mx.inputs[0]); x.t.links.new(aq.outputs['Fac'],mx.inputs[1]); x.t.links.new(mx.outputs[0],m2.inputs[0])
    elif nome=='resina':
        yf=PY-.20; solido('pl',pontos(w,h,.15),yf,.18,impressa('mdf-real.png',.24))
        luz=M('luz').set(Base_Color=(1,1,1,1),Emission_Color=(1,1,1,1),Emission_Strength=1.6); x=M('agua'); x.set(Base_Color=(.80,.73,.64,1),Roughness=.02,IOR=1.33,Transmission_Weight=1); lp=x.n('ShaderNodeLightPath'); tb=x.n('ShaderNodeBsdfTransparent',Color=(.50,.45,.40,1)); ms=x.n('ShaderNodeMixShader'); x.t.links.new(lp.outputs['Is Shadow Ray'],ms.inputs[0]); x.t.links.new(x.b.outputs[0],ms.inputs[1]); x.t.links.new(tb.outputs[0],ms.inputs[2]); ou=next(q for q in x.t.nodes if q.type=='OUTPUT_MATERIAL'); x.t.links.new(ms.outputs[0],ou.inputs[0])
        def gota(X,Z,r,al=1,ac=.52):
            g=[(r*cos(pi/2*i/14)**.8 if i<14 else 0,r*ac*sin(pi/2*i/14)) for i in range(15)]; o=lathe('gota',[(0,-.02),(r,-.02)]+g,x.m,48); o.rotation_euler=(pi/2,0,0); o.location=(X,yf,Z); o.scale=(1,al,1); bl=lathe('luz',[(0,.012),(.8,.008),(1,0)],luz,24); bl.rotation_euler=(pi/2,0,0); bl.scale=(r*.17,r*.12,1); bl.location=(X-r*.38,yf-r*ac*.98,Z+r*.42*al)
        # as grandes na borda, para o texto do meio ficar livre
        for X,Z,r,al in[(1.06,.64,.200,1.12),(.72,.82,.080,1),(1.24,.36,.070,1.1),(-1.12,-.62,.185,1.1),(-.86,-.80,.070,1),(-1.26,-.36,.060,1),(1.02,-.72,.135,1.15),(1.26,-.52,.050,1),(-1.12,.72,.110,1.05),(-.92,.84,.045,1),(.30,.86,.050,1),(-.30,-.85,.055,1),(.42,-.80,.085,1.05),(-1.28,.42,.040,1),(.68,-.88,.04,1)]: gota(X,Z,r,al)
    elif nome=='camadas':
        # fundo, miolo e frente em degrau: dá para contar as três
        a,b=2.36,1.56; solido('verso',pontos(a,b,.13),PY-.12,.10,cru('8a5a36','a87449'),.23,-.21); solido('miolo',pontos(a,b,.13),PY-.30,.10,cru('c99a62','dcb584'),0,0); solido('frente',pontos(a,b,.13),PY-.48,.10,impressa('arte-camadas.png'),-.23,.21)
    else:
        yf=PY-.20; solido('pl',pontos(w,h,.15),yf,.18,impressa('arte-relevo.png'))
        x=M('ouro'); mr=x.n('ShaderNodeMapRange'); se=x.n('ShaderNodeSeparateXYZ',Vector=x.map((1,1,1),rot=(0,math.radians(38),0))); x.t.links.new(se.outputs[2],mr.inputs[0]); mr.inputs[1].default_value=-.5; mr.inputs[2].default_value=1.1; ouro=x.set(Base_Color=x.ramp(mr.outputs[0],[(0,rgb('b27a22')),(.3,rgb('f0c25c')),(.46,rgb('fff0b8')),(.6,rgb('e6ae45')),(.8,rgb('c8902f')),(1,rgb('f8dc8c'))]),Roughness=.3,Metallic=.35)
        # crescente dourado, afastado da placa por um calço
        r1,r2,dx=.52,.44,.25; ca=(dx*dx+r1*r1-r2*r2)/(2*dx*r1); t1=math.acos(ca); t2=math.acos((r1*cos(t1)-dx)/r2); n=70
        P=[(r1*cos(t1+(tau-2*t1)*i/n),r1*sin(t1+(tau-2*t1)*i/n)) for i in range(n+1)]+[(dx+r2*cos(tau-t2-(tau-2*t2)*i/n),r2*sin(tau-t2-(tau-2*t2)*i/n)) for i in range(1,n)]
        g=math.radians(32); P=[(X*cos(g)-Z*sin(g),X*sin(g)+Z*cos(g)) for X,Z in P]; o=solido('lua',P,yf-.26,.07,ouro,.80,.20,.016); o.data.materials[1]=metal('b5802c',.3); box('calco',(.55,yf-.10,.10),(.12,.20,.12),mdf,.01)
  elif nome=='caixa':
    x=M('cart'); n=x.noi(x.map((1,1,1)),70,3); q=x.noi(x.map((1,1,1)),2,4); ind=x.set(Base_Color=mistura(x,.5,rgb('2f2168'),x.ramp(q.outputs[0],[(.3,rgb('261a55')),(.7,rgb('40307f'))])),Roughness=.55,Normal=x.bump(n.outputs[0],.25,.006)); w,h=2.86,2.02; box('cx',(0,PY-.24,-.0),(w-.05,.44,h-.05),ind,.02); box('tp',(0,PY-.44,0),(w,.18,h),ind,.02)
    x=M('ft'); a=x.noi(x.map((120,1,1)),1,3); f1=x.set(Base_Color=x.ramp(a.outputs[0],[(.3,rgb('b9822f')),(.7,rgb('e2b660'))]),Roughness=.32,Sheen_Weight=.3,Normal=x.bump(a.outputs[0],.2,.006),Metallic=.25); x=M('ft2'); a=x.noi(x.map((1,1,120)),1,3); f2=x.set(Base_Color=x.ramp(a.outputs[0],[(.3,rgb('b9822f')),(.7,rgb('e2b660'))]),Roughness=.32,Sheen_Weight=.3,Normal=x.bump(a.outputs[0],.2,.006),Metallic=.25)
    box('f1',(-w/2+.50,PY-.44,0),(.22,.196,h+.012),f1,.006); box('f2',(0,PY-.44,-h/2+.40),(w+.012,.200,.22),f2,.006)
# parede lisa e neutra: a textura e a cor vêm da página
box('parede',(0,1.75,0),(40,.2,40),parede if nome=='muro' else wm,.01)
D=Vector((.62,.72,-.50)).normalized(); su=bpy.data.lights.new('sol','SUN'); su.energy=4.3; su.angle=math.radians(4.5); su.color=(1,.92,.81); so=bpy.data.objects.new('solz',su); col.objects.link(so); so.rotation_euler=D.to_track_quat('-Z','Y').to_euler()
ar=bpy.data.lights.new('ceu','AREA'); ar.energy=300; ar.size=5; ar.color=(.88,.93,1); ao=bpy.data.objects.new('ceu',ar); col.objects.link(ao); ao.location=(-6,-6,5.5); ao.rotation_euler=(Vector((0,0,0))-ao.location).to_track_quat('-Z','Y').to_euler()
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; bg=next(n for n in w.node_tree.nodes if n.type=='BACKGROUND'); bg.inputs[0].default_value=(1,.96,.91,1); bg.inputs[1].default_value=.45
ME,MD,MC,MB=.06,.20,.05,.22; dist=17; el=math.radians(7 if FW>FH else 3); c0=Vector((0,1.2,0)); olha(c0+Vector((0,-cos(el)*dist,sin(el)*dist)),c0); H=N0; TW,TH=FW*(1+ME+MD),FH*(1+MC+MB); W=round(N0*TW/TH); cd.sensor_fit='HORIZONTAL'; cd.sensor_width=36; cd.lens=36*dist/TW; cd.shift_x=FW*(MD-ME)/2/TW; cd.shift_y=-FH*(MB-MC)/2/TW

if nome=='muro': W=H=N0; cd.type='ORTHO'; cd.ortho_scale=4.6; cd.shift_x=cd.shift_y=0; olha(Vector((0,-10,0)),Vector((0,1.65,0)))
S.render.engine='CYCLES'; C=S.cycles; C.samples=SMP0; C.use_denoising=True; C.use_adaptive_sampling=True; C.adaptive_threshold=.03; C.max_bounces=6; C.transparent_max_bounces=16; C.device='CPU'
S.render.resolution_x=W; S.render.resolution_y=H; S.view_settings.view_transform='Khronos PBR Neutral'; S.render.image_settings.file_format='PNG'; S.render.image_settings.color_mode='RGB'; S.render.dither_intensity=0; S.render.filepath=os.path.abspath(OUT0)
if EXX=='mascara':
    def chapa(v):
        m=bpy.data.materials.new('k'); m.use_nodes=True; t=m.node_tree; t.nodes.clear(); e=t.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value=(v,v,v,1); u=t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(e.outputs[0],u.inputs[0]); return m
    br,pt=chapa(0),chapa(1)
    for o in VID: o.hide_render=True
    for o in col.objects:
        if o.type=='LIGHT': o.hide_render=True
        elif hasattr(o.data,'materials'):
            k=br if o.name.startswith('parede') else pt
            if len(o.data.materials)==0: o.data.materials.append(k)
            for i in range(len(o.data.materials)): o.data.materials[i]=k
    bg.inputs[1].default_value=0; C.use_denoising=False; C.use_adaptive_sampling=False; C.max_bounces=0; S.view_settings.view_transform='Raw'
bpy.ops.render.render(write_still=True)
