"""Manzara, archalar va mashinalarni yig'adi: fon.webp (orqa mashinalar bilan) va bosh.webp (oldingi mashina, shaffof)."""
import cv2, numpy as np, math
from PIL import Image
from ton import tone
W,H=1920,1080; FOV,P,CH=36,4.6,.72
th=math.tan(math.radians(FOV/2)); cp,sp=math.cos(math.radians(P)),math.sin(math.radians(P))
def proj(X,Y,Z):
    Y=Y-CH; yc=Y*cp-Z*sp; zc=Z*cp+Y*sp
    return ((X/(zc*th*W/H)+1)*W/2,(1-yc/(zc*th))*H/2,zc)
def layer(k,pre=''):
    a=cv2.imread(f'/tmp/x/m_{k}_{pre}qora.png').astype(np.float32)/255; b=cv2.imread(f'/tmp/x/m_{k}_{pre}oq.png').astype(np.float32)/255
    return a,np.clip(1-(b-a).mean(2,keepdims=True),0,1)
blur=lambda m,s: cv2.GaussianBlur(m,(0,0),s)
def wide(m,s):  # keng xiralik chorak o'lchamda
    q=cv2.resize(m,(W//4,H//4),interpolation=cv2.INTER_AREA); return cv2.resize(cv2.GaussianBlur(q,(0,0),s/4),(W,H),interpolation=cv2.INTER_LINEAR)
raw=np.fromfile('/tmp/x/fon.raw',np.float32).reshape(H,W,4)
bg=tone(raw[...,:3],.62)[...,::-1].astype(np.float32)
hy=proj(0,CH,1e5)[1]
yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
# Archalar: uzoqdagi mayda va tumanli, yaqindagi yirik va to'q.
rng=np.random.default_rng(7)
def pines(img,n,size,color,spread,seed_y):
    m=np.zeros((H*2,W*2),np.uint8)
    for _ in range(n):
        x=rng.uniform(-40,W+40); side=abs(x-W*.53)/(W*.5)
        if side<spread: continue
        h=rng.uniform(*size)*(.55+.75*min(1,side)); y=hy+seed_y+rng.uniform(-1,2); w=h*rng.uniform(.17,.23)
        pts=[]; k=int(rng.integers(9,13))
        for s in (1,-1):
            row=[]
            for i in range(k+1):
                t=i/k; r=w*(.04+.96*t)
                row+=[(x+s*r*.52,y-h*(1-t)),(x+s*r*rng.uniform(.8,1.2),y-h*(1-t)+h*.03)]
            pts+=row if s==1 else row[::-1]
        cv2.fillPoly(m,[np.round(np.array(pts)*2*16).astype(np.int32)],255,cv2.LINE_AA,4)
    m=cv2.resize(m,(W,H),interpolation=cv2.INTER_AREA).astype(np.float32)[...,None]/255
    return img*(1-m)+np.array(color,np.float32)*m
bg=pines(bg,520,(16,34),(.20,.17,.25),.10,1)
bg=pines(bg,230,(34,74),(.115,.095,.13),.24,3)
bg=pines(bg,70,(90,190),(.055,.043,.052),.55,9)
# Rang: soya ko'kimtir, yorug' tilla; tepasi va chetlari to'qroq.
def grade(c):
    l=c.mean(2,keepdims=True); c=c+(np.array([.035,.0,-.02],np.float32)*(1-l)**2)+(np.array([-.05,.0,.03],np.float32)*l)
    c=np.clip(c,0,1); c=c*c*(3-2*c)*.45+c*.55; g=c.mean(2,keepdims=True); return np.clip(g+(c-g)*1.16,0,1)
bg=grade(bg); bg*=(1-.30*np.clip(1-yy/(H*.42),0,1)**1.4)[...,None]
wet=np.clip((yy-hy)/(H-hy),0,1)
def ground(img,k,x,z,yaw,half,strength=.55):
    # Soya: mashina ostidagi to'rtburchak, chetlari yumshoq.
    c,s=math.cos(yaw),-math.sin(yaw); fw=(c,-s) if False else (math.cos(yaw),math.sin(yaw))
    f=np.array([math.cos(yaw),math.sin(yaw)]); f=np.array([f[0],f[1]]); side=np.array([-f[1],f[0]])
    m=np.zeros((H,W),np.float32); pts=[]
    for a,b in ((1.02,.93),(1.02,-.93),(-1.02,-.93),(-1.02,.93)):
        g=np.array([x,z])+f*half*a+side*b; px,py,_=proj(g[0],0,g[1]); pts.append((px,py))
    cv2.fillPoly(m,[np.round(np.array(pts)*16).astype(np.int32)],1,cv2.LINE_AA,4)
    r=proj(x,0,z)[2]; sh=np.clip(blur(m,150/r)*.55+blur(m,42/r)*.6,0,1)[...,None]
    r1,ra=layer(k,'aks_')
    d=blur(r1,2.2); d=cv2.blur(d,(3,23)); da=cv2.blur(blur(ra,2.2),(3,23))[...,None] if True else ra
    mask=(yy>hy).astype(np.float32)[...,None]
    return sh*.88, d*mask*strength, da*mask*strength*.8
def flare(img,pts,size,color):
    g=np.zeros((H,W,3),np.float32)
    for px,py,k in pts:
        d2=((xx-px)**2+(yy-py)**2)/(size*k)**2
        core=np.exp(-d2*9)*.9+.30/(1+d2*7)**1.7; streak=np.exp(-((yy-py)/(size*k*.035))**2)*np.exp(-np.abs(xx-px)/(size*k*1.5))*.42
        g+=((core+streak)[...,None])*np.array(color,np.float32)
    return 1-(1-img)*(1-np.clip(g,0,1))
def lamps(k,top=2):
    a,al=layer(k); m=((a.min(2)>.80)*255).astype(np.uint8); m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((9,9),np.uint8)); n,_,st,ce=cv2.connectedComponentsWithStats(m)
    l=sorted([(st[i][4],*ce[i]) for i in range(1,n)],reverse=True)[:8]; return l
if __name__=='__main__':
    for k in ('vespero','camaro','supra'): print(k,[(int(a),int(x),int(y)) for a,x,y in lamps(k)])
    CARS={'camaro':(4.42,11.7,-1.22,2.288),'supra':(.36,11.4,-2.10,2.037),'vespero':(1.78,7.45,-1.84,2.312)}
    img=bg.copy()
    for k in ('supra','camaro'):
        sh,r,ra=ground(img,k,*CARS[k]); img=img*(1-ra)+r; img*=1-sh; a,al=layer(k); a=np.clip(a*1.02,0,1); img=img*(1-al)+a
    HEAD={'supra':[(957,687),(791,684)],'camaro':[(1731,669),(1894,668)]}
    img=flare(img,[(x,y,1) for k in HEAD for x,y in HEAD[k]],58,(.80,.94,1))
    back=np.clip(img,0,1)
    sh,r,ra=ground(back,'vespero',*CARS['vespero']); a,al=layer('vespero')
    A=1-(1-ra)*(1-sh)*(1-al); C=(r*(1-sh))*(1-al)+a
    A=np.where(A<.012,0,A); rgb=np.clip(C/np.maximum(A,1e-4),0,1)*(A>0)
    near=(np.dstack([rgb[...,::-1],A])*255+.5).astype(np.uint8)
    Image.fromarray((back[...,::-1]*255+.5).astype(np.uint8)).save('/tmp/x/fon.webp',quality=80,method=6)
    ys,xs=np.where(near[...,3]>0); print('qatlam',xs.min(),xs.max(),ys.min(),ys.max())
    Image.fromarray(near).save('/tmp/x/oldi.webp',quality=84,alpha_quality=80,method=6)
    img=back*(1-A)+C; cv2.imwrite('/tmp/x/hero.jpg',(np.clip(img,0,1)*255).astype(np.uint8),[1,92])
