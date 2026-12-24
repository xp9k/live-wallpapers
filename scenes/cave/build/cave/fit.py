# How build/cave/rock-depth.png was made, kept as a record: it needs the output of two depth networks
# run once on the reference picture, MoGe v1 (ViT-L, MIT) for metric depth and Depth Anything 3 Mono
# (ONNX, Apache 2.0) on 19 overlapping tiles for fine relief. Their weights and raw output are not kept.
# Input: .cache/cave/moge1.npz (depth), .cache/cave/da3.npz (tiles by x_y_w_h).
import cv2,numpy as np,os
root=os.path.join(os.path.dirname(__file__),'..','..');work=os.path.join(root,'.cache','cave')
W,H=1360,765                       # half of the reference picture
blur=lambda a,s:cv2.GaussianBlur(a.astype('f4'),(0,0),s)

o=np.load(work+'/moge1.npz')['depth'].astype('f4')
near=.2413573/o+.01496881          # 1/z, fitted to the furniture of layout.js
# Fine relief of DA3: every tile is fitted to MoGe, only what is smaller than about 60 px is taken.
if os.path.exists(work+'/da3.npz'):
    d=np.load(work+'/da3.npz');total=np.zeros((H,W),'f4');weight=np.full((H,W),1e-9,'f4')
    for key in d.files:
        x,y,w,h=map(int,key.split('_'))
        if w>1600:continue
        # The network gives 1/(depth+.2) of a relative depth.
        x0,y0,w2,h2=x//2,y//2,w//2,h//2
        t=1/np.maximum(d[key],1e-3)-.2
        t=cv2.resize(t.astype('f4'),(w2,h2),interpolation=cv2.INTER_AREA)
        part=1/near[y0:y0+h2,x0:x0+w2]
        # Local agreement of scale by blurred ratio.
        ratio=np.log(np.maximum(part,1e-3))-np.log(np.maximum(t,1e-3))
        fine=np.log(np.maximum(t,1e-3))+cv2.bilateralFilter(blur(ratio,3),0,.12,14)
        g=np.minimum(np.arange(w2)+1,w2-np.arange(w2))[None]*np.minimum(np.arange(h2)+1,h2-np.arange(h2))[:,None]/(w2*h2/4.)
        g=(g.astype('f4')**1.5)*(3 if w<1000 else 1)
        # The rim of a tile is unsteady, and the net leaves a faint weave of its patches.
        g[:9]=g[-9:]=0;g[:,:9]=g[:,-9:]=0
        # Its half precision numbers make terraces of a few millimetres: these are smoothed away.
        calm=blur(fine,3.2);rest=fine-calm
        fine=calm+blur(np.sign(rest)*np.maximum(np.abs(rest)-.0016,0),.8)
        total[y0:y0+h2,x0:x0+w2]+=fine*g;weight[y0:y0+h2,x0:x0+w2]+=g
    # What DA3 adds to MoGe, carried on to the rim of the picture.
    more=np.where(weight>1e-5,total/weight+np.log(near),0)[12:-12,12:-12]
    z=np.exp(np.pad(more,12,'edge'))/near
else: z=1/near

# Metres, half a millimetre a step.
out=os.path.join(os.path.dirname(__file__),'rock-depth.png')
cv2.imwrite(out,np.clip(np.round(z*2000),0,65535).astype('u2'),[cv2.IMWRITE_PNG_COMPRESSION,9])
print('rock-depth.png',os.path.getsize(out)//1024,'KiB, depth',z.min(),z.max())
