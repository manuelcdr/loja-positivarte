import cv2,numpy as np,subprocess,re,os,json
O='/home/claude/site/cena/'
W=lambda n,i,q=80:cv2.imwrite(O+n+'.webp',i,[cv2.IMWRITE_WEBP_QUALITY,q])
for k in ('mesa','parede'):
    i=cv2.imread(f'n/{k}.png'); N=i.shape[0]; r=np.minimum(np.arange(N),np.arange(N)[::-1])/(N*.07); r=np.clip(r,0,1); r=r*r*(3-2*r); a=np.minimum.outer(r,r)
    W(k,np.dstack([i,(a*255).astype(np.uint8)]),82); W(k+'-e',cv2.imread(f'n/{k}-e.png'),78); W(k+'-l',cv2.imread(f'n/{k}-l.png'),80)
W('kit',cv2.imread('n/kit.png'),80)
P={l.split()[1]:np.float32(eval(re.search(r"\[.*?\)\]",l)[0])) for l in open('pts2.txt')}
for k in ['mesa-p','parede-p','mesa-h','parede-h']:
    m=cv2.imread(f'n/m-{k}.png'); N=m.shape[0]; q=P[k].copy(); q[:,1]=1-q[:,1]; q*=N; w,h=(640,908) if k[-1]=='p' else (908,640); c=q.mean(0); q=c+(q-c)*.985
    r=cv2.warpPerspective(m,cv2.getPerspectiveTransform(q.astype(np.float32),np.float32([[0,0],[w,0],[w,h],[0,h]])),(w,h),flags=cv2.INTER_AREA)
    L=cv2.cvtColor(r,cv2.COLOR_BGR2GRAY).astype(np.float32); L=np.clip(L/np.percentile(L,85),.7,1); print(k,L.min(),L.mean()); W('luz-'+k,cv2.resize((L*255).astype(np.uint8),(w*3//4,h*3//4),interpolation=cv2.INTER_AREA),80)
for f in os.listdir(O):
    if re.match(r'parede-[ph](-e)?\.webp',f): os.remove(O+f)
print(sorted((f,os.path.getsize(O+f)//1024) for f in os.listdir(O)))
