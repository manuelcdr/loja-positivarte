# parede neutra (sem cor própria) + recorte: a cor da categoria é aplicada na página
import cv2,numpy as np,os
O='/home/claude/site/cena/'; NEU=np.float32([192,222,243]); G=240/NEU; R=[]
for n in ['mesa','mesa-e','mesa-l','parede','parede-e','parede-l','kit','kit-v']:
    i=cv2.imread(f'n/{n}.png').astype(np.float32); N=i.shape[0]; b=n.replace('-e','')
    m=np.ones((N,N),np.float32) if n=='kit-v' else cv2.resize(cv2.imread(f'n/k-{b}.png',0),(N,N),interpolation=cv2.INTER_AREA).astype(np.float32)/255
    o=i*(1+(G-1)*m[...,None]); print(n,'estouro %.3f%%'%((o>255).mean()*100)); o=np.clip(o,0,255).round().astype(np.uint8)
    cv2.imwrite(O+n+'.webp',o,[cv2.IMWRITE_WEBP_QUALITY,90 if n=='kit-v' else 88 if n=='kit' else 82])
    if n in('mesa','mesa-l','parede','parede-l','kit'):
        k=(np.clip((m*255-6)/243,0,1)*255).round().astype(np.uint8); cv2.imwrite(O+'m-'+n+'.webp',np.dstack([np.full((N,N,3),255,np.uint8),k]),[cv2.IMWRITE_WEBP_QUALITY,80]); q=cv2.imread(O+'m-'+n+'.webp',-1); pass
        j=i.copy(); j[m>.5]*=[1,.6,.6]; R.append(cv2.resize(np.uint8(j),(400,400)))
cv2.imwrite('masc.jpg',np.hstack(R)); print([(f,os.path.getsize(O+f)//1024) for f in sorted(os.listdir(O)) if f[:2]=='m-' or f[:3] in('mes','par','kit')])
