"""Bitta uchlikni yig'adi: python3 uchlik.py nom chap ong orta"""
import sys, json, cv2, numpy as np
from PIL import Image
import yig
from yig import *
def make(name, L, R, C, only=None):
    info={k:json.load(open(f'/tmp/x/m_{k}.json')) for k in (L+'L',R+'R',C+'C')}
    img=yig.bg.copy()
    for k in (L+'L',R+'R'):
        c=info[k]; sh,r,ra=ground(img,k,c['x'],c['z'],c['yaw'],c['half']); img=img*(1-ra)+r; img*=1-sh; a,al=layer(k); img=img*(1-al)+a
    img=flare(img,[(x*W,y*H,1) for k in (L+'L',R+'R') for x,y in info[k]['lamps']],54,(.84,.93,1))
    back=np.clip(img,0,1); c=info[C+'C']; sh,r,ra=ground(back,C+'C',c['x'],c['z'],c['yaw'],c['half']); a,al=layer(C+'C')
    A=1-(1-ra)*(1-sh)*(1-al); K=(r*(1-sh))*(1-al)+a; A=np.where(A<.012,0,A); rgb=np.clip(K/np.maximum(A,1e-4),0,1)*(A>0)
    Image.fromarray((back[...,::-1]*255+.5).astype(np.uint8)).save(f'/tmp/x/{name}_fon.webp',quality=80,method=6)
    Image.fromarray((np.dstack([rgb[...,::-1],A])*255+.5).astype(np.uint8)).save(f'/tmp/x/{name}_oldi.webp',quality=84,alpha_quality=80,method=6)
    full=back*(1-A)+K; full=flare(full,[(x*W,y*H,1) for x,y in c['lamps']],80,(.80,.91,1))
    cv2.imwrite(f'/tmp/x/{name}.jpg',(np.clip(full,0,1)*255).astype(np.uint8),[1,92]); print(name,[[round(v*100,1) for v in l] for l in c['lamps']])
if __name__=='__main__': make(*sys.argv[1:5])
