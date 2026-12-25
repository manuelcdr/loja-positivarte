# junta recorte + sombra numa imagem só, com transparência
import cv2,numpy as np,json,sys,os,glob
def faz(v,N=1000,D='giro'):
    t='%+03d'%v; c=json.load(open(f'{D}/c{t}.json')); h=cv2.imread(f'{D}/h{t}.png',-1).astype(np.float32)/255; s,b=[cv2.imread(f'{D}/{q}{t}.png').astype(np.float32) for q in 'sb']; M=s.shape[0]
    x0,x1,y0,y1=c['s']; val=np.zeros((M,M),np.float32); val[0 if y1>=1 else int((1-y1)*M)+3:M if y0<=0 else int((1-y0)*M)-3,0 if x0<=0 else int(x0*M)+3:M if x1>=1 else int(x1*M)-3]=1
    r=np.where(val[...,None]>0,cv2.GaussianBlur(s,(0,0),.8)/np.maximum(cv2.GaussianBlur(b,(0,0),1.2),4),1); r=np.clip(r,0,1)
    r=1-np.clip((1-r)-.012,0,1)/.988                       # tira o chiado da parede limpa
    m=cv2.GaussianBlur((r.min(2)<.985).astype(np.float32),(0,0),5); r=1-(1-r)*np.clip(m*2.2,0,1)[...,None]
    r=cv2.resize(r,(N,N),interpolation=cv2.INTER_CUBIC).clip(0,1)
    w=np.float32([215,215,212])/255; a=1-r.max(2)*.35-r.min(2)*.65; pr=np.clip(w*r-w*(1-a[...,None]),0,None)       # sombra levemente fria, como na foto
    ah=h[...,3:]; pm=h[...,:3]*ah; A=ah[...,0]+(1-ah[...,0])*a; P=pm+(1-ah)*pr
    return np.dstack([np.where(A[...,None]>1e-3,P/np.maximum(A,1e-3)[...,None],0).clip(0,1),A])
if __name__=='__main__':
    R=[]; mu=np.float32([218,226,214])
    for v in [int(q) for q in sys.argv[1].split(',')]:
        q=faz(v); R.append(q[...,:3]*q[...,3:]*255+mu*(1-q[...,3:]))
    f=cv2.imread('../../site/cena/parede-l.webp').astype(np.float32); R.append(cv2.resize(f,(1000,1000),interpolation=cv2.INTER_AREA))
    cv2.imwrite('giro/v.jpg',np.vstack([np.hstack(R[:2]),np.hstack(R[2:4])]))
