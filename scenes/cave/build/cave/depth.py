# The shape of the rock seen in the reference picture, as metric depth along -z of the eye.
# reference.webp is the 3D cave itself at 13:00, without haze: node build/shot.cjs --hour=13 --size=2720x1530 --set=dust:0,fireflies:0
# Input: rock-depth.png beside this file, made once by the depth networks MoGe v1 and DA3-Mono (see
# fit.py), and .cache/cave/furniture.png from mask.cjs. Output: .cache/cave/depth.npz
import cv2,numpy as np,os
from things import things
root=os.path.join(os.path.dirname(__file__),'..','..');work=os.path.join(root,'.cache','cave')
F,HZ,EYE=1848.,728.,1.57
W,H=1360,765                       # half of the reference picture
V,U=np.mgrid[0:H,0:W]*2.+1.
def poly(points):
    m=np.zeros((H,W),'u1');cv2.fillPoly(m,[np.round(np.array(points)/2).astype('i4')],1);return m>0
blur=lambda a,s:cv2.GaussianBlur(a.astype('f4'),(0,0),s)
smooth=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))

z=cv2.imread(os.path.join(os.path.dirname(__file__),'rock-depth.png'),-1).astype('f4')/2000
raw=z.copy()
flies,leaf=things(cv2.imread(os.path.join(os.path.dirname(__file__),'reference.webp')))
other=cv2.resize((flies|leaf).astype('u1'),(W,H),interpolation=cv2.INTER_AREA)>0

