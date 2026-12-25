import json,os,cv2,numpy as np
from PIL import Image
from junta import faz
A=[v for v in range(-64,65,2) if v%4==0 or abs(v)>=42]; F={v:faz(v) for v in A}; ys=[np.where((F[v][...,3]>.02).any(1))[0] for v in A]; y0=max(0,min(y.min() for y in ys)-4); y0-=y0%2
O='../../site/giro/'; os.makedirs(O,exist_ok=True); T=0
for v in A:
    q=(F[v][y0:]*255).round().astype(np.uint8); n=O+('e' if v<0 else 'd')+str(abs(v))+'.webp'
    Image.fromarray(np.dstack([q[...,2::-1],q[...,3]]),'RGBA').save(n,quality=70,alpha_quality=80,method=6); T+=os.path.getsize(n)
Tp=0
for v in A:
    p=cv2.imread('giro/p%+03d.png'%v,0); p=cv2.dilate(p,np.ones((3,3),np.uint8))[y0:]; n=O+'p-'+('e' if v<0 else 'd')+str(abs(v))+'.webp'; Image.fromarray(p).convert('RGB').save(n,quality=88,method=6); Tp+=os.path.getsize(n)
print('profundidade',Tp//1024,'KB'); json.dump(dict(max=64,y=round(y0/1000,4),h=round(1-y0/1000,4)),open('../giro.json','w')); print(len(A),'fotos',T//1024,'KB corte',y0)
