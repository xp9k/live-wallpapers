# Fireflies and ferns of the reference picture: neither rock nor relief. Masks at full size.
import cv2,numpy as np
disc=lambda r:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*r+1,2*r+1))
def things(ref):
    f=ref.astype('f4')/255;b,g,r=f[...,0],f[...,1],f[...,2]
    yellow=np.minimum(r,g)-b
    peak=yellow-cv2.medianBlur((np.clip(yellow,0,1)*255).astype('u1'),31)/255.
    glow=(peak>.11)&(g>r*.90)&(g>.25)
    flies=cv2.dilate(glow.astype('u1'),disc(7))>0
    flies|=(cv2.dilate((peak>.2).astype('u1'),disc(16))>0)&(peak>.03)
    hsv=cv2.cvtColor(f,cv2.COLOR_BGR2HSV);hue,sat,val=hsv[...,0],hsv[...,1],hsv[...,2]
    leaf=(hue>72)&(hue<150)&(sat>.42)&(val>.16)
    leaf=cv2.dilate(cv2.morphologyEx(leaf.astype('u1'),cv2.MORPH_OPEN,disc(1)),disc(5))>0
    # The mossy lip of the hole is yellow and green by itself.
    lip=np.zeros(f.shape[:2],'u1');cv2.fillPoly(lip,[np.array([(950,0),(1770,0),(1740,135),(1420,150),(1250,105),(1000,90)],'i4')],1)
    return flies&(lip==0),leaf&(lip==0)
