# apoios.png e fita.png (de apoios.py) viram public/apoios.webp e public/apoio-fita.webp:
# corta rente à placa e some com a sombra antes da borda, para não aparecer um quadrado em volta
import numpy as np,os,sys
from PIL import Image
DE,PARA=sys.argv[1],sys.argv[2]
for n,s in(('apoios','apoios'),('fita','apoio-fita')):
    i=np.asarray(Image.open(f'{DE}/{n}.png').convert('RGBA')).astype(np.float32); i=i[28:572,96:480]; h,w=i.shape[:2]; a=i[...,3]/255
    f=lambda t,m: np.clip(np.minimum(np.arange(t),np.arange(t)[::-1])/m,0,1); e=np.minimum(f(w,60)[None],f(h,60)[:,None]); e=e*e*(3-2*e)
    solido=np.clip((a-.90)/.08,0,1); sombra=np.clip((a-.05)/.95,0,1)*e
    i[...,3]=(solido*a+(1-solido)*sombra)*255; Image.fromarray(i.round().clip(0,255).astype(np.uint8)).save(f'{PARA}/{s}.webp',quality=84,method=6); print(s,w,h,os.path.getsize(f'{PARA}/{s}.webp')//1024,'KB')
