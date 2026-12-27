# separa objeto e sombra da parede: vira imagem transparente que funciona sobre qualquer cor
import cv2,numpy as np,os
O='/home/claude/site/cena/'; tot=0
for n in 'vinil resina camadas relevo papel1 papel2 papel3 caixa cestos sol livros suculentas mudas filtro macrame avenca jiboia'.split():
    I=cv2.imread(f'en/{n}.png').astype(np.float32); h,w=I.shape[:2]; m=1-cv2.imread(f'en/k-{n}.png',0).astype(np.float32)/255 if False else cv2.imread(f'en/k-{n}.png',0).astype(np.float32)/255
    V=cv2.imread(f"en/v-{720 if h==720 else 440}.png").astype(np.float32); V=cv2.GaussianBlur(V,(0,0),6); 
    def fundo(X): # menor transparência que explica a diferença para a parede limpa
        esc=np.clip((V-X)/V,0,1).max(2); cl=np.clip((X-V)/(255-V+1e-3),0,1).max(2); a=np.maximum(esc,cl); return a
    solto=m<.004; a=fundo(I); a[~solto]=0
    # continua a sombra por baixo da borda do objeto
    k=solto.astype(np.float32); am=a*k; r=am.copy(); ks=k.copy()
    for s in (1.5,4,12): b=cv2.GaussianBlur(am,(0,0),s); kb=cv2.GaussianBlur(k,(0,0),s); f=(ks<.5)&(kb>.02); r[f]=(b/np.maximum(kb,1e-4))[f]; ks[f]=1
    a=np.where(solto,a,r); A=1-(1-m)*(1-a); P=I-(1-A)[...,None]*V
    # some perto do limite da imagem, só na sombra
    e=np.ones((h,w),np.float32); d=int(.07*w); g=np.clip(np.arange(w)/d,0,1); gy=np.clip(np.arange(h)/d,0,1); e=np.minimum(np.minimum(g,g[::-1])[None],np.minimum(gy,gy[::-1])[:,None]); e=e*e*(3-2*e); e=np.maximum(e,m)
    ruido=np.clip((A-.012)/.02,0,1); e=e*np.maximum(ruido,m); c=np.clip(P/np.maximum(A,1e-3)[...,None],0,255); A=np.clip(A*e,0,1)
    out=np.dstack([c,A*255]).round().astype(np.uint8); out[A<.004]=0
    cv2.imwrite(O+f'enf-{n}.webp',out,[cv2.IMWRITE_WEBP_QUALITY,84]); s=os.path.getsize(O+f'enf-{n}.webp')//1024; tot+=s; print(n,w,h,s,'KB')
# textura da parede que se repete sem emenda, só com o relevo (escurece ou clareia a cor de baixo)
i=cv2.imread('en/muro.png').astype(np.float32).mean(2); N=i.shape[0]; i=i/cv2.GaussianBlur(i,(0,0),110,borderType=cv2.BORDER_REFLECT)
b=140; T=N-b; t=np.linspace(0,1,b); w0=np.sqrt(1-t); w1=np.sqrt(t); i-=1
x=i[:,:T].copy(); x[:,:b]=i[:,:b]*w1+i[:,T:]*w0; y=x[:T].copy(); y[:b]=x[:b]*w1[:,None]+x[T:]*w0[:,None]; print('relevo',y.std(),np.abs(y).max())
z=cv2.resize(y,(880,880),interpolation=cv2.INTER_AREA); z=np.clip(246*(1+z*1.35),0,255)
cv2.imwrite(O+'muro.webp',np.dstack([z*.985,z*.995,z]).round().astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,72]); print('muro',T,os.path.getsize(O+'muro.webp')//1024,'KB','total enf',tot)