# Furniture: outlines of the two groups. What is behind them is made anew.
left=poly([(100,1045),(300,1015),(322,1020),(322,805),(700,795),(712,568),(962,588),(962,950),(1330,945),(1345,1225),(1215,1385),(1105,1380),(1105,1275),(450,1262),(446,1365),(290,1418),(115,1385)])
right=poly([(1628,925),(1712,925),(1745,965),(1828,960),(1828,898),(1988,898),(1995,960),(2205,960),(2290,975),(2292,908),(2432,925),(2425,1320),(2370,1445),(2150,1460),(2030,1395),(1930,1400),(1900,1375),(1715,1382),(1645,1335)])
fern=poly([(240,320),(400,320),(400,510),(290,510)])
hull=left|right
floorZ=np.where(V>HZ+30,F*EYE/np.maximum(V-HZ,1),1e3)
def fill(a,mask,times=900):
    # Membrane over the hole, coarse to fine.
    if min(a.shape)<24:
        a=a.copy();a[mask]=a[~mask].mean() if (~mask).any() else 0
    else:
        k=(a.shape[1]//2,a.shape[0]//2);ok=cv2.resize((~mask).astype('f4'),k,interpolation=cv2.INTER_AREA)
        s=cv2.resize(a*(~mask),k,interpolation=cv2.INTER_AREA)/np.maximum(ok,1e-6)
        c=fill(s.astype('f4'),ok<.5,times//2+20);a=np.where(mask,cv2.resize(c,(a.shape[1],a.shape[0])),a).astype('f4')
    for _ in range(max(40,times//8)):a=np.where(mask,cv2.blur(a,(3,3)),a).astype('f4')
    return a
z=1/fill(1/z,cv2.dilate(other.astype('u1'),np.ones((3,3),'u1'))>0,60)
# Black clefts of the picture lead deeper into the rock.
for cleft,far in [([(2040,395),(2110,400),(2200,440),(2300,560),(2350,720),(2360,900),(2290,925),(2270,800),(2240,640),(2160,500)],.26),([(880,440),(1005,425),(985,480),(930,520),(885,560)],.16),([(1290,262),(1470,246),(1730,296),(1730,322),(1600,312),(1480,290)],.10)]:
    z=z*(1+far*blur(poly(cleft),9))
y=EYE-(V-HZ)/F*z
ground=(y<.35)&(V>1010)&~hull
wall=fill(1/z,hull|ground,900)
behind=(wall**16+(1/floorZ)**16)**(1/16)        # the wall runs out into the floor
# Furniture itself: what the finished models cover and what stands clearly before the rock.
disc=lambda r:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*r+1,2*r+1))
model=cv2.imread(work+'/furniture.png',0)>40
stands=hull&(1/z>behind*1.10)
hide=cv2.dilate((model|cv2.morphologyEx(stands.astype('u1'),cv2.MORPH_OPEN,disc(2))>0).astype('u1'),disc(4))>0
hide|=hull&(cv2.morphologyEx((hide|~hull).astype('u1'),cv2.MORPH_CLOSE,disc(5))>0)
hide&=cv2.dilate((hull|model).astype('u1'),disc(4))>0
hide|=hull&(V>1150)
wall=fill(1/z,hide|ground,900)
behind=(wall**16+(1/floorZ)**16)**(1/16)        # the wall runs out into the floor
z=np.where(hide,1/behind,z)
# The wall keeps clear of the furniture: rays are followed until they have left its footprint.
quads=[([[-2.22,-7.28],[-1.83,-8.44],[-2.17,-8.58],[-2.56,-7.40]],2.15),([[-.4,-4.5],[-.12,-6.05],[-2.44,-6.52],[-2.80,-5.0]],1.35),([[-2.5,-4.35],[-2.35,-4.83],[-2.92,-5.09],[-3.12,-4.62]],.75)]
rx,ry=(U-1360)/F,(HZ-V)/F
clear=np.zeros((H,W),'f4')
for q,top in quads:
    q=np.array(q);m=q.mean(0);q=m+(q-m)*(1+.16/np.linalg.norm(q-m,axis=1,keepdims=True))
    t0=np.zeros((H,W));t1=np.full((H,W),1e3)
    for i in range(4):
        a,b_=q[i],q[(i+1)%4];n=np.array([-(b_-a)[1],(b_-a)[0]]);n=n if n@(m-a)>0 else -n
        den=n[0]*rx-n[1];num=-(n@-a);t=(n@a)/np.where(np.abs(den)<1e-9,1e-9,den)
        t0=np.where(den>0,np.maximum(t0,t),t0);t1=np.where(den<0,np.minimum(t1,t),t1)
    hit=(t1>t0)&(EYE+ry*t0<top+.12)&(EYE+ry*t0>0)
    clear=np.maximum(clear,np.where(hit,t1,0))
clear=np.where(hide,clear,0)
push=np.maximum(clear-z,0)
print('pushed behind furniture: up to',push.max())
inner=cv2.distanceTransform(cv2.copyMakeBorder(hide.astype('u1'),1,1,1,1,cv2.BORDER_REPLICATE),cv2.DIST_L2,5)[1:-1,1:-1]
soft=np.maximum(blur(cv2.dilate(push.astype('f4'),disc(34)),26)*smooth(inner,0,30),push)
z=np.where(hide,np.minimum(z+soft,floorZ),z)
y=EYE-(V-HZ)/F*z
# The trodden floor is level: its slow error is taken away, its fine relief stays.
up=blur(((V>1085)&(y<.30)).astype('f4'),10)*smooth(.34-y,0,.18)
bare=up*(~hide)
slow=cv2.GaussianBlur((y*bare).astype('f4'),(0,0),16)/np.maximum(cv2.GaussianBlur(bare.astype('f4'),(0,0),16),1e-3)
slow=np.where(hide,0,slow)
level=y-slow*up*.95
level=np.where(up>.5,np.clip(level,-.06,.35),level)
middle=smooth(V,1150,1210)*smooth(U,240,330)*(1-smooth(U,2380,2460))
level=level*(1-middle)+np.clip(level,-.025,.035)*middle
# Around the feet of the furniture it is quite even.
flat=blur(hide&(V>1200),9)
level=level*(1-.8*np.clip(flat,0,1)*up)
near2=np.where(V>HZ+60,F*(EYE-level)/np.maximum(V-HZ,60),z)
z=np.where(up>.02,z*(1-up)+near2*up,z)

# The ground runs on evenly from the seen to the made part.
b=blur(poly([(1290,960),(1378,960),(1378,1190),(1290,1190)])|poly([(1600,1130),(1700,1130),(1700,1215),(1600,1215)])|poly([(1662,960),(1705,960),(1705,1150),(1662,1150)])|poly([(2395,1090),(2490,1090),(2490,1300),(2395,1300)]),7)
z=1/((1-b)/z+b*blur(1/z,15))

# The far lip of the hole in the vault (layout.js: skylight) stands at the top edge of the picture.
x=(U-1360)/F*z
xl=(U-1360)/F*8.1
lip=7.4+.85*np.sqrt(np.clip(1-((xl-.15)/1.72)**2,0,1))+.06
w=smooth(U,820,1080)*(1-smooth(U,1690,1960))*(1-smooth(V,40,250))
z=z*(1-w)+np.maximum(z,lip+.35*(z/blur(z,25)-1)*8)*w
np.savez_compressed(work+'/depth.npz',z=z.astype('f4'),raw=raw.astype('f4'),hide=hide,left=left,right=right,up=up.astype('f4'),fern=fern)

# Pictures for the eye: relief under a side lamp, height, depth.
P=np.stack([(U-1360)/F*z,EYE-(V-HZ)/F*z,-z],-1)
n=np.cross(np.gradient(P,axis=0),np.gradient(P,axis=1));n/=np.linalg.norm(n,axis=-1,keepdims=True)+1e-9
s=np.clip(n@np.array([-.5,.6,.62]),0,1)
cv2.imwrite(work+'/relief.png',(s*255).astype('u1'))
cv2.imwrite(work+'/height.png',cv2.applyColorMap((np.clip(P[...,1]/5,0,1)*255).astype('u1'),cv2.COLORMAP_TURBO))
i=1/z;cv2.imwrite(work+'/z.png',cv2.applyColorMap((np.clip((i-.09)/.2,0,1)*255).astype('u1'),cv2.COLORMAP_INFERNO))
for (uu,vv) in [(1360,2),(1000,2),(1700,2),(500,2),(5,2),(2700,2),(5,700),(2700,700),(1500,1000),(1950,850),(2250,1000),(850,900),(300,1100)]:
    p=P[vv//2,uu//2];print(uu,vv,np.round(p,2))
