import numpy as np, ctypes as C, subprocess
from scipy.signal import butter, sosfilt
L=C.CDLL(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'dsp.so')); SR=44100; F=C.c_float; P=C.POINTER(C.c_float)
p=lambda a:a.ctypes.data_as(P); f32=lambda a:np.ascontiguousarray(a,dtype=np.float32)
hz=lambda n:440*2**((n-69)/12)
N={'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}
def m(s):
    if not isinstance(s,str): return s
    k=N[s[0]]; i=1
    while s[i] in '#b': k+=1 if s[i]=='#' else -1; i+=1
    return 12*(int(s[i:])+1)+k
rng=np.random.default_rng(5); seed=[1]
def nz(n): o=np.zeros(n,np.float32); seed[0]+=1; L.noise(p(o),seed[0],n); return o
def filt(x,fc,q=.7,mode=0):
    x=f32(x).copy(); fc=f32(np.broadcast_to(np.asarray(fc,np.float32),x.shape)); L.svf(p(x),p(fc),F(q),mode,len(x)); return x
def bw(x,f,kind,o=2): return sosfilt(butter(o,f,kind,fs=SR,output='sos'),x).astype(np.float32)
def adsr(n,a,d,s,r):
    t=np.arange(n)/SR; T=n/SR; e=np.minimum(t/max(a,1e-4),1)*(s+(1-s)*np.exp(-np.maximum(t-a,0)/max(d,1e-4)))
    return (e*np.clip((T-t)/max(r,1e-4),0,1)).astype(np.float32)
def osc(kind,f,n,ph=None,pw=.5):
    o=np.zeros(n,np.float32); f=f32(np.broadcast_to(np.asarray(f,np.float32),(n,))); ph=rng.random() if ph is None else ph
    if kind=='saw': L.saw(p(o),p(f),F(ph),n)
    else: L.sqr(p(o),p(f),F(pw),F(ph),n)
    return o
def pluck(f,n,decay=2.,bright=.6,pick=.18):
    o=np.zeros(n,np.float32); seed[0]+=1; L.pluck(p(o),F(f),F(decay),F(bright),F(pick),seed[0],n); return o
def sup(note,n,k=7,det=.12,w=1.):
    l=np.zeros(n,np.float32); r=l.copy()
    for i in range(k):
        x=(i/(k-1)*2-1); s=osc('saw',hz(note+x*det),n); pan=.5+.5*w*(x if i%2 else -x); l+=s*np.sqrt(1-pan); r+=s*np.sqrt(pan)
    return l/np.sqrt(k), r/np.sqrt(k)
class Song:
    def __init__(s,bpm,bars,tail=4.):
        s.b=60/bpm; s.len=int(round(bars*4*s.b*SR)); s.n=s.len+int(tail*SR); s.bus={}
    def at(s,beat): return int(round(beat*s.b*SR))
    def add(s,bus,x,beat,g=1.,pan=0.):
        B=s.bus.setdefault(bus,np.zeros((2,s.n),np.float32)); i=s.at(beat)
        if isinstance(x,tuple): l,r=x
        else: l,r=x*np.sqrt((1-pan)/2)*1.414,x*np.sqrt((1+pan)/2)*1.414
        k=min(len(l),s.n-i)
        if k>0: B[0,i:i+k]+=l[:k]*g; B[1,i:i+k]+=r[:k]*g
    def pump(s,bus,beats,depth=.6,rel=.28):
        g=np.ones(s.n,np.float32); k=int(rel*SR); e=1-depth*(1-np.linspace(0,1,k)**1.5)
        for b in beats:
            i=s.at(b); j=min(k,s.n-i); g[i:i+j]=np.minimum(g[i:i+j],e[:j])
        s.bus[bus]*=g
    def fx(s,bus,fn): s.bus[bus]=np.stack([f32(fn(s.bus[bus][0])),f32(fn(s.bus[bus][1]))])
    def delay(s,bus,beat,fb=.4,mix=.3,lp=3500):
        x=s.bus[bus]; d=s.at(beat); w=np.zeros_like(x); y=x[::-1].copy()
        for k in range(1,7):
            if d*k>=s.n: break
            y=np.stack([bw(y[1],lp,'low',1),bw(y[0],lp,'low',1)]); w[:,d*k:]+=y[:,:s.n-d*k]*fb**(k-1)
        s.bus[bus]=x+w*mix
    def verb(s,sends,t60=2.,damp=.35,g=1.,lo=180):
        x=sum(s.bus[k]*v for k,v in sends.items()); l,r=[f32(bw(c,lo,'high')) for c in x]; a=np.zeros(s.n,np.float32); b=a.copy()
        L.verb(p(l),p(r),p(a),p(b),F(t60),F(damp),s.n); s.bus['verb%d'%len(s.bus)]=np.stack([a,b])*g
    def out(s,name,mix,lufs=-14.,air=0.,cut=0.):
        w=lambda x:bw(bw(x[0]+x[1],180,'high',1),9000,'low',1)[s.at(32):s.at(64)]
        print(name,' '.join(f'{k}:{20*np.log10(np.sqrt((w(v)*mix.get(k,1.))@(w(v)*mix.get(k,1.))/len(w(v)))+1e-6):.0f}' for k,v in s.bus.items()))
        x=sum(s.bus[k]*mix.get(k,1.) for k in s.bus)
        # quyruq boshiga qo'shiladi: kuy uzilmay aylanadi
        t=s.n-s.len; x[:,:t]+=x[:,s.len:]; x=x[:,:s.len]
        x=np.stack([bw(c,28,'high') for c in x]); x=np.stack([c+air*bw(c,3200,'high',1)-cut*bw(c,110,'low',1) for c in x]); two=np.concatenate([x,x],1); l,r=f32(two[0]),f32(two[1])
        k=.16/np.sqrt((two**2).mean()); l*=k; r*=k
        L.comp(p(l),p(r),F(.3),F(2.2),F(.012),F(.16),F(1.1),len(l))
        for q in range(2):
            rms=np.sqrt((l**2+r**2).mean()/2); g=10**(lufs/20)*1.18/rms; l*=g; r*=g; L.limit(p(l),p(r),F(.89),len(l))
        import re
        q=np.stack([l,r]).T.astype('<f4').tobytes(); I=float(re.findall(r'I:\s+(\S+) LUFS',subprocess.run(['ffmpeg','-f','f32le','-ar','44100','-ac','2','-i','-','-af','ebur128','-f','null','-'],input=q,capture_output=True).stderr.decode())[-1]); g=10**((-14-I)/20); l*=g; r*=g; L.limit(p(l),p(r),F(.89),len(l))
        y=np.stack([l,r])[:,s.len:]; raw=(np.clip(y.T,-1,1)*32767).astype('<i2').tobytes()
        subprocess.run(['ffmpeg','-y','-v','error','-f','s16le','-ar','44100','-ac','2','-i','-',f'{name}.wav'],input=raw,check=True)
        subprocess.run(['ffmpeg','-y','-v','error','-stream_loop','1','-i',f'{name}.wav','-t','75','-af','afade=t=out:st=71:d=4','-b:a','160k',f'{name}.mp3'],check=True)
        print(name,round(s.len/SR,1),'s')
# --- urma cholg'ular
def T(d): return np.arange(int(d*SR))/SR
def kick(lo=48,hi=170,d=.42,punch=26,drive=1.6):
    t=T(d); ph=2*np.pi*(lo*t+(hi-lo)/punch*(1-np.exp(-punch*t))); x=np.sin(ph)*np.exp(-t*6.5)*np.clip((d-t)/.03,0,1)
    c=nz(len(t))*np.exp(-t*420)*.5; return f32(np.tanh((x+c)*drive)/np.tanh(drive))
def snare(d=.28,body=190,bright=1.):
    t=T(d); n=nz(len(t)); a=bw(n,[1200,9500],'band')*np.exp(-t*17)*1.6*bright+bw(n,[300,1400],'band')*np.exp(-t*26)
    b=(np.sin(2*np.pi*(body*t+2.2*(1-np.exp(-60*t))))+.5*np.sin(2*np.pi*body*1.72*t))*np.exp(-t*24); return f32(np.tanh((a+b*.9)*1.5)*np.clip((d-t)/.02,0,1))
def clap(d=.3):
    t=T(d); n=bw(nz(len(t)),[900,6500],'band'); e=sum(np.where(t>=o,np.exp(-(t-o)*160),0) for o in (0,.011,.023))+np.where(t>=.032,np.exp(-(t-.032)*19),0); return f32(np.tanh(n*e*2.4))
METAL=[2*np.pi*f for f in (3170,4130,5370,6190,7430,8810)]
def hat(d=.06,o=False):
    d=.3 if o else d; t=T(d); x=sum(np.sign(np.sin(w*t+i)) for i,w in enumerate(METAL))/6+nz(len(t))*.9; return bw(x*np.exp(-t*(11 if o else 65)),7200,'high',3)*np.clip((d-t)/.01,0,1).astype(np.float32)*.6
def crash(d=2.6):
    t=T(d); x=nz(len(t))+sum(np.sin(w*1.13*t+i*2) for i,w in enumerate(METAL))*.12; return bw(x*np.exp(-t*2.1)*np.minimum(1,t*400),3800,'high')*.5*np.clip((d-t)/.3,0,1).astype(np.float32)
def tom(f=95,d=.5,drive=1.4):
    t=T(d); x=np.sin(2*np.pi*(f*t+f*.035*(1-np.exp(-22*t))))*np.exp(-t*7)+bw(nz(len(t)),900,'low')*np.exp(-t*45)*.6; return f32(np.tanh(x*drive)*np.clip((d-t)/.03,0,1))
def taiko(f=62,d=1.5):
    t=T(d); x=sum(a*np.sin(2*np.pi*f*k*t+4*(1-np.exp(-28*t)))*np.exp(-t*e) for k,a,e in ((1,1,3.4),(1.59,.45,6),(2.14,.28,9),(2.65,.16,12)))
    x=x+bw(nz(len(t)),[150,1800],'band')*np.exp(-t*34)*1.5; return f32(np.tanh(x*1.5)*np.clip((d-t)/.1,0,1))
def riser(d,top=9000):
    n=int(d*SR); u=np.linspace(0,1,n); return filt(nz(n),200+top*u**2.2,1.4,1)*(u**1.8).astype(np.float32)
