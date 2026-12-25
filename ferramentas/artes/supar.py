# suporte de parede do vídeo: MDF 34 x 53 x 6 mm, topo arredondado, gravação e furo do parafuso
import numpy as np,cv2
from PIL import Image,ImageDraw,ImageFont,ImageFilter
S=1000; W,H=int(.70*S),int(.90*S); K=S
ox,oy=.35,.42   # centro do suporte na figura
def forma(k=0):
    m=Image.new('L',(W,H)); d=ImageDraw.Draw(m); w,h,ar=.34/2+k,.53/2+k,.042; P=[]
    for i in range(41): x=-w+2*w*i/40; P.append((x,-h+ar*(x/w)**2))
    r=.028
    for c,a0 in(((w-r,h-r),0),((-w+r,h-r),90)):
        for i in range(9): t=np.radians(a0+i*11.25); P.append((c[0]+r*np.cos(t),c[1]+r*np.sin(t)))
    d.polygon([((x+ox)*S,(y+oy)*S) for x,y in P],fill=255); return m
F=np.asarray(forma()).astype(np.float32)/255
# sombra na parede: o vulto da peça arrastado na direção do sol (6 mm)
so=np.zeros((H,W),np.float32)
for i in range(30):
    t=(i+1)/30; so=np.maximum(so,cv2.warpAffine(F,np.float32([[1,0,.056*S*t],[0,1,.044*S*t]]),(W,H)))
so=cv2.GaussianBlur(so,(0,0),.007*S)*.50; co=cv2.GaussianBlur(np.asarray(forma(.006)).astype(np.float32)/255,(0,0),.012*S)*.28; so=np.maximum(so,co)
# MDF: o próprio verso fotografado, num pedaço sem gravação
v=Image.open('../site/verso.webp').convert('RGB'); a,b=v.size; t=np.asarray(v.crop((int(a*.12),int(b*.64),int(a*.12+a*.70/1.48),int(b*.64+b*.62/2.1))).resize((W,H),Image.LANCZOS)).astype(np.float32)
t=t/cv2.GaussianBlur(t,(0,0),60)*np.float32([176,134,88])
f=cv2.GaussianBlur(np.random.default_rng(1).normal(0,1,(H,W)).astype(np.float32),(0,0),2.2); t*=1+f[...,None]*.10
dist=cv2.distanceTransform((F>.5).astype(np.uint8),2,5)/S
t*=(1-.55*np.exp(-dist/.0045)-.16*np.exp(-dist/.022))[...,None]   # borda queimada do laser
# gravação
g=Image.new('L',(W,H)); d=ImageDraw.Draw(g); X=lambda x,y:((x+ox)*S,(y+oy)*S); lw=int(.0085*S)
d.line([X(-.030,-.150),X(0,-.178),X(.030,-.150)],fill=255,width=lw,joint='curve')
import subprocess,glob
fo=glob.glob('fig600.ttf')
ft=ImageFont.truetype('fig600.ttf',int(.062*S))
for s,y in(('suporte',-.092),('parede',-.034)): d.text(X(0,y),s,font=ft,fill=255,anchor='mm')
G=np.asarray(g.filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32)/255; hal=cv2.GaussianBlur(G,(0,0),.008*S)
t=t*(1-.80*G[...,None])*(1-.30*hal[...,None])
yy,xx=np.mgrid[0:H,0:W].astype(np.float32); hx,hy=X(0,.075); R=np.hypot(xx-hx,yy-hy)/S
furo=np.clip((.040-R)*S/2,0,1); bor=np.exp(-np.abs(R-.040)/.006)*.5
metal=np.clip((.024-np.hypot(xx-hx+.004*S,yy-hy+.004*S)/S)*S/2,0,1)
c=np.float32([26,15,8])*np.ones_like(t); c=c*(1-metal[...,None])+np.float32([88,84,78])*metal[...,None]
z=np.clip((.0045-np.abs((xx-hx)+(yy-hy)*.3+4)/S)*S/3,0,1)*metal; c*=(1-.7*z)[...,None]
t=t*(1-bor*(1-furo))[...,None]; t=t*(1-furo[...,None])+c*furo[...,None]
# luz entrando da esquerda de cima: fio claro na quina
hl=np.clip(F-cv2.warpAffine(F,np.float32([[1,0,3],[0,1,3]]),(W,H)),0,1); t+=hl[...,None]*34
A=F+so*(1-F); rgb=(t*F[...,None]+np.float32([40,22,10])*(so*(1-F))[...,None])/np.maximum(A,1e-4)[...,None]
im=Image.fromarray(np.dstack([np.clip(rgb,0,255),A*255]).astype(np.uint8),'RGBA').resize((W//2,H//2),Image.LANCZOS); im.save('../site/sup-p.webp',quality=88,method=6)
p=Image.new('RGBA',im.size,(218,226,220,255)); p.alpha_composite(im); p.convert('RGB').resize((W,H)).save('quadros/sp.png')
