# as artes impressas nas plaquinhas dos diferenciais. Rodar antes de: enf.py vinil, camadas ou relevo
from PIL import Image,ImageDraw
import math
W,H=2220,1575
def onda(d,base,amp,f,fase,c): d.polygon([(0,H)]+[(x,H*(base+amp*math.sin(x/W*f+fase))) for x in range(0,W+1,6)]+[(W,H)],fill=c)
def nova(c): i=Image.new('RGB',(W,H),c); return i,ImageDraw.Draw(i)
i,d=nova('#8cc3d6'); cx,cy,r=W*.24,H*.80,H*.16
for a in range(180,361,15):
    q=math.radians(a); d.line([(cx+math.cos(q)*r*1.22,cy+math.sin(q)*r*1.22),(cx+math.cos(q)*r*1.5,cy+math.sin(q)*r*1.5)],fill='#fff1c9',width=H//75)
d.ellipse([cx-r,cy-r,cx+r,cy+r],fill='#ffd467'); onda(d,.80,.035,5,1,'#3f8c86'); onda(d,.89,.03,6,3,'#23595f'); i.save('arte-vinil.png')
i,d=nova('#fdf0d5'); onda(d,.82,.04,5,.6,'#e9b86a'); onda(d,.90,.03,6,2.4,'#2f6f73'); i.save('arte-camadas.png')
i,d=nova('#1f4e5a'); onda(d,.80,.05,5,2.6,'#183f4b'); onda(d,.90,.03,6,.4,'#102f3a')
for x,y,s in [(.09,.14,8),(.42,.10,6),(.93,.14,7),(.92,.64,6),(.27,.08,4),(.05,.56,5),(.57,.70,5)]:
    X,Y,s=x*W,y*H,s*1.5; d.polygon([(X,Y-2.4*s),(X+s*.5,Y-s*.5),(X+2.4*s,Y),(X+s*.5,Y+s*.5),(X,Y+2.4*s),(X-s*.5,Y+s*.5),(X-2.4*s,Y),(X-s*.5,Y-s*.5)],fill='#ffe3a1')
i.save('arte-relevo.png')
