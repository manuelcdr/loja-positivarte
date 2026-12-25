import cv2,glob,numpy as np
from PIL import Image,ImageOps,ImageDraw,ImageFont,ImageFilter
S='/home/claude/site/'
a=np.array(ImageOps.exif_transpose(Image.open(glob.glob('/mnt/user-data/uploads/83d90269*')[0])).convert('RGB')); print(a.shape)
v=cv2.imread(S+'verso-frase.webp')[:,:,::-1]
# pedaço liso do verso, na foto original
h,w=a.shape[:2]; r=a[int(h*.655):int(h*.655)+174,int(w*.40):int(w*.40)+252].astype(np.float32)
r=(1+(r/cv2.GaussianBlur(r,(0,0),40)-1)*.6)*np.array([186,148,104],np.float32); t=cv2.resize(r,(504,348),interpolation=cv2.INTER_CUBIC).clip(0,255)
q=12; P=np.float32([[0,0],[2.5,0],[41.7,22.4],[42.1,23.9],[0,29]])*q
m=np.zeros((348,504),np.uint8); cv2.fillPoly(m,[P.astype(np.int32)],1); d=cv2.distanceTransform(np.pad(m,1),cv2.DIST_L2,5)[1:-1,1:-1]
b=np.exp(-d/5.5)*.55+np.exp(-d/26)*.16; t=t*(1-b[...,None]*np.array([.75,.9,1.]))
def grava(im):
    k=Image.new('L',(504*2,348*2),0); g=ImageDraw.Draw(k); f=ImageFont.truetype('/usr/share/fonts/truetype/google-fonts/Poppins-Regular.ttf',82); s='suporte mesa'
    tx=Image.new('L',(620,130),0); ImageDraw.Draw(tx).text((8,8),s,255,font=f); tx=tx.rotate(6.9,expand=True,resample=Image.BICUBIC); k.paste(tx,(70,470),tx)
    g.line([(300,420),(352,350),(424,402)],fill=255,width=7,joint='curve')
    k=np.array(k.resize((504,348),Image.LANCZOS)).astype(np.float32)/255; halo=cv2.GaussianBlur(k,(0,0),5)*.5
    return im*(1-k[...,None]*.78)*(1-halo[...,None]*np.array([.35,.5,.65]))
cv2.imwrite(S+'sup-a.webp',grava(t)[:,:,::-1].clip(0,255).round().astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,84]); cv2.imwrite(S+'sup-b.webp',t[:,::-1,::-1].clip(0,255).round().astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,82])
cv2.imwrite('sp.jpg',np.hstack([cv2.imread(S+'sup-a.webp')*m[...,None],cv2.imread(S+'sup-b.webp')*m[:,::-1,None]]))
