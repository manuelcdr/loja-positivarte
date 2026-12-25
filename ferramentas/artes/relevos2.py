# ---------- artes originais do Manuel: recorte por cor ou contorno
K=3
def campo(f,lim,suave): # campo contínuo -> recorte com borda macia em 3x
    u=cv2.GaussianBlur(cv2.resize(f.astype(np.float32),None,fx=K,fy=K,interpolation=cv2.INTER_CUBIC),(0,0),1.8); return np.clip((u-lim)/suave+.5,0,1)
def pol(pts,W=640,H=908):
    m=np.zeros((H*K,W*K),np.uint8); cv2.fillPoly(m,[np.round(np.float32(pts)*K*16).astype(np.int32)],255,cv2.LINE_AA,4); return m.astype(np.float32)/255
def elip(cx,cy,rx,ry,ang=0): t=np.linspace(0,2*np.pi,240); c,s=np.cos(np.radians(ang)),np.sin(np.radians(ang)); return [(cx+rx*np.cos(a)*c-ry*np.sin(a)*s,cy+rx*np.cos(a)*s+ry*np.sin(a)*c) for a in t]
def fundo_de(i,m,cresce=9,gr=1.0):
    M=cv2.resize(m,(i.shape[1],i.shape[0]),interpolation=cv2.INTER_AREA); k=cv2.dilate((M>.03).astype(np.uint8),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(cresce,cresce)))
    f=.25; p=cv2.resize(i,None,fx=f,fy=f,interpolation=cv2.INTER_AREA); kp=cv2.dilate((cv2.resize(k.astype(np.float32),(p.shape[1],p.shape[0]),interpolation=cv2.INTER_AREA)>0).astype(np.uint8),np.ones((3,3),np.uint8))
    b=cv2.resize(cv2.GaussianBlur(cv2.inpaint(p,kp,5,cv2.INPAINT_TELEA),(0,0),2),(i.shape[1],i.shape[0]),interpolation=cv2.INTER_CUBIC).astype(np.float32)
    an=(cv2.dilate(k,np.ones((25,25),np.uint8))-k)>0; det=i.astype(np.float32)-cv2.GaussianBlur(i,(0,0),2.5).astype(np.float32); sd=min(6,np.median(np.abs(det[an]))*1.48)*gr
    n=cv2.GaussianBlur(np.random.default_rng(3).normal(0,1,i.shape[:2]).astype(np.float32),(0,0),.8); b+=(n/n.std()*sd)[...,None]; a=cv2.GaussianBlur(k.astype(np.float32),(0,0),1.5)[...,None]
    return (i*(1-a)+b*a).clip(0,255).round().astype(np.uint8)
def real(id_,nome,m,**k):
    i=cv2.imread(A+id_+'.webp')
    if id_[:3]=='el-': # cores chapadas: preenche direto, sem textura
        M=cv2.resize(m,(640,908),interpolation=cv2.INTER_AREA); q=cv2.dilate((M>.02).astype(np.uint8),np.ones((9,9),np.uint8)); b=cv2.inpaint(i,q,7,cv2.INPAINT_TELEA)
        if id_=='el-sol': b=i.copy(); b[cv2.dilate((M>.02).astype(np.uint8),np.ones((5,5),np.uint8))>0]=np.median(i[:80,:200].reshape(-1,3),0)
    else: b=fundo_de(i,m,**k)
    salva(id_,nome,m,b,640,908)
def janela(m,x0,y0,x1,y1): z=np.zeros_like(m); z[y0*K:y1*K,x0*K:x1*K]=m[y0*K:y1*K,x0*K:x1*K]; return z
def lab(id_): return cv2.cvtColor(cv2.GaussianBlur(cv2.imread(A+id_+'.webp'),(0,0),1.3).astype(np.float32)/255,cv2.COLOR_BGR2LAB)
g=lambda id_:cv2.cvtColor(cv2.imread(A+id_+'.webp'),cv2.COLOR_BGR2GRAY)
def maior(m,n=1):
    q,l,s,_=cv2.connectedComponentsWithStats((m>.5).astype(np.uint8)); o=np.argsort(-s[1:,4])[:n]+1; return m*cv2.dilate(np.isin(l,o).astype(np.uint8),np.ones((5,5),np.uint8))
def tapa(m): # fecha furinhos dentro do recorte
    h=(m<.5).astype(np.uint8); q,l,s,_=cv2.connectedComponentsWithStats(h); 
    for c in range(1,q):
        if s[c][4]<(5*K)**2*4: m=np.maximum(m,(l==c).astype(np.float32))
    return m
real('el-gotas','Gota',janela(campo(255-g('el-gotas'),130,24),225,160,435,500))
real('el-beijaflor','Beija-flor',maior(campo(255-g('el-beijaflor'),130,24)[:640*K]) if False else maior(np.vstack([campo(255-g('el-beijaflor'),130,24)[:575*K],np.zeros((333*K,640*K),np.float32)])))
s_=campo(255-g('el-sol'),130,24); real('el-sol','Sol',maior(janela(s_,120,60,520,600)))
f_=campo((cv2.imread(A+'el-folha.webp').max(2)<62).astype(np.float32)*255,128,60); real('el-folha','Planta',maior(f_))
L=lab('coragem'); real('coragem','Coração',tapa(maior(janela(campo(L[...,1],20,7),170,400,470,650))))
L=lab('somos'); real('somos','Infinito',maior(janela(campo(L[...,0],62,14),60,480,600,720)))
L=lab('alma'); real('alma','Sol',tapa(maior(janela(campo(L[...,2],13,4),405,85,500,170))))
real('coisas','Sol',np.minimum(pol(elip(314,819,104,74)),pol([(180,700),(450,700),(450,815),(417,830),(385,848),(352,861),(322,873),(306,869),(277,857),(243,848),(210,831),(180,815)])))
real('preserve','Sol',pol(elip(318,220,37,34.5)))
L=lab('sorrir'); real('sorrir','Luz',tapa(maior(janela(campo(L[...,2],20,8),92,500,560,775),3)))
from scipy.interpolate import splprep,splev
def curva(P): t,_=splprep(np.float32(P).T,s=2.5,k=3); return list(zip(*splev(np.linspace(0,1,160),t)))
fo=curva([(497,41),(487,38.3),(470,38.8),(452,43.5),(435,52),(421,64),(411,80),(405.3,98),(405.3,112),(409,126),(417,139),(429,150),(445,158.5),(460,162.5),(478,164),(495,161),(512,154),(526,143.5),(536,131),(541.5,118)])
de=curva([(538,117.5),(533,126),(522,135),(508,140.5),(497,142),(484,139.5),(470,132.5),(458,122),(449,109),(444,95),(444,80),(449,66),(458,54),(470,46.5),(483,43),(497,42)])
real('sonho','Lua',pol(fo+de))
i=cv2.imread(A+'deus.webp'); L=lab('deus'); c_=np.maximum(np.clip((62-L[...,0])*8,0,255),np.clip((L[...,1]-4)*40,0,255)); m_=tapa(maior(janela(campo(c_,128,60),500,384,606,459))); real('deus','Flor',m_)
