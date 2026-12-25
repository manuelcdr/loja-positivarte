import cv2,numpy as np,json,os,sys
from playwright.sync_api import sync_playwright
A='../site/artes/'; REL={}; PV=[]
def salva(id_,nome,m,base,W,H,orig=None):
    """m = recorte em alta (0..1, múltiplo k de W x H); base = arte sem o detalhe"""
    k=m.shape[1]/W; b=(m>.5).astype(np.uint8); n,l,s,_=cv2.connectedComponentsWithStats(b)
    if n>2: # só o pedaço principal (e o que tiver mais de 12% dele)
        mx=s[1:,4].max(); keep=[q for q in range(1,n) if s[q][4]>.12*mx]; mk=cv2.dilate(np.isin(l,keep).astype(np.uint8),np.ones((3,3),np.uint8)); m=m*mk; b=(m>.5).astype(np.uint8)
    pc=cv2.connectedComponents(b)[0]-1
    ys,xs=np.where(m>.02); p=int(3*k); x0,x1,y0,y1=max(0,xs.min()-p),min(m.shape[1],xs.max()+p+1),max(0,ys.min()-p),min(m.shape[0],ys.max()+p+1); r=m[y0:y1,x0:x1]
    f=min(1,860/max(r.shape)); rr=cv2.resize(r,None,fx=f,fy=f,interpolation=cv2.INTER_AREA) if f<1 else r
    cv2.imwrite(A+id_+'-m.webp',np.dstack([np.zeros(rr.shape+(3,),np.uint8),(rr*255).round().astype(np.uint8)]),[cv2.IMWRITE_WEBP_QUALITY,80])
    cv2.imwrite(A+id_+'-b.webp',base,[cv2.IMWRITE_WEBP_QUALITY,86])
    # sombras em baixa (são borradas mesmo)
    M=cv2.resize(m,(W,H),interpolation=cv2.INTER_AREA); q=60; S=cv2.copyMakeBorder(M.astype(np.float32),q,q,q,q,cv2.BORDER_CONSTANT); X0,X1,Y0,Y1=int(x0/k),int(np.ceil(x1/k)),int(y0/k),int(np.ceil(y1/k)); S=S[Y0:Y1+2*q,X0:X1+2*q]
    for nm,sg,al in(('s',4.2,.50),('a',17,.34)):
        v=cv2.resize(cv2.GaussianBlur(S,(0,0),sg),None,fx=.4,fy=.4,interpolation=cv2.INTER_AREA); cv2.imwrite(A+f'{id_}-{nm}.webp',np.dstack([np.full(v.shape,c,np.uint8) for c in(8,24,44)]+[(v*al*255).round().astype(np.uint8)]),[cv2.IMWRITE_WEBP_QUALITY,70])
    R=lambda a,t:round(float(a)/t*100,2); KW,KH=W*k,H*k
    # fatias: colunas do recorte que juntas cobrem toda a altura vista de perfil
    C=[]
    for x in range(xs.min(),xs.max()+1,max(1,int(2*k))):
        d=np.diff(np.concatenate([[0],b[:,x],[0]])); 
        for a,z in zip(np.where(d==1)[0],np.where(d==-1)[0]):
            if z-a>1.2*k: C.append((x,a,z))
    fal=b.any(1).copy(); f_=[]
    while len(f_)<26 and fal.any():
        c=max(C,key=lambda c:fal[c[1]:c[2]].sum()); g=fal[c[1]:c[2]].sum()
        if g<(2.5 if len(f_)<9 else 1.2)*k: break
        f_.append(c); fal[c[1]:c[2]]=False
    passo=max(3.4*KW/(148 if W<H else 210),(xs.max()-xs.min())/26); cheio=len(C)and np.mean([z-a for _,a,z in C])>.45*(ys.max()-ys.min())
    if cheio: passo*=2.2
    f0=list(f_)
    while True:
        f_=list(f0)
        for xx in np.arange(xs.min()+passo*.4,xs.max(),passo): # uma a cada poucos milímetros, porque a câmera olha de cima
            x_=min({c[0] for c in C},key=lambda c:abs(c-xx)); f_+=[c for c in C if c[0]==x_ and c not in f_]
        if len(f_)<=30: break
        passo*=1.15
    # calços: onde o recorte é mais largo
    D=cv2.distanceTransform(np.pad(b,1),cv2.DIST_L2,5)[1:-1,1:-1]; mm=KW/(148 if W<H else 210); ca=[]; Dt=D.copy(); yy,xx=np.mgrid[:b.shape[0],:b.shape[1]]
    # calços de acrílico: perto do centro do detalhe e longe da borda, para quase não aparecerem
    nc,lc=cv2.connectedComponents(b)
    for co in range(1,nc):
        G=lc==co; Y,X=np.where(G); X=X[::7]; Y=Y[::7]; d_=D[Y,X]; g0=np.array([X.mean(),Y.mean()]); P=np.stack([X,Y],1).astype(np.float32); hull=cv2.contourArea(cv2.convexHull(P)); solido=G.sum()/max(hull,1)
        ev,ax=np.linalg.eigh(np.cov((P-g0).T)); t=(P-g0)@ax[:,1]; ext=t.max()-t.min(); n_=1 if (solido>.82 and d_.max()>9*mm) or ext<48*mm else 2 if ext<125*mm else 3
        lim=np.linspace(t.min(),t.max(),n_+1)
        for qq in range(n_):
            w_=(t>=lim[qq])&(t<=lim[qq+1]); Pw,dw=P[w_],d_[w_]; c0=Pw.mean(0); bom=dw>=min(9*mm,.72*dw.max()); custo=np.hypot(*(Pw-c0).T)+(.6*np.hypot(*(Pw-g0).T) if n_>1 else 0)-.8*np.minimum(dw,9*mm); custo[~bom]=1e9; k_=custo.argmin()
            ca.append([R(Pw[k_][0],KW),R(Pw[k_][1],KH),R(min(dw[k_],(12 if n_==1 and solido>.82 else 9)*mm),KW)])
    REL[id_]={'n':nome,'f':[[round(100*x/KW,1),round(100*a/KH,1),round(100*(z-a)/KH,1)] for x,a,z in f_],'c':ca,'box':[R(x0,KW),R(y0,KH),R(x1-x0,KW),R(y1-y0,KH)],'sb':[R(X0-q,W),R(Y0-q,H),R(X1-X0+2*q,W),R(Y1-Y0+2*q,H)]}
    o=cv2.imread(A+id_+'.webp') if orig is None else orig; M3=M[...,None]; det=np.uint8(o*M3+np.array([200,60,200])*(1-M3)); t=np.hstack([cv2.resize(z,(int(420*W/H),420) if len(PV)>=44 else (int(230*W/H),230),interpolation=cv2.INTER_AREA) for z in(base,det)]); cv2.putText(t,f'{id_} {pc}p {len(f_)}f {len(ca)}c',(3,12),0,.4,(0,0,255),1); PV.append(t)
