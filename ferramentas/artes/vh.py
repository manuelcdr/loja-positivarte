import cv2,numpy as np
m=cv2.imread('../site/verso-frase.webp'); c=cv2.imread('../site/verso-cola.webp'); b=cv2.rotate(c,cv2.ROTATE_90_CLOCKWISE)
def cl(dst,src,x,y):
    h,w=src.shape[:2]; k=np.zeros((h,w),np.uint8); cv2.rectangle(k,(3,3),(w-4,h-4),255,-1)
    return cv2.seamlessClone(src,dst,k,(x+w//2,y+h//2),cv2.NORMAL_CLONE)
b=cl(b,m[62:350,95:465].copy(),229,22); b=cl(b,m[826:890,60:195].copy(),44,558); b=cl(b,m[836:904,350:450].copy(),484,566)
n=m[838:908,296:344].copy(); mk=np.zeros(n.shape[:2],np.uint8); cv2.rectangle(mk,(8,10),(39,75),255,-1); mk=cv2.GaussianBlur(mk,(5,5),0)[...,None]/255.
b[570:640,430:478]=(n*mk+b[570:640,430:478]*(1-mk)).astype(np.uint8)
cv2.imwrite('../site/verso-h.webp',b,[cv2.IMWRITE_WEBP_QUALITY,84])
