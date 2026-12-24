# The body of the cave from depth.npz: the seen rock as a grid of rays, lips between near and far
# rock filled with new rock, the unseen rest up to the mouth behind the viewer, the throat of the
# hole, and the free formations as closed solids. Output: src/assets/models/cave.bin
import cv2,gzip,json,numpy as np,os
root=os.path.join(os.path.dirname(__file__),'..','..');work=root+'/.cache/cave/'
F,HZ,EYE=1848.,728.,1.57
blur=lambda a,s:cv2.GaussianBlur(a.astype('f4'),(0,0),s)
smooth=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((np.asarray(x)-a)/(b-a),0,1))
disc=lambda r:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*r+1,2*r+1))
d=np.load(work+'depth.npz');q=np.load(work+'relief.npz')
z,hide,up=d['z'],d['hide'],d['up'];h,flow=q['h'],q['flow'];H,W=z.shape
V,U=np.mgrid[0:H,0:W]*2.+1.

# Gradient noise in space, about -1..1.
table=np.random.default_rng(5).permutation(256);table=np.concatenate([table,table,table])
turn=np.random.default_rng(6).normal(size=(256,3));turn/=np.linalg.norm(turn,axis=1,keepdims=True)
def noise(p):
    i=np.floor(p).astype(int);f=p-i;i&=255;w=f*f*f*(f*(f*6-15)+10);r=0
    for a in (0,1):
        for b in (0,1):
            for c in (0,1):
                g=turn[table[table[table[i[...,0]+a]+i[...,1]+b]+i[...,2]+c]]
                n=(g*(f-[a,b,c])).sum(-1)
                r=r+n*(w[...,0] if a else 1-w[...,0])*(w[...,1] if b else 1-w[...,1])*(w[...,2] if c else 1-w[...,2])
    return r*1.6
def rocky(p):
    # Broken limestone: big swells, ledges along tilted beds, ridges and pits. About -1..1.
    p=np.asarray(p)
    bed=p@np.array([.18,1.,.12]);s=noise(p*.55)*.9+noise(p*1.3+7)*.45
    t=bed*2.3+noise(p*.8+3)*.9;ledge=(np.abs(t-np.floor(t)-.5)*2)**2*.45-.2
    return s+ledge*.7+(.5-np.abs(noise(p*2.6+11)))*.40+(.5-np.abs(noise(p*5.5+17)))*.18+noise(p*12)*.07

def poly(points):
    m=np.zeros((H,W),'u1');cv2.fillPoly(m,[np.round(np.array(points)/2).astype('i4')],1);return m>0
