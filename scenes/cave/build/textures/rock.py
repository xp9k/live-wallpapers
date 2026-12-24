# Rock colours without light, and tileable rock, flowstone, soil and moss. Run from the project root:
#   python build/cave/depth.py ; python build/textures/rock.py
# From the reference picture, camera projection (only what the eye sees of the rock itself):
#   rock-colour.webp  colour with light, shadow, furniture, fireflies and ferns taken away
#   rock-kind.webp    r moss, g wet flowstone, b how far the colour may be trusted
#   rock-relief.webp  slopes of the relief finer than the mesh
# Tiles, stacked in one column of four squares: rock, flowstone, soil, moss
#   rock-tiles.webp   colour around middle grey; rock-slopes.webp  slopes in r, g and height in b
import cv2,numpy as np,os,sys
sys.path.insert(0,os.path.join(os.path.dirname(__file__),'..','cave'))
from things import things
root=os.path.join(os.path.dirname(__file__),'..','..');work=root+'/.cache/cave/';out=root+'/src/assets/textures/'
rng=np.random.default_rng(7)
ref=cv2.imread(root+'/Gemini_Generated_Image.jpeg');H,W=ref.shape[:2]
data=np.load(work+'depth.npz')
big=lambda a:cv2.resize(a.astype('f4'),(W,H),interpolation=cv2.INTER_LINEAR)
z=big(data['z']);hide=big(data['hide'])>.5;up=big(data['up'])
blur=lambda a,s:cv2.GaussianBlur(a.astype('f4'),(0,0),s)
smooth=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
lin=lambda s:np.where(s<=.04045,s/12.92,((s+.055)/1.055)**2.4)
srgb=lambda l:np.where(l<=.0031308,l*12.92,1.055*np.maximum(l,1e-9)**(1/2.4)-.055)
V,U=np.mgrid[0:H,0:W].astype('f4')
def disc(r):return cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*r+1,2*r+1))
def poly(*all):
    m=np.zeros((H,W),'u1')
    for p in all:cv2.fillPoly(m,[np.array(p,'i4')],1)
    return m>0