# ---------- desenhos nossos, em camadas
JS='''()=>{const v=document.querySelector('#o svg');const q=[...v.children].flatMap(e=>e.tagName=='g'&&!e.hasAttribute('transform')&&!e.hasAttribute('font-family')?[e,...e.children]:[e]);return q.length}'''
DET={'por':['Sol',"e=>e.tagName=='circle'&&['25','24'].includes(e.getAttribute('r'))"],'noite':['Lua',"e=>(e.getAttribute('d')||'').startsWith('M86 14a21')"],'mar':['Sol',"e=>e.tagName=='circle'&&['15','19'].includes(e.getAttribute('r'))"],
'jardim':['Flor',"e=>/ (74 160|98 104)\\)$/.test(e.getAttribute('transform')||'')&&e.tagName=='ellipse'||e.tagName=='circle'&&['74,160','98,104'].includes(e.getAttribute('cx')+','+e.getAttribute('cy'))"],
'boho':['Arco-íris',"(e,i,L)=>e.tagName=='path'&&/82V76a(46|37|28) /.test(e.getAttribute('d')||'')"],'raio':['Sol',"e=>e.tagName=='circle'"],'sol':['Sol',"e=>e.tagName=='circle'"],
'casa':['Casinha',"e=>e.tagName=='rect'&&['9','54','14','10'].includes(e.getAttribute('width'))||(e.getAttribute('d')||'').startsWith('M40 152')||(e.getAttribute('transform')||'').startsWith('translate(74 141)')"],'casas':['Casinha',"e=>(e.getAttribute('transform')||'').startsWith('translate(146 99)')"],
'amor':['Coração',"e=>(e.getAttribute('transform')||'').startsWith('translate(74 154)')||(e.getAttribute('d')||'').startsWith('M56 143')"],'serra':['Montanha',"e=>e.dataset.d"]}
SERRA='''()=>{const v=document.querySelector('#o svg'),P=[...v.querySelectorAll('path')],r=P.find(e=>/^M-5 (170|128)L/.test(e.getAttribute('d'))),h=/^M-5 128/.test(r.getAttribute('d')),nv=(d,f,o,pos,det)=>{const e=document.createElementNS('http://www.w3.org/2000/svg','path');e.setAttribute('d',d);e.setAttribute('fill',f);if(o)e.setAttribute('opacity',o);if(det)e.dataset.d=1;pos.before(e);return e};
const sn=P.find(e=>e.getAttribute('opacity')=='.9'),so=P.find(e=>e.getAttribute('opacity')=='.1'),c=r.getAttribute('fill');
const [L,Rt]=h?['M-5 128L40 74L76 112L84 130V160H-5Z','M76 112L132 52L215 126V160H84V130Z']:['M-5 170L34 104L62 142L70 172V215H-5Z','M62 142L92 96L153 172V215H70V172Z'];
nv(L,c,0,r);nv(Rt,c,0,r,1);r.remove();for(const e of[sn,so]){const p=e.getAttribute('d').split(/(?<=Z)\\s*/i).filter(Boolean);p.forEach((d,i)=>nv(d,e.getAttribute('fill'),e.getAttribute('opacity'),e,i==p.length-1));e.remove()}}'''
MODO='''([m,f])=>{const F=eval(f),v=document.querySelector('#o svg'),E=[...v.querySelectorAll('path,circle,ellipse,rect,text,g')].filter(e=>!e.closest('defs'));let D=E.filter(F);D=D.concat(E.filter(e=>D.some(d=>d!=e&&d.contains(e))));
if(m=='base'){D.forEach(e=>e.style.display='none');if(window.boho_)E.filter(e=>/82V76a19 /.test(e.getAttribute('d')||'')).forEach(e=>e.style.display='none')}
else{E.forEach(e=>{const w=D.includes(e)?'#fff':'#000';if(e.tagName!='g'){if(getComputedStyle(e).fill!='none')e.style.fill=w;if(getComputedStyle(e).stroke!='none')e.style.stroke=w}e.style.opacity=1})}return D.length}'''
with sync_playwright() as p:
    br=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--allow-file-access-from-files'])
    for arq,W,H in(('gen.html',640,908),('genh.html',908,640)):
        g=br.new_page(viewport={'width':W,'height':H}); g3=br.new_context(viewport={'width':W,'height':H},device_scale_factor=3).new_page()
        for x in(g,g3): x.goto('file:///home/claude/build/'+arq)
        tira=lambda x:cv2.imdecode(np.frombuffer(x.screenshot(type='png'),np.uint8),1)
        for i in range(g.evaluate('A.length')):
            a=g.evaluate(f'draw({i})'); cena=a[3]
            if cena not in DET: continue
            nm,fs=DET[cena]; full=tira(g)
            for x in(g,g3):
                if x is g3: x.evaluate(f'draw({i})')
                if cena=='serra': x.evaluate(SERRA)
                x.evaluate(f"window.boho_={'true' if cena=='boho' else 'false'}")
            if cena=='serra': print(a[0],'dif montanha',int(np.abs(tira(g).astype(int)-full).max()))
            g.evaluate(MODO,['base',fs]); base=tira(g); n=g3.evaluate(MODO,['mascara',fs]); m=tira(g3)[:,:,1].astype(np.float32)/255
            salva(a[0],nm,m,base,W,H)
            M=cv2.resize(m,(W,H),interpolation=cv2.INTER_AREA)[...,None]; e=np.abs(base*(1-M)+full*M-full).max(); 
            if e>70: print(a[0],n,'emenda',int(e))
exec(open('relevos2.py').read())
json.dump(REL,open('relevos.json','w'),ensure_ascii=False,separators=(',',':'))
w=max(t.shape[1] for t in PV); V=[cv2.copyMakeBorder(t,0,4,0,w-t.shape[1]+6,cv2.BORDER_CONSTANT) for t in PV]
while len(V)%7: V.append(V[0]*0)
U=PV[44:]; w=max(t.shape[1] for t in U); U=[cv2.copyMakeBorder(t,0,4,0,w-t.shape[1]+6,cv2.BORDER_CONSTANT) for t in U]
while len(U)%6: U.append(U[0]*0)
cv2.imwrite('rel.jpg',np.vstack([np.hstack(U[i:i+6]) for i in range(0,len(U),6)])); print(len(REL),'peças',os.path.getsize('relevos.json')//1024,'KB')
