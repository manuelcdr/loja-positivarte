import cv2,numpy as np,re,json,os
O='/home/claude/site/cena/'; P={}
for l in open('pts.txt'):
    m=re.match(r"PTS (\S+) (\[.*?\)\]) centro (\(.*?\)) base",l)
    if m: P[m[1]]=(np.float32(eval(m[2])),eval(m[3]))
web=lambda n,i,q=80:cv2.imwrite(O+n+'.webp',i,[cv2.IMWRITE_WEBP_QUALITY,q])
C={}
for k in ['mesa-p','mesa-h','parede-p','parede-h','caixa','kit']:
    f=cv2.imread(f'f-{k}.png').astype(np.float32); N=f.shape[0]
    if k in P:
        q=P[k][0].copy(); q[:,1]=1-q[:,1]; q*=N; C[k]=[P[k][1][0],round(1-P[k][1][1],4)]
        g=1 if k!='caixa' else 0
        if k[0]!='m':
            s=cv2.imread(f's-{k}.png').astype(np.float32); c=q.mean(0); mk=np.zeros((N,N),np.float32); cv2.fillConvexPoly(mk,(c+(q-c)*(1.012 if g else .97)).astype(np.int32),1); mk=cv2.GaussianBlur(mk,(0,0),5 if g else 9)[...,None]; f=f*(1-mk)+s*(.82 if g else .93)*mk
        m=cv2.imread(f'm-{k}.png'); q=q*(m.shape[0]/N); w,h=(640,908) if not k.endswith('-h') else (908,640); c=q.mean(0); qq=c+(q-c)*.985
        r=cv2.warpPerspective(m,cv2.getPerspectiveTransform(qq.astype(np.float32),np.float32([[0,0],[w,0],[w,h],[0,h]])),(w,h),flags=cv2.INTER_AREA)
        L=cv2.cvtColor(r,cv2.COLOR_BGR2GRAY).astype(np.float32); L=np.clip(L/np.percentile(L,88),.60,1); L=1-(1-L)*.8; web('luz-'+k,cv2.resize((L*255).astype(np.uint8),(w*3//4,h*3//4),interpolation=cv2.INTER_AREA),78)
    web(k,np.clip(f,0,255).astype(np.uint8),80)
for h in 'ph': cv2.imwrite(O+f'tampa-{h}.webp',cv2.imread(f'f-tampa-{h}.png',-1),[cv2.IMWRITE_WEBP_QUALITY,84])
rng=np.random.default_rng(3); a=rng.random((400,400)).astype(np.float32); a=np.where(a>.90,(a-.90)*10,0)*rng.random((400,400)); a=cv2.GaussianBlur(np.tile(a,(3,3)),(0,0),.6)[400:800,400:800]; a=np.clip(a*330,0,150)
t=np.full((400,400,4),255,np.uint8); t[...,3]=a; cv2.imwrite(O+'perola.webp',t,[cv2.IMWRITE_WEBP_QUALITY,60])
json.dump(C,open('../cen.json','w')); print(C); os.system('du -ck '+O+'*')
