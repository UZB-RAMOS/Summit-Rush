import numpy as np, cv2, sys
def tone(c, ex=1.0):
    c=np.maximum(c*ex,0); a=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); return np.clip(a,0,1)**(1/2.2)
if __name__=='__main__':
    p,W,H,o=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]
    d=np.fromfile(p,np.float32).reshape(H,W,4); cv2.imwrite(o,(tone(d[...,:3],.85)[...,::-1]*255).astype(np.uint8),[1,90])