# --- things that are not rock
flies,leaf=things(ref)
rugs=poly([(285,1425),(530,1292),(1115,1340),(1100,1360),(965,1510),(900,1512)])
solid=hide|rugs
bad=(flies|leaf)&~solid
half=cv2.resize(ref,(W//2,H//2),interpolation=cv2.INTER_AREA)
mend=cv2.inpaint(half,cv2.resize((bad|solid).astype('u1'),(W//2,H//2),interpolation=cv2.INTER_NEAREST),4,cv2.INPAINT_TELEA)
clean=np.where(cv2.dilate(bad.astype('u1'),disc(2))[...,None]>0,cv2.resize(mend,(W,H),interpolation=cv2.INTER_CUBIC),ref)

# --- light taken away
lift=(np.clip(srgb(lin(clean/255.)*3.5),0,1)*255).astype('u1')
quiet=cv2.GaussianBlur(lift,(0,0),.9)
dark=blur(1-smooth(blur(clean.max(-1)/255.,6),.10,.26),4)[...,None]
c=lin((lift*(1-dark)+quiet*dark)/255.)[...,::-1].astype('f4')/3.5      # r g b
Y=c@np.array([.2126,.7152,.0722],'f4')+4e-4
trust=1-cv2.dilate((solid).astype('u1'),disc(9)).astype('f4')
L=np.log(Y)
def base(s,w=trust):return blur(L*w,s)/np.maximum(blur(w,s),1e-3)
b1,b2,b3=base(7),base(30),base(110)
# What is broader than a hand is light; what is finer is partly the rock itself.
fine=(L-b1)*1.0+(b1-b2)*(.55+.55*up)+(b2-b3)*(.20+.60*up)
fine=np.where(fine>.50,.50+.45*np.tanh((fine-.50)/.45),fine)            # wet glints
fine=np.where(fine<-.75,-.75+.4*np.tanh((fine+.75)/.4),fine)             # black cracks
tone=c/Y[...,None]
tone=np.stack([blur(tone[...,i]*Y*trust,3)/np.maximum(blur(Y*trust,3),1e-6) for i in range(3)],-1)
# The light of the picture is warm as a whole; the differences between its stones stay in full.
hue=np.log(np.clip(tone,.05,6));w_=(trust>.5)&(Y>.004);mean=np.array([np.median(hue[...,i][w_]) for i in range(3)])
print('mean tone',np.exp(mean).round(2))
hue=np.clip(hue-mean,-1.1,.8);cold=np.maximum(hue[...,2],0);hue[...,2]-=cold-.35*np.tanh(cold/.35)*.6
rim=blur(poly([(860,0),(1900,0),(1860,190),(1330,200),(900,190)]),20)
# The vault is calmer than its warm light makes it.
hue=hue*(1-.45*smooth(V,560,330)*smooth(hue[...,0]-hue[...,2],.0,.5))[...,None]
hue=hue*((.80-.25*up)[...,None]*np.array([.85,1.,.95]))+np.log(np.array([1.07,1.0,.80]))+up[...,None]*np.array([.17,.0,-.10])+rim[...,None]*np.array([.05,.0,-.06])
tone=np.exp(hue);tone=(tone/(tone@np.array([.2126,.7152,.0722]))[...,None]).astype('f4')
flow=poly([(900,470),(1000,430),(1060,300),(1190,295),(1200,440),(1330,400),(1350,560),(1300,760),(1330,980),(900,1000)],
  [(1885,640),(2010,640),(2040,760),(2050,985),(1640,985),(1720,800),(1800,870),(1885,930)],[(1640,960),(2170,900),(2190,1060),(1640,1060)],
  [(1640,440),(1700,430),(1690,560),(1640,560)],
  [(1380,300),(1200,300),(1200,470),(1480,450),(1480,300)]).astype('f4')
flow=blur(flow,14)
level=.165+.055*flow+.02*up
moss=smooth((blur(c[...,1]*trust,7)-np.maximum(blur(c[...,0]*trust,7),blur(c[...,2]*trust,7)))/np.maximum(blur(Y*trust,7),1e-5),.02,.24)
# Where the picture has moss: the left wall, beside the shelf, the lip of the hole.
place=blur(poly([(70,690),(225,690),(235,1010),(60,1010)],[(530,550),(650,550),(655,910),(535,910)],[(960,0),(1760,0),(1740,150),(1330,140),(980,110)]),18)
green=(blur(c[...,1],5)-.5*(blur(c[...,0],5)+blur(c[...,2],5)))/np.maximum(blur(Y,5),1e-5)
moss=np.maximum(moss,place*smooth(green,.07,.36))
moss*=1-.7*flow
lip=blur(poly([(860,0),(1900,0),(1860,190),(1330,200),(900,190)]),20)
level*=1-.05*lip
fine=fine*(1+.35*lip)
# Flagstones: pale and smooth, in darker soil.
stone=smooth(blur(L,4)-base(48),-.10,.28)
floor=up*smooth(V,1080,1150)*(1-moss)
level*=1+floor*(-.50+.52*stone)
tone=tone*(1-.7*floor[...,None])+np.array([1.27,.95,.62],'f4')*(1-.10*stone[...,None]*np.array([1,0,-1.6]))*.7*floor[...,None]
albedo=tone*(level*np.exp(fine))[...,None]
# Deep shadow under the bed and the table says little about the ground.
shade=poly([(430,1225),(1115,1240),(1190,1330),(1110,1330),(560,1300),(400,1370),(180,1400)],[(1700,1200),(2440,1190),(2470,1330),(2380,1470),(2130,1470),(1720,1390)])
trust*=1-blur(shade,6)*smooth(b2,np.log(.022),np.log(.008))
moss=blur(np.where((trust>.6)&~bad,moss,0),3)*(1-blur(poly([(400,1180),(1330,1180),(1330,1390),(400,1390)]),12))
sure=trust*(1-blur((bad).astype('f4'),4)*.55)*smooth(b2,np.log(.0024),np.log(.0110))
sure=np.clip(blur(sure,3),0,1)*trust
sure*=1-smooth(V,1040,1100)*blur(cv2.dilate(solid.astype('u1'),disc(16)),9)

def fill(a,w):
    # Pyramid fill of the unsure.
    if min(a.shape[:2])<8:return np.broadcast_to((a*w[...,None]).sum((0,1))/max(w.sum(),1e-6),a.shape).copy()
    k=(a.shape[1]//2,a.shape[0]//2);w2=cv2.resize(w,k,interpolation=cv2.INTER_AREA)
    s=cv2.resize(a*w[...,None],k,interpolation=cv2.INTER_AREA)/np.maximum(w2,1e-5)[...,None]
    low=cv2.resize(fill(s,np.minimum(1,w2*2)),(a.shape[1],a.shape[0]),interpolation=cv2.INTER_LINEAR)
    return a*w[...,None]+low*(1-w[...,None])
albedo=fill(albedo.astype('f4'),sure)
# Ground under the furniture: the brown soil of the path.
earth=blur((solid|(shade&(trust<.5)))&(V>1030),14)[...,None]*smooth(V,1020,1100)[...,None]
path=np.median(albedo[1150:1500,1300:1650].reshape(-1,3),0);print('soil',path.round(3))
albedo=(albedo*(1-earth)+path*earth).astype('f4')
k=(W,H)
save=lambda n,a,q:(cv2.imwrite(out+n,(np.clip(a,0,1)*255+.5).astype('u1')[...,::-1],[cv2.IMWRITE_WEBP_QUALITY,q]),print(n,os.path.getsize(out+n)//1024,'KiB'))
save('rock-colour.webp',srgb(cv2.resize(albedo,k,interpolation=cv2.INTER_AREA)),86)
wet=np.clip(blur(np.clip(L-b1-.35,0,1)*trust,16)*7,0,1)
save('rock-kind.webp',cv2.resize(np.stack([moss,np.clip(flow*.8+wet*.6,0,1),sure],-1),(1360,765),interpolation=cv2.INTER_AREA),82)
# Relief in the picture: dark is deep. Heights in pixels of the picture.
relief=(L-base(5))*1.1+(base(2.2)-base(14))*2.6
relief=np.clip(relief,-2.6,2.0)*np.clip(sure*1.2,0,1)*(1-.8*dark[...,0])
relief=blur(relief,.9)
gx,gy=np.gradient(relief,axis=1),-np.gradient(relief,axis=0)
gx,gy=[cv2.resize(a,k,interpolation=cv2.INTER_AREA) for a in (gx,gy)]
save('rock-relief.webp',np.stack([.5+.5*np.tanh(gx*.9),.5+.5*np.tanh(gy*.9),np.full_like(gx,.5)],-1),84)
# For the mesh: relief of 6 to 60 px, about -1..1.
np.savez_compressed(work+'relief.npz',h=cv2.resize(np.clip((base(2.5)-base(9))*1.0+(base(9)-b2)*.55,-1,1)*sure,(1360,765),interpolation=cv2.INTER_AREA),sure=cv2.resize(sure,(1360,765),interpolation=cv2.INTER_AREA),flow=cv2.resize(flow,(1360,765)))
cv2.imwrite(work+'albedo.png',(np.clip(srgb(cv2.resize(albedo,(1360,765),interpolation=cv2.INTER_AREA)),0,1)*255).astype('u1')[...,::-1])
cv2.imwrite(work+'kind.png',(np.clip(cv2.resize(np.stack([sure,flow,moss],-1),(1360,765)),0,1)*255).astype('u1'))

# --- tiles
N=1024
ratio=albedo/np.maximum(np.stack([blur(albedo[...,i],70) for i in range(3)],-1),1e-3)
ratio=np.dstack([ratio,sure]).astype('f4')
def noise(n,beta,seed,sx=1.,sy=1.):
    r=np.random.default_rng(seed);fy=np.fft.fftfreq(n)[:,None]*n*sy;fx=np.fft.fftfreq(n)[None]*n*sx
    p=np.maximum(np.hypot(fx,fy),1.)**(-beta/2.);p[0,0]=0
    a=np.real(np.fft.ifft2(np.fft.fft2(r.standard_normal((n,n)))*p));return (a/a.std()).astype('f4')
def quilt(sources,n,size=112,lap=36,tries=900,seed=1):
    # Efros and Freeman on a torus: patches chosen by their overlap, joined along the cheapest cut.
    r=np.random.default_rng(seed);ch=sources[0].shape[-1];img=np.zeros((n,n,ch),'f4');done=np.zeros((n,n),bool)
    used=[];step=size-lap;count=int(np.ceil(n/step))
    pool=[]
    known_=[s[...,3] for s in sources];sources=[s[...,:3] for s in sources];ch=3;img=img[...,:3]
    for s in sources:
        area=(s.shape[0]-size)*(s.shape[1]-size)
        pool+=[(s,int(y),int(x)) for y,x in zip(r.integers(0,s.shape[0]-size+1,max(50,area//160)),r.integers(0,s.shape[1]-size+1,max(50,area//160)))]
    # Only patches that are rock from edge to edge.
    good={id(s):k for s,k in zip(sources,known_)}
    pool=[(s,y,x) for s,y,x in pool if good[id(s)][y:y+size:4,x:x+size:4].min()>.45]
    print('patches',len(pool))
    def cut(err):
        c=err.copy()
        for i in range(1,len(c)):
            c[i]+=np.minimum(np.minimum(np.roll(c[i-1],1),np.roll(c[i-1],-1)),c[i-1])
        path=np.zeros(len(c),int);path[-1]=c[-1].argmin()
        for i in range(len(c)-2,-1,-1):
            lo=max(0,path[i+1]-1);path[i]=lo+c[i][lo:path[i+1]+2].argmin()
        return path
    for i in range(count):
        for j in range(count):
            ys=(np.arange(size)+int(i*n/count))%n;xs=(np.arange(size)+int(j*n/count))%n
            old=img[np.ix_(ys,xs)];known=done[np.ix_(ys,xs)]
            pick=[pool[q] for q in r.choice(len(pool),min(tries,len(pool)),replace=False)]
            if known.any():
                kk=known[::3,::3];o3=old[::3,::3]
                cost=np.array([(((s[y:y+size:3,x:x+size:3]-o3)**2).sum(-1)*kk).sum() for s,y,x in pick])
                # The same piece twice would show.
                cost*=[1+4*sum(np.exp(-((y-b)**2+(x-c)**2)/(.35*size)**2) for a,b,c in used if a is s) for s,y,x in pick]
                s,y,x=pick[r.choice(np.argsort(cost)[:5])]
            else:s,y,x=pick[0]
            used.append((s,y,x))
            new=s[y:y+size,x:x+size];err=((new-old)**2).sum(-1)*known
            m=np.zeros((size,size),'f4')
            # Seams on every side that has a neighbour already.
            mask=np.ones((size,size),bool)
            if known[size//2-4:size//2+4,:4].all():
                p=cut(err[:,:lap]);mask&=np.arange(size)[None]>=p[:,None]
            if known[:4,size//2-4:size//2+4].all():
                p=cut(err[:lap].T);mask&=np.arange(size)[:,None]>=p[None]
            if known[size//2-4:size//2+4,-4:].all():
                p=cut(err[:,-lap:]);mask&=np.arange(size)[None]<size-lap+p[:,None]
            if known[-4:,size//2-4:size//2+4].all():
                p=cut(err[-lap:].T);mask&=np.arange(size)[:,None]<size-lap+p[None]
            mask|=~known
            m=blur(mask.astype('f4'),1.6);m=np.where(known,m,1)[...,None]
            img[np.ix_(ys,xs)]=old*(1-m)+new*m;done[np.ix_(ys,xs)]=True
    return img
wrap=lambda a,s:cv2.GaussianBlur(np.pad(a,64,'wrap'),(0,0),s)[64:-64,64:-64]
def even(a,s=60):
    # No large patches that would show the repeat.
    p=np.pad(a,((200,200),(200,200),(0,0)),'wrap');l=np.log(np.maximum(p,1e-3))
    m=np.stack([cv2.GaussianBlur(l[...,i],(0,0),s) for i in range(3)],-1);q=np.exp(l-m)[200:-200,200:-200]
    return q/q.mean((0,1))
def tile(col,h):
    gx,gy=(np.roll(h,-1,1)-np.roll(h,1,1))/2,-(np.roll(h,-1,0)-np.roll(h,1,0))/2
    hh=(h-np.percentile(h,1))/(np.percentile(h,99)-np.percentile(h,1))
    return srgb(np.clip(col*.2140,0,1)),np.stack([.5+.5*np.tanh(gx),.5+.5*np.tanh(gy),np.clip(hh,0,1)],-1)
lum=lambda a:np.log(np.maximum(a@np.array([.21,.72,.07],'f4'),1e-3))
take=lambda x0,y0,x1,y1:ratio[y0:y1,x0:x1].astype('f4')
tiles=[]
rock=quilt([take(2395,330,2715,1010),take(0,300,330,1010),take(2480,260,2715,600),take(330,560,560,960)],N,size=196,lap=60,tries=260,seed=3)
rock=even(rock);g=rock.mean(-1,keepdims=True);rock=g+(rock-g)*.5
l=lum(rock);grain=noise(N,.9,11);pits=np.minimum(0,noise(N,1.6,12)+1.1)
h=(wrap(l,1.2)-wrap(l,14))*4.6+(wrap(l,.8)-wrap(l,3))*1.6+grain*.12+pits*.8+noise(N,2.6,13)*2.
tiles.append(tile(rock*np.exp(grain*.045+pits*.10)[...,None],h))
# Flowstone: smooth calcite with fine ripples across the flow, streaks along it, and tiny crystals.
s=noise(N,1.7,21,1.,.16);w=noise(N,2.4,22);yy=np.arange(N)[:,None]/N
ripple=np.sin(2*np.pi*(yy*58+w*.55+s*.25));bumps=noise(N,1.9,23)
col=np.exp(np.stack([s*.11+bumps*.07,s*.13+bumps*.08,s*.17+bumps*.10],-1))*np.exp(ripple*.035+noise(N,.6,24)*.04)[...,None]
tiles.append(tile(col/col.mean((0,1)),ripple*.75*smooth(noise(N,2.2,25),-1,1)+bumps*3.2+s*1.5+noise(N,1.2,26)*.16))
# Floor: the visible floor laid flat, 2.4 mm to a pixel.
mm=.0024
def lay(x0,x1,z0,z1):
    zz,xx=np.meshgrid(np.arange(z1,z0,-mm),np.arange(x0,x1,mm),indexing='ij')
    return cv2.remap(ratio.astype('f4'),(1360+1848*xx/zz).astype('f4'),(728+1848*1.57/zz).astype('f4'),cv2.INTER_CUBIC)
soil=even(quilt([lay(-.45,.75,3.66,5.9),lay(1.0,2.3,3.66,4.15),lay(2.2,2.74,3.70,5.0)],N,size=170,lap=50,tries=300,seed=5),80)
g=soil.mean(-1,keepdims=True);soil=g+(soil-g)*.4
l=lum(soil);slab=smooth(wrap(l,3)-wrap(l,20),-.12,.26)[...,None]
soil=soil*(.90+.20*slab)*(np.array([1.05,1.,.90])*(1-slab)+slab);soil=(soil/soil.mean((0,1))).astype('f4');clods=np.maximum(0,noise(N,1.5,31)-.8)
h=(wrap(l,1.2)-wrap(l,16))*4.5+clods*1.6+noise(N,1.4,32)*.22+noise(N,2.4,33)*2.
tiles.append(tile(soil*np.exp(noise(N,.7,34)*.07-clods*.05)[...,None],h))
# Moss: cushions of small tips.
tips=np.zeros((N,N),'f4');pts=rng.integers(0,N,(26000,2));tone_=rng.uniform(.5,1,26000)
for (x,y),t in zip(pts,tone_):
    a=rng.uniform(0,np.pi);q=rng.integers(3,7)
    for e in range(-q,q+1):
        X,Y_=int(x+np.cos(a)*e)%N,int(y+np.sin(a)*e)%N;tips[Y_,X]=max(tips[Y_,X],t*(1-abs(e)/(q+1)*.6))
tips=wrap(tips,.7);cushion=noise(N,2.5,41)
v=tips*1.2+.12*cushion
col=np.stack([.40+.75*v,.55+1.0*v,.30+.35*v],-1);col=np.maximum(col,.05)*np.array([.80,1.28,.36])
tiles.append(tile(col.astype('f4')*.72,tips*5+cushion*4))
save('rock-tiles.webp',np.concatenate([t[0] for t in tiles]),84)
save('rock-slopes.webp',np.concatenate([t[1] for t in tiles]),80)
cv2.imwrite(work+'tiles.png',cv2.resize((np.clip(np.concatenate([np.concatenate([t[0] for t in tiles],1),np.concatenate([t[1] for t in tiles],1)]),0,1)*255).astype('u1')[...,::-1],(2048,1024),interpolation=cv2.INTER_AREA))
