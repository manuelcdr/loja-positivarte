from PIL import Image; import numpy as np, potrace
im=np.asarray(Image.open('/mnt/user-data/uploads/74026358-image.webp').convert('RGB')).astype(int)
def tr(mask,box,name):
    x0,y0,x1,y1=box; m=mask[y0:y1,x0:x1]
    pl=potrace.Bitmap(~m).trace(turdsize=20,opttolerance=.4)
    f=lambda p:f'{p.x/4:.1f} {p.y/4:.1f}'
    d=''
    for c in pl:
        d+='M'+f(c.start_point)
        for s in c.segments:
            d+=('L'+f(s.c)+'L'+f(s.end_point)) if s.is_corner else ('C'+f(s.c1)+' '+f(s.c2)+' '+f(s.end_point))
        d+='Z'
    print(name,(x1-x0)/4,(y1-y0)/4); open(name,'w').write(d)
b=im[:,:,2]; r=im[:,:,0]
gold=np.abs(im-[214,164,73]).sum(2)<90; ind=(r<130)
tr(gold,(460,290,980,814),'star.txt'); tr(ind,(240,890,1200,1084),'word.txt')
