import json,os,cv2,numpy as np
from PIL import Image
from junta import faz
N=1500; A=[v for v in range(-64,65,2) if v%4==0 or abs(v)>=42]; F={v:faz(v,N,'gkit') for v in A}; a=np.max([F[v][...,3] for v in A],0)>.02
ys=np.where(a.any(1))[0]; xs=np.where(a.any(0))[0]; y0,y1,x0,x1=[int(q)//2*2 for q in(ys.min()-6,ys.max()+8,xs.min()-6,xs.max()+8)]; O='../../site/girok/'; os.makedirs(O,exist_ok=True); T=Tp=0
for v in A:
    n=('e' if v<0 else 'd')+str(abs(v))+'.webp'; q=(F[v][y0:y1,x0:x1]*255).round().astype(np.uint8)
    Image.fromarray(np.dstack([q[...,2::-1],q[...,3]]),'RGBA').save(O+n,quality=72,alpha_quality=80,method=6); T+=os.path.getsize(O+n)
    p=cv2.dilate(cv2.imread('gkit/p%+03d.png'%v,0),np.ones((3,3),np.uint8))[y0:y1,x0:x1]; Image.fromarray(p).convert('RGB').save(O+'p-'+n,quality=88,method=6); Tp+=os.path.getsize(O+'p-'+n)
j=json.load(open('../giro.json')); j=j.get('p',j); R=lambda *k:[round(z/N,5) for z in k]
json.dump(dict(p=j,k=dict(max=64,c=R(x0,y0,x1-x0,y1-y0))),open('../giro2.json','w')); print('fotos',T//1024,'KB profundidade',Tp//1024,'KB recorte',x1-x0,y1-y0)