def fill(a,mask,times=900):
    if min(a.shape)<24:
        a=a.copy();a[mask]=a[~mask].mean() if (~mask).any() else 0
    else:
        k=(a.shape[1]//2,a.shape[0]//2);ok=cv2.resize((~mask).astype('f4'),k,interpolation=cv2.INTER_AREA)
        s=cv2.resize(a*(~mask),k,interpolation=cv2.INTER_AREA)/np.maximum(ok,1e-6)
        c=fill(s.astype('f4'),ok<.5,times//2+20);a=np.where(mask,cv2.resize(c,(a.shape[1],a.shape[0])),a).astype('f4')
    for _ in range(max(40,times//8)):a=np.where(mask,cv2.blur(a,(3,3)),a).astype('f4')
    return a
# Relief seen in the picture itself: bright stands out, dark lies back.
fine=lambda z:z*(1-(.0034+.0014*flow)*h*(1-.75*up))

# name, loose outline, how much nearer than the rock behind, outline that belongs to it in any case, depth of the back
free=[
 ('tites',[(1797,232),(1830,216),(1985,212),(2027,262),(2027,400),(2000,520),(1975,560),(1935,545),(1905,480),(1890,380),(1870,440),(1850,480),(1825,440),(1805,330)],.955,[(1812,222),(1990,218),(2008,262),(2008,290),(1816,290)],1.),
 ('great',[(1870,1010),(1870,780),(1893,640),(1930,618),(2000,640),(2022,760),(2048,900),(2055,1010)],.95,[(1886,880),(2030,880),(2046,930),(2052,975),(2076,1003),(2090,1030),(2040,1040),(1960,1046),(1885,1042),(1838,1030),(1852,1000),(1872,965),(1874,925)],1.),
 ('tall',[(1705,1010),(1728,830),(1750,803),(1787,815),(1802,900),(1800,1010)],.965,[(1742,930),(1784,930),(1790,985),(1806,1020),(1765,1030),(1716,1022),(1732,985)],1.),
 ('small',[(1790,1010),(1793,915),(1808,890),(1822,898),(1836,1010)],.975,[(1799,930),(1818,930),(1826,1000),(1836,1024),(1812,1030),(1786,1022),(1795,1000)],1.),
 ('blunt',[(2030,1005),(2045,900),(2060,835),(2090,828),(2112,860),(2130,1005)],.96,[(2052,935),(2102,935),(2114,985),(2134,1018),(2085,1030),(2026,1020),(2042,985)],1.),
 ('knob',[(2104,1005),(2113,922),(2140,908),(2166,930),(2170,1005)],.975,[(2116,940),(2154,940),(2160,990),(2110,990)],.8),
 ('boulder',[(1382,982),(1420,972),(1535,980),(1545,1040),(1520,1072),(1400,1066)],.985,[(1408,1000),(1512,1000),(1518,1040),(1490,1055),(1410,1040)],.8),
 ('slab',[(1520,1125),(1528,1050),(1580,990),(1652,980),(1660,1120),(1590,1130)],.985,[(1545,1062),(1600,1012),(1655,1005),(1658,1110),(1600,1112),(1548,1090)],.7),
 ('stone',[(2470,1270),(2480,1185),(2520,1160),(2585,1180),(2592,1250),(2540,1290)],.985,[(2496,1190),(2560,1185),(2574,1240),(2530,1268),(2492,1240)],.8)]
loose=np.zeros((H,W),bool)
for _,o,_,_,_ in free:loose|=poly(o)
backed=1/fill(1/z,loose|hide,900)
arrays={};solids=[];shell=z.copy();taken=np.zeros((H,W),bool)
def store(name,a,kind):
    # Neighbours differ little: steps are stored, which pack well.
    a=np.ascontiguousarray(a.astype(kind));w=3 if name[-1] in 'PI' else 1;a=a.reshape(-1,w)
    if name[-1]!='S':a=np.diff(a,axis=0,prepend=np.zeros((1,w),a.dtype)).astype(kind)
    arrays[name]=np.ascontiguousarray(a.T).reshape(-1)
LOW=np.array([-9.,-1.,-13.]);SPAN=18.
pack=lambda p:np.clip(np.round((np.asarray(p)-LOW)/SPAN*65535),0,65535)

def solid(name,mask,step,deep):
    # A sheet towards the eye and one away from it, joined along the outline.
    f=2//step if step<2 else 1
    y0,y1=np.where(mask.any(1))[0][[0,-1]];x0,x1=np.where(mask.any(0))[0][[0,-1]]
    y0-=3;x0-=3;y1+=4;x1+=4;k=2/step
    size=(int((x1-x0)*k),int((y1-y0)*k))
    cut=lambda a,i=cv2.INTER_CUBIC:cv2.resize(a[y0:y1,x0:x1].astype('f4'),size,interpolation=i)
    m=cut(blur(mask,.9))>.5
    n,lab,stats,_=cv2.connectedComponentsWithStats(m.astype('u1'),connectivity=4);m=lab==1+stats[1:,4].argmax()
    # Thickness: the membrane of a long shape is a half circle.
    t=np.zeros(m.shape,'f4');s=m;levels=[m]
    while min(levels[-1].shape)>16:levels.append(cv2.resize(levels[-1].astype('u1'),(levels[-1].shape[1]//2,levels[-1].shape[0]//2),interpolation=cv2.INTER_NEAREST)>0)
    t=np.zeros(levels[-1].shape,'f4')
    for l in levels[::-1]:
        t=cv2.resize(t,(l.shape[1],l.shape[0]))*(4 if l is not levels[-1] else 1)*l
        kernel=np.array([[0,.25,0],[.25,0,.25],[0,.25,0]],'f4')
        for _ in range(500):t=(cv2.filter2D(t,-1,kernel,borderType=cv2.BORDER_CONSTANT)+.5)*l
    T=np.sqrt(np.maximum(t,0))*step                       # in pixels of the picture
    front=cut(fine(z));front[~m]=0
    w=blur(m,5)+1e-4;core=smooth(T,0,T.max()*.35)*m+1e-3
    size_m=T*(blur(front,5)/w)/F
    axis=blur((front+size_m)*core,9*k)/np.maximum(blur(core,9*k),1e-4)
    detail=front-blur(front*core,4*k)/np.maximum(blur(core,4*k),1e-4)
    detail=.055*np.tanh(blur(detail,.8)/.055)*smooth(T,3,14)
    if name=='tites':axis=axis+.35*smooth(np.arange(m.shape[0])[:,None],34*k/2,4)        # the root sinks into the vault
    zf=axis-size_m+detail
    # Parts hidden by the furniture are lumpy too.
    dark_=cut(blur(hide,4),cv2.INTER_LINEAR)*smooth(T,2,14)
    yy,xx=np.mgrid[0:m.shape[0],0:m.shape[1]];uu=(x0+(xx+.5)/k)*2.;vv=(y0+(yy+.5)/k)*2.
    cell=m[:-1,:-1]&m[1:,:-1]&m[:-1,1:]&m[1:,1:]
    used=np.zeros(m.shape,bool)
    for a in (0,1):
        for b in (0,1):used[a:m.shape[0]-1+a,b:m.shape[1]-1+b]|=cell
    whole=np.zeros(m.shape,bool);whole[1:-1,1:-1]=cell[:-1,:-1]&cell[1:,:-1]&cell[:-1,1:]&cell[1:,1:]
    rim=used&~whole
    # The outline is drawn smooth: no stairs of pixels.
    ring=np.array([[1,1,1],[1,0,1],[1,1,1]],'f4');grown=cv2.filter2D(rim.astype('f4'),-1,ring,borderType=cv2.BORDER_CONSTANT)
    for _ in range(9):
        for a in (uu,vv):
            m0=a.mean();sm=cv2.filter2D(np.where(rim,a-m0,0).astype('f4'),-1,ring,borderType=cv2.BORDER_CONSTANT)
            a[...]=np.where(rim&(grown>=2),a*.5+(m0+sm/np.maximum(grown,1))*.5,a)
    here=np.stack([(uu-1360)/F*zf,EYE-(vv-HZ)/F*zf,-zf],-1);zf=zf-dark_*.07*rocky(here*3.1+17)
    zf=np.where(rim,axis,zf)+.28*cut(blur(hide,4),cv2.INTER_LINEAR)*(1-smooth(T,0,14));zb=axis+size_m*deep
    pt=lambda zz:np.stack([(uu-1360)/F*zz,EYE-(vv-HZ)/F*zz,-zz],-1)
    A,B=pt(zf),pt(zb);B[whole]+=(rocky(B[whole]*2.2+5)*.05)[:,None]*np.array([.3,.2,-1])*np.minimum(1,size_m[whole]*8)[:,None]
    ia=-np.ones(m.shape,int);ia[used]=np.arange(used.sum());ib=ia.copy();ib[whole]=used.sum()+np.arange(whole.sum())
    P=np.concatenate([A[used],B[whole]]);seen=np.concatenate([255-127*np.clip(cut(blur(hide,3),cv2.INTER_LINEAR)[used],0,1),np.zeros(whole.sum())])
    r,c=np.where(cell);a,b,e,g=(r,c),(r,c+1),(r+1,c),(r+1,c+1)
    tri=np.concatenate([np.stack([ia[a],ia[e],ia[b]],1),np.stack([ia[b],ia[e],ia[g]],1),np.stack([ib[a],ib[b],ib[e]],1),np.stack([ib[b],ib[g],ib[e]],1)])
    store(name+'P',pack(P),'<u2');store(name+'S',seen,'u1');store(name+'I',tri,'<u4');solids.append(name)
    print(name,len(P),'points',len(tri),'triangles, thick',round(float(size_m.max()*2),2),'at',np.round(P[:used.sum()].mean(0),2))

for name,o,share,sure,deep in free:
    m=(poly(o)&(z<backed*share))|poly(sure)
    m=cv2.morphologyEx(m.astype('u1'),cv2.MORPH_OPEN,disc(1))>0
    solid(name,m,2 if name in('tites','great','tall') else 2.5,deep)
    taken|=cv2.dilate(m.astype('u1'),disc(3))>0
shell=np.where(taken,1/fill(1/z,taken|hide&loose,900),z)
floorZ=np.where(V>HZ+30,F*EYE/np.maximum(V-HZ,1),1e3)
unseen=(cv2.erode(hide.astype('u1'),disc(4))>0)|(cv2.erode(taken.astype('u1'),disc(4))>0)
shell=fine(np.where(taken,np.minimum(shell,floorZ),shell))
P=np.stack([(U-1360)/F*shell,EYE-(V-HZ)/F*shell,-shell],-1)
rough=blur((hide|taken)&(P[...,1]>.12),8)*smooth(P[...,1],.10,.8)
# New rock behind the furniture gets relief of its own, but never comes nearer to the furniture.
shell=shell+rough*(.03+.08*rocky(P*1.6+31))
flat=(hide|(up>.5))&(P[...,1]<.12)&(V>1050)
P=np.stack([(U-1360)/F*shell,EYE-(V-HZ)/F*shell,-shell],-1)
lump=(noise(P*[3,1,3]+3)*.006+noise(P*[9,1,9]+8)*.003)*flat*np.where(hide,1,.3)
shell=np.where(flat,F*(EYE-np.clip(P[...,1],-.05,.12)-lump)/np.maximum(V-HZ,60),shell)

# --- the grid of rays: every fourth pixel of the reference picture, a little wider than the frame
STEP=4.;su=np.arange(-9,2732,STEP);sv=np.arange(-9,1542,STEP);gu,gv=np.meshgrid(su,sv)
G=cv2.remap(shell.astype('f4'),((gu-1)/2).astype('f4'),((gv-1)/2).astype('f4'),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
below=gv>1525;G=np.where(below,F*(EYE-.0)/np.maximum(gv-HZ,60)*.0+G*(1525-HZ)/np.where(below,gv-HZ,1),G)
seen=(cv2.remap((~unseen).astype('f4'),((gu-1)/2).astype('f4'),((gv-1)/2).astype('f4'),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)*127+128)
code=np.clip(np.round((G-2.5)/10*65535),0,65535);G=code/65535*10+2.5
X=np.stack([(gu-1360)/F*G,EYE-(gv-HZ)/F*G,-G],-1)
R_,C_=G.shape;idx=np.arange(R_*C_).reshape(R_,C_)
# Cells that would be stretched are cut out and filled with rock of even triangles.
LONG=.10
e=lambda a,b:np.linalg.norm(a-b,axis=-1)
right=e(X[:,1:],X[:,:-1]);down=e(X[1:],X[:-1]);diag=e(X[:-1,1:],X[1:,:-1])
long_=(right[:-1]>LONG)|(right[1:]>LONG)|(down[:,1:]>LONG)|(down[:,:-1]>LONG)|(diag>LONG)
r,c=np.where(long_);a,b,f_,g=idx[r,c],idx[r,c+1],idx[r+1,c],idx[r+1,c+1]
tris=np.concatenate([np.stack([a,f_,b],1),np.stack([b,f_,g],1)])
pts=[tuple(p) for p in []];base=R_*C_;Y=X.reshape(-1,3);extra=[]
def pos(i):return Y[i] if i<base else extra[i-base]
work_=[tuple(t) for t in tris];done=[];mid={}
def split(i,j):
    k=(i,j) if i<j else (j,i)
    if k not in mid:mid[k]=base+len(extra);extra.append((pos(i)+pos(j))/2)
    return mid[k]
while work_:
    t=work_.pop();p=[pos(i) for i in t]
    l=[np.linalg.norm(p[i]-p[(i+1)%3]) for i in range(3)]
    # Longest edge first, ties broken alike on both sides.
    k=max(range(3),key=lambda i:(round(l[i],9),min(t[i],t[(i+1)%3]),max(t[i],t[(i+1)%3])))
    if l[k]<=LONG:done.append(t);continue
    i,j,o=t[k],t[(k+1)%3],t[(k+2)%3];m=split(i,j)
    work_+=[(i,m,o),(m,j,o)]
# An edge cut from one side only would leave a gap: cut the other side as well.
changed=True
while changed:
    changed=False;more=[]
    for t in done:
        for k in range(3):
            i,j=t[k],t[(k+1)%3];key=(i,j) if i<j else (j,i)
            if key in mid:
                m=mid[key];o=t[(k+2)%3];more+=[(i,m,o),(m,j,o)];changed=True;break
        else:more.append(t)
    done=more
lips=np.array(done);E=np.array(extra)
print('lips',len(E),'points',len(lips),'triangles')
# Rounded and roughened.
allp=np.concatenate([Y,E]);ed=np.concatenate([lips[:,[0,1]],lips[:,[1,2]],lips[:,[2,0]]]);ed=np.concatenate([ed,ed[:,::-1]])
fresh=ed[ed[:,0]>=base]
for _ in range(10):
    s=np.zeros((len(E),3));n=np.zeros(len(E));np.add.at(s,fresh[:,0]-base,allp[fresh[:,1]]);np.add.at(n,fresh[:,0]-base,1)
    allp[base:]+=(s/np.maximum(n,1)[:,None]-allp[base:])*.6
nrm=np.zeros_like(allp);fn=np.cross(allp[lips[:,1]]-allp[lips[:,0]],allp[lips[:,2]]-allp[lips[:,0]])
for i in range(3):np.add.at(nrm,lips[:,i],fn)
nrm/=np.linalg.norm(nrm,axis=1,keepdims=True)+1e-12
E=allp[base:];E=E+nrm[base:]*(rocky(E*2.5)*.028)[:,None]
store('gridZ',code,'<u2');store('gridS',seen,'u1');store('lipP',pack(E),'<u2');store('lipI',lips,'<u4')

# --- the rest of the hollow: from the frame of the picture round the viewer to the mouth
n1,n2=160,100;ins=24
top=[(u,ins) for u in np.linspace(ins,2720-ins,n1,endpoint=False)];rt=[(2720-ins,v) for v in np.linspace(ins,1530-ins,n2,endpoint=False)]
bot=[(u,1530-ins) for u in np.linspace(2720-ins,ins,n1,endpoint=False)];lt=[(ins,v) for v in np.linspace(1530-ins,ins,n2,endpoint=False)]
loop=np.array(top+rt+bot+lt);side=np.array([0]*n1+[1]*n2+[2]*n1+[3]*n2)
s0=cv2.remap(blur(shell,3),((loop[:,0]-1)/2).astype('f4')[None],((loop[:,1]-1)/2).astype('f4')[None],cv2.INTER_LINEAR)[0]
P0=np.stack([(loop[:,0]-1360)/F*s0,EYE-(loop[:,1]-HZ)/F*s0,-s0],-1)
walls=side%2==1;sgn=np.where(side==1,1,-1)
P0=np.where((side==2)[:,None],P0*[1,0,1]+[0,-.012,0],P0)
kk=lambda a:np.array([np.roll(a,i,0) for i in range(-6,7)]).mean(0)
M=np.zeros_like(P0);M[:,2]=2.5
hy=np.clip(P0[:,1],0,3.2)
M[:,0]=np.where(walls,sgn*(2.0+.28*np.sin(np.pi*np.clip(hy/2.9,0,1))),np.where(side==2,P0[:,0]*2.0/np.abs(P0[side==2,0]).max(),P0[:,0]*2.0/2.75))
M[:,1]=np.where(walls,hy*2.7/3.05,np.where(side==2,-.03,2.7+.22*np.cos(np.clip(P0[:,0]/2.8,-1,1)*np.pi/2)))
M=kk(M)
K=90;t=np.linspace(0,1,K)**1.25
rings=[]
for i,tt in enumerate(t):
    zz=P0[:,2]+(M[:,2]-P0[:,2])*tt
    hz=np.where(side==0,smooth(np.abs(P0[:,0]-.15),2.3,1.3),0);hz=np.maximum(kk(hz),0)
    a=smooth(tt,0,1);late=smooth(zz,-6.2,1.5);s=a*(1-hz)+late*hz
    p=P0+(M-P0)*s[:,None];p[:,2]=zz
    bulge=np.sin(np.pi*np.clip(tt*1.05,0,1))**.8
    out=np.where(walls[:,None],np.stack([sgn*.75,0*zz,0*zz],-1),np.where((side==2)[:,None],0,np.stack([0*zz,.45*(1-hz),0*zz],-1)))
    p=p+kk(out)*bulge
    # It starts on the seen rock, passes behind its edge and goes on from there.
    along=np.linalg.norm(p-P0,axis=1);away=.014*smooth(along,.9,.2)+smooth(along,0,.05)*smooth(along,.8,.1)*.035
    dir_=P0-[0,EYE,0];p=p+dir_/np.linalg.norm(dir_,axis=1,keepdims=True)*(away*(side!=2))[:,None]
    # Level round the hole.
    flat_=smooth(along,.05,.9)*hz*smooth(zz,-8.9,-8.2)*smooth(-zz,5.6,6.4);p[:,1]=p[:,1]*(1-flat_)+(4.74-.05*(zz+7.4))*flat_
    rings.append(p)
S=np.array(rings);N=S.shape[1]
def normals(S):
    du=np.roll(S,-1,1)-np.roll(S,1,1);dv=np.gradient(S,axis=0);n=np.cross(du,dv);return n/(np.linalg.norm(n,axis=-1,keepdims=True)+1e-9)
n_=normals(S);c0=np.array([0,1.6,0]);inward=((c0-S)*[1,1,0]*n_).sum(-1).mean();n_*=np.sign(inward)
fl=kk((side==2).astype('f4')[:,None])[:,0];grow=smooth(np.linalg.norm(S-S[:1],axis=-1),.0,.9)
near_hole=np.exp(-np.maximum(0,np.hypot((S[...,0]-.15)/1.45,(S[...,2]+7.4)/.85)-1)*2.2)*(S[...,1]>3.6)
amp=.20*(1-fl)[None]*(1-.72*near_hole)*grow
S=S-n_*(amp*(rocky(S*1.15+13)+.35))[...,None]
S[...,1]+=fl[None]*grow*(noise(S*[2,1,2])*.02+noise(S*[7,1,7])*.006+.02)
ox,oz=(S[...,0]-.15)/1.45,(S[...,2]+7.4)/.85
ang=np.arctan2(oz,ox)
def ragged(a):return 1+.10*np.sin(3*a+.6)+.06*np.sin(5*a+2.1)+.045*np.sin(9*a+4)+.03*np.sin(14*a)
gone=(np.hypot(ox,oz)<ragged(ang)*1.0+.07)&(S[...,1]>3.9)
cell=~(gone[:-1]&np.roll(gone,-1,1)[:-1]&gone[1:]&np.roll(gone,-1,1)[1:])
cell=~(gone[:-1]|np.roll(gone,-1,1)[:-1]|gone[1:]|np.roll(gone,-1,1)[1:])
store('restP',pack(S.reshape(-1,3)),'<u2')
i,j=np.where(cell);j2=(j+1)%N;a,b,c_,g=i*N+j,i*N+j2,(i+1)*N+j,(i+1)*N+j2
rt=np.concatenate([np.stack([a,b,c_],1),np.stack([b,g,c_],1)])
SF=S.reshape(-1,3);fn=np.cross(SF[rt[:,1]]-SF[rt[:,0]],SF[rt[:,2]]-SF[rt[:,0]]);tov=((c0-SF[rt].mean(1))*[1,1,.2]*fn).sum(1).mean()
if tov<0:rt=rt[:,[0,2,1]]
store('restI',rt,'<u4');print('rest',len(SF),'points',len(rt),'triangles')

# --- the throat: a ragged lip, the walls of the hole and the ground above it
m_=180;A=np.arange(m_)/m_*2*np.pi;r0=ragged(A)
prof=[(1.5,.34),(.95,.27),(.46,.16),(.30,.07),(.16,-.03),(.06,-.07),(0,-.04),(-.02,.06),(.0,.18),(.05,.30),(.02,.42),(.0,.52),(.05,.62),(.16,.72),(.36,.80),(.75,.86),(1.4,.88),(2.4,.80),(3.2,.3),(3.6,-1.2)]
prof=np.array(prof);fineT=np.linspace(0,len(prof)-1,48);prof=np.stack([np.interp(fineT,np.arange(len(prof)),prof[:,i]) for i in (0,1)],-1)
prof=np.stack([np.convolve(np.pad(prof[:,i],2,'edge'),np.ones(5)/5,'valid') for i in (0,1)],-1)
TH=[]
for dr,dy in prof:
    x=.15+np.cos(A)*(1.45*r0+dr);zz=-7.4+np.sin(A)*(.85*r0+dr*(1 if dr<.5 else .9));yc=4.74-.05*(np.sin(A)*.85*r0)
    TH.append(np.stack([x,yc+dy,zz],-1))
TH=np.array(TH);n_=normals(TH);cx=np.array([.15,5.0,-7.4]);n_*=np.sign(((cx-TH[20:33])*n_[20:33]).sum(-1).mean())
q_=TH*2.1+41;TH=TH-n_*((rocky(q_)*.11+.03)*smooth(prof[:,0],1.6,.4)[:,None])[...,None]
# Never into the picture frame from above on the far side more than the lip that is seen there.
over=EYE+(HZ+6)/F*-TH[...,2];farside=(TH[...,2]<-7.9)&(prof[:,0]<.5)[:,None]
TH[...,1]=np.where(farside,np.maximum(TH[...,1],over),TH[...,1])
i,j=np.where(np.ones((len(TH)-1,m_),bool));j2=(j+1)%m_
tt=np.concatenate([np.stack([i*m_+j,i*m_+j2,(i+1)*m_+j],1),np.stack([i*m_+j2,(i+1)*m_+j2,(i+1)*m_+j],1)])
TF=TH.reshape(-1,3);fn=np.cross(TF[tt[:,1]]-TF[tt[:,0]],TF[tt[:,2]]-TF[tt[:,0]]);sel=(i>20)&(i<33);sel=np.concatenate([sel,sel])
if ((cx-TF[tt].mean(1))*fn)[sel].sum()<0:tt=tt[:,[0,2,1]]
store('throatP',pack(TF),'<u2');store('throatI',tt,'<u4');print('throat',len(TF),len(tt))

out=root+'/src/assets/models/cave.bin';at=0;head={'step':STEP,'cols':C_,'rows':R_,'low':LOW.tolist(),'span':SPAN,'solids':solids,'parts':{}}
names={'<u2':'Uint16','|u1':'Uint8','u1':'Uint8','<u4':'Uint32'}
for k,a in arrays.items():
    at=(at+3)//4*4;head['parts'][k]=[names[a.dtype.str if a.dtype.str!='|u1' else 'u1'],at,int(a.size)];at+=a.nbytes
js=json.dumps(head).encode();js+=b' '*(-len(js)%4)
import io
with io.BytesIO() as f:
    f.write(np.uint32(len(js)).tobytes());f.write(js);p=0
    for a in arrays.values():
        pad=(p+3)//4*4-p;f.write(b'\0'*pad);p+=pad;f.write(a.tobytes());p+=a.nbytes
    data=gzip.compress(f.getvalue(),9)
open(out,'wb').write(data)
print('cave.bin',os.path.getsize(out)//1024,'KiB; grid',C_,R_,(~long_).sum()*2,'triangles')
