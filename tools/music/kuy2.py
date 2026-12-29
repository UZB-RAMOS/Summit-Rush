import sys
from syn import *
def seq(s,bus,notes,fn,start=0,g=1.,pan=0.):
    b=start
    for d,n in notes:
        if n is not None: s.add(bus,fn(m(n),d*s.b),b,g,pan)
        b+=d
def env(n,hi,lo,dec): t=np.arange(n)/SR; return lo+(hi-lo)*np.exp(-t*dec)
def piano(n,d,g=1.):
    d=max(d,.4)+.35; k=int(d*SR); t=np.arange(k)/SR; f=hz(n); x=np.zeros(k); B=.00035*2**((n-60)/14)
    for h in range(1,15):
        fh=f*h*np.sqrt(1+B*h*h)
        if fh>12000: break
        a=h**-1.25*(1-.75*(h==7))*(.6+.4*g)**h; dec=(.9+.32*h)*2**((n-60)/24)
        for q in(-.0004,.0005): x+=.5*a*np.sin(2*np.pi*fh*(1+q)*t+h*q*900)*(.75*np.exp(-t*dec*1.6)+.25*np.exp(-t*dec*.4))
    x+=bw(nz(k),[200,2400],'band')*np.exp(-t*90)*.09; return f32(x*np.minimum(1,t*700)*np.clip((d-t)/.25,0,1))*.5
def ebell(n,d): # elektr pianino
    d=d+.5; k=int(d*SR); t=np.arange(k)/SR; f=hz(n); x=np.sin(2*np.pi*f*t+1.5*np.exp(-t*5)*np.sin(2*np.pi*f*t)+.45*np.exp(-t*14)*np.sin(2*np.pi*f*7*t)); return f32(x*np.exp(-t*1.7)*np.minimum(1,t*500)*np.clip((d-t)/.2,0,1)*(1+.18*np.sin(2*np.pi*4.6*t)))*.4
def lead(n,d,br=2600,vib=.0045):
    k=int((d+.14)*SR); t=np.arange(k)/SR; f=hz(n)*(1+vib*np.sin(2*np.pi*5.3*t)*np.clip((t-.2)*4,0,1)); f[:900]*=np.linspace(.975,1,900)
    x=osc('saw',f,k)+osc('saw',f*1.005,k)+osc('saw',f*.995,k)*.7+.6*osc('sqr',f*.5,k,pw=.3); return filt(x,800+br*adsr(k,.03,.5,.6,.1),1.)*adsr(k,.014,.3,.78,.13)*.28
def bass(n,d,hi=1500,q=1.6):
    k=int(d*SR); x=osc('saw',hz(n),k,0)+.6*osc('saw',hz(n)*1.006,k)+.7*osc('sqr',hz(n-12) if n>38 else hz(n),k,0); return filt(x,env(k,hi,230,13),q)*adsr(k,.003,.22,.6,.02)*.5
def pad(s,c,bars,B,op,g=.16,k=7,det=.12,att=.12):
    n=int(4*bars*s.b*SR+7000); l=np.zeros(n,np.float32); r=l.copy()
    for q in c: a,b=sup(m(q),n,k,det); l+=a; r+=b
    e=adsr(n,att,2,.85,.16); s.add('pad',(filt(l,op,.8)*e*g,filt(r,op,.8)*e*g),B)
def plk(n,d,br=3000):
    k=int(.45*SR); x=osc('saw',hz(n),k)+osc('saw',hz(n)*1.008,k)+osc('sqr',hz(n),k,pw=.3)*.5; return filt(x,env(k,br,350,11),1.2)*adsr(k,.002,.16,.12,.1)*.27
def spic(n,g=1.):
    k=int(.26*SR); x=osc('saw',hz(n),k)+osc('saw',hz(n)*1.007,k)+osc('saw',hz(n)*.994,k)+nz(k)*.12*env(k,1,0,60); return filt(x,env(k,3600*g+400,700,15),.9)*adsr(k,.006,.11,.12,.05)*.3
def brass(n,d,sw=.25,br=2400):
    k=int((d+.15)*SR); t=np.arange(k)/SR; f=hz(n)*(1+.003*np.sin(2*np.pi*4.8*t)*np.clip(t-.4,0,1)); x=sum(osc('saw',f*q,k) for q in(1,1.004,.9965)); e=np.minimum(t/sw,1)**1.4; return filt(np.tanh(x*.7),250+br*e*(.65+.35*np.exp(-t*1.2)),.9)*adsr(k,.05,1,.85,.15)*.42
def strs(n,d,br=2600):
    k=int((d+.35)*SR); t=np.arange(k)/SR; x=sum(osc('saw',hz(n)*q*(1+.0035*np.sin(2*np.pi*(5+i*.25)*t+i)*np.clip(t*2-.3,0,1)),k) for i,q in enumerate((1,1.004,.996,1.002))); return filt(x,br,.7)*adsr(k,.16,1,.9,.35)*.22
def sub(s,n,d,B,g): s.add('sub',f32(np.sin(2*np.pi*hz(n)*T(d)))*adsr(int(d*SR),.01,1,.85,.05),B,g)

def quyosh(): # 3. Quyosh botishi: ohangdor xaus, pianino, 120
    s=Song(120,24); K=[]
    pr=[('A1',['A3','C4','E4','G4']),('F1',['A3','C4','F4','G4']),('C2',['G3','C4','E4','B4']),('G1',['G3','B3','D4','A4'])]
    pp=[0,.75,1.5,2,2.75,3.5]
    top=[['E5','C5','A4','E5','G5','E5'],['F5','C5','A4','F5','G5','A5'],['G5','E5','C5','G5','B5','G5'],['D5','B4','G4','D5','A5','G5']]
    for i in range(24):
        B=i*4; r,c=pr[i%4]; brk=16<=i<20; dr=i>=4 and not brk
        for j,q in enumerate(pp):
            g=.95 if j in(0,3) else .7
            for x in c[:3]: s.add('pno',piano(m(x),.5,g),B+q,.42*g,-.15)
            s.add('pno',piano(m(top[i%4][j]),.8,g),B+q,.8*g,.15)
        s.add('pno',piano(m(r)+12,1.8,.8),B,.7)
        pad(s,c,1,B,700+(i%8)*110+(900 if i>=8 and not brk else 0),.15,att=.05 if dr else .5)
        if dr:
            for q in range(4): s.add('kick',kick(47,160,.36,28,1.7),B+q); K.append(B+q); s.add('hat',hat(o=True),B+q+.5,.36,.15)
            for q in range(16): s.add('hat',hat(),B+q/4,.1+.06*(q%4==2),-.25)
            for q in(1,3): s.add('clap',clap(),B+q,.75)
            for q,n in((.5,0),(1.5,0),(2.5,12),(3,0),(3.5,7)): s.add('bass',bass(m(r)+12+n,.42*s.b,900,1.1),B+q,.85)
        sub(s,m(r)+12,4*s.b*.98,B,.34)
        if i>=8 and not brk:
            a=[m(x)+12 for x in c]
            for q in range(16): s.add('arp',plk(a[[0,2,1,3,2,0,3,1][q%8]],.2,1700+1500*((i%8)/8)),B+q/4,.5,.6*(-1)**q)
        if i in(4,8,12,20): s.add('fx',crash(),B,.55)
        if i%8==7 or i==19:
            for q in range(8): s.add('clap',snare(.16,200),B+2+q/4,.16+.07*q)
    for b in(8,24,72): s.add('fx',riser(8*s.b,8500)*.3,b)
    M=[(1.5,'E5'),(.5,'G5'),(1,'A5'),(1,'G5'),(2.5,'F5'),(.5,'E5'),(1,'C5'),(1.5,'E5'),(.5,'D5'),(1,'E5'),(1,'G5'),(4,'D5'),(1.5,'E5'),(.5,'G5'),(1,'A5'),(1,'C6'),(2.5,'A5'),(.5,'G5'),(1,'F5'),(1.5,'G5'),(.5,'A5'),(1,'G5'),(1,'E5'),(3,'D5'),(1,'B4')]
    seq(s,'lead',M,lambda n,d:lead(n,d,2000),32,.9); seq(s,'lead',M[:12],lambda n,d:lead(n,d,2400),80,.9); seq(s,'str',[(4,'E5'),(4,'F5'),(4,'G5'),(4,'D5')],strs,64,1.)
    s.pump('pad',K,.75,.42); s.pump('bass',K,.4,.2); s.pump('sub',K,.8,.3); s.pump('arp',K,.35,.3); s.pump('pno',K,.2,.2)
    s.delay('lead',.75,.42,.32); s.delay('arp',.75,.42,.35); s.verb({'pno':.32,'lead':.42,'arp':.4,'pad':.25,'clap':.3,'str':.6,'fx':.4},2.4,.3)
    s.out('n3_quyosh',{'pno':.85,'lead':.72,'kick':.95,'bass':.75,'pad':.9,'hat':1.2,'clap':.8,'arp':.75,'sub':.7},-14,.9,.1)

def marra(): # 4. Marra: epik orkestr + tez elektron zarb, 128
    s=Song(128,24,5); K=[]
    pr=[('E2',['E3','G3','B3','E4']),('C2',['E3','G3','C4','E4']),('G1',['D3','G3','B3','D4']),('D2',['D3','F#3','A3','D4']),('E2',['E3','G3','B3','G4']),('C2',['E3','G3','C4','G4']),('A1',['E3','A3','C4','E4']),('B1',['D#3','F#3','B3','F#4'])]
    for i in range(24):
        B=i*4; r,c=pr[i%8]; L_=min(1,.5+i*.05); dr=i>=8; t=[m(x)+12 for x in c]
        for q in range(16):
            n=[t[0],t[1],t[2],t[3],t[2],t[1],t[2],t[3]][q%8]; ac=q%8 in(0,3,6); s.add('str',spic(n,L_),B+q/4,(1 if ac else .5)*L_,-.35)
            if i>=4: s.add('str',spic(n+12,L_),B+q/4,(.65 if ac else .28),.4)
        for q in range(8): s.add('bass',bass(m(r)+12 if m(r)<33 else m(r),.44*s.b,700+i*50,1.2),B+q/2,.9 if q%2==0 else .6)
        sub(s,m(r),4*s.b,B,.35)
        pad(s,c,1,B,600+i*70,.1,att=.06)
        if i>=4:
            for j,x in enumerate(c): s.add('brass',brass(m(x),1.4*s.b,.05,2300),B,.5,(j-1.5)*.35); s.add('brass',brass(m(x),1.4*s.b,.05,2000),B+1.5,.4,(j-1.5)*.35); s.add('brass',brass(m(x),.9*s.b,.05,2300),B+3,.45,(j-1.5)*.35)
        for q,g in([(0,1),(1.5,.7),(3,.8)] if i<8 else [(0,1),(1.5,.75),(2.5,.5),(3,.85),(3.5,.6),(3.75,.6)]): s.add('taiko',taiko(60 if q in(0,3) else 80,1.2),B+q,g,rng.uniform(-.3,.3))
        if dr:
            for q in range(4): s.add('kick',kick(48,180,.34,30,1.9),B+q,.9); K.append(B+q)
            for q in(1,3): s.add('snare',snare(.32,180,1.),B+q)
            for q in range(16): s.add('hat',hat(),B+q/4,[.34,.14,.26,.16][q%4],.2)
        if i%8==7:
            for q in range(8): s.add('snare',snare(.2,190),B+2+q/4,.25+.09*q); s.add('taiko',tom(110+q*8,.4),B+2+q/4,.5)
        if i in(0,4,8,12,16,20): s.add('fx',crash(3),B,.6); s.add('fx',taiko(42,2.2),B,.8)
    for b in(12,28,60): s.add('fx',riser(4*s.b,8000)*.32,b)
    A=[(1.5,'B4'),(.5,'E5'),(2,'G5'),(1.5,'F#5'),(.5,'E5'),(2,'C5'),(1.5,'D5'),(.5,'G5'),(2,'B5'),(4,'A5'),(1.5,'G5'),(.5,'A5'),(2,'B5'),(1.5,'E5'),(.5,'G5'),(2,'C6'),(2,'A5'),(1,'G5'),(1,'E5'),(4,'F#5')]
    seq(s,'tema',A,lambda n,d:brass(n-12,d,.07,2900),32,.9,.1); seq(s,'tema',A,lambda n,d:strs(n,d,3400),32,.9,-.2)
    seq(s,'tema',A,lambda n,d:brass(n-12,d,.07,3100),64,.9,.1); seq(s,'tema',A,lambda n,d:lead(n,d,3000),64,.8); seq(s,'tema',A,lambda n,d:strs(n+12,d,4200),64,.5,-.3)
    s.pump('bass',K,.5,.22); s.pump('pad',K,.5,.3)
    s.verb({'str':.32,'brass':.35,'tema':.45,'taiko':.35,'snare':.4,'fx':.5},2.5,.35,1.,130)
    s.out('n4_marra',{'tema':.95,'str':1.05,'brass':.62,'taiko':.75,'kick':.85,'snare':.72,'bass':.6,'hat':1.2,'pad':.8,'sub':.6},-14,1.2,.15)

def neon(): # 5. Neon shahar: sokin, sekin retroveyv, 88
    s=Song(88,16); K=[]
    pr=[('F1',['Ab3','C4','Eb4','G4']),('Db2',['Ab3','C4','F4','Ab4']),('Ab1',['Ab3','C4','Eb4','Bb4']),('Eb2',['G3','Bb3','Eb4','F4'])]
    for i in range(16):
        B=i*4; r,c=pr[i%4]; full=i>=2
        pad(s,c,1,B,900+(i%4)*200+(500 if i>=8 else 0),.17,att=.25)
        for q in(0,1.5,2.5): 
            for j,x in enumerate(c): s.add('ep',ebell(m(x),1.3),B+q+j*.02,.5 if q else .72,(j-1.5)*.3)
        for q,n in((0,0),(.75,0),(1.5,0),(2,12),(2.75,0),(3.5,7)): s.add('bass',bass(m(r)+12,.5*s.b,800,1.3) if n==0 else bass(m(r)+12+n,.4*s.b,800,1.3),B+q,.9)
        sub(s,m(r)+12,4*s.b*.97,B,.35)
        if full:
            for q in((0,2.5) if i%2==0 else (0,1.75,2.5)): s.add('kick',kick(46,150,.42,24,1.6),B+q); K.append(B+q)
            for q in(1,3): s.add('snare',snare(.42,165,1.),B+q); s.add('snare',clap(),B+q,.35)
            for q in range(8): s.add('hat',hat(),B+q/2,.34 if q%2==0 else .22,.2)
            s.add('hat',hat(o=True),B+3.5,.35,-.2)
        a=[m(x)+12 for x in c]
        for q in range(16): s.add('arp',plk(a[[0,1,2,3,2,1,3,2][q%8]],.2,1500+800*np.sin(i/16*np.pi)),B+q/4,.42,.6*(-1)**q)
        if i%4==3:
            for j,f in enumerate((160,130,104,82)): s.add('snare',tom(f,.6),B+3+j/4,.8,.5-j*.33)
        if i in(2,8,12): s.add('fx',crash(),B,.5)
    M=[(1,'C5'),(1,'Eb5'),(2,'G5'),(1.5,'F5'),(.5,'Eb5'),(2,'C5'),(1,'Eb5'),(1,'F5'),(1.5,'G5'),(.5,'Bb5'),(3,'G5'),(1,'F5'),(1,'Ab5'),(1,'G5'),(2,'C5'),(1.5,'F5'),(.5,'G5'),(2,'Ab5'),(1,'C6'),(1,'Bb5'),(2,'G5'),(3,'F5'),(1,'Eb5')]
    seq(s,'lead',M,lambda n,d:lead(n,d,1700,.006),32,1.)
    s.add('fx',riser(4*s.b,6500)*.26,4); s.add('fx',riser(4*s.b,6500)*.26,28)
    s.pump('pad',K,.45,.4); s.pump('bass',K,.4,.2); s.delay('lead',.75,.45,.36); s.delay('arp',.75,.45,.36); s.delay('ep',.5,.3,.18)
    s.verb({'snare':.6,'lead':.5,'ep':.4,'arp':.45,'pad':.3,'fx':.5},2.8,.32)
    s.out('n5_neon',{'lead':.75,'ep':.8,'pad':.85,'kick':1.,'snare':.75,'bass':.75,'arp':.6,'hat':1.3,'sub':.6},-14,1.1,.15)

def galaba(): # 6. G'alaba: yorug', ko'tarinki, major, 126
    s=Song(126,24,5); K=[]
    pr=[('D2',['D4','F#4','A4']),('A1',['C#4','E4','A4']),('B1',['D4','F#4','B4']),('G1',['D4','G4','B4'])]
    for i in range(24):
        B=i*4; r,c=pr[i%4]; dr=i>=4 and i not in(16,17); hi=i>=8
        for q in range(8):
            for x in c: s.add('pno',piano(m(x),.35,.9 if q%4 in(0,3) else .55),B+q/2,.34 if q%4 in(0,3) else .2,.1)
        s.add('pno',piano(m(r)+12,1.5,.9),B,.6); s.add('pno',piano(m(r)+24,.8,.8),B+1.5,.4)
        pad(s,[*c,c[0][:-1]+'3'],1,B,1000+i*90,.13,att=.05)
        for q in range(16):
            t=[m(x) for x in c]+[m(c[0])+12]; ac=q%4==0 or q%8==6; s.add('str',spic(t[[0,1,2,3,2,1,2,1][q%8]],.9),B+q/4,.85 if ac else .42,-.35)
            if hi: s.add('str',spic(t[[3,2,1,2][q%4]]+12,.9),B+q/4,.36,.4)
        sub(s,m(r)+(12 if m(r)<34 else 0),4*s.b*.97,B,.36)
        if dr:
            for q in range(4): s.add('kick',kick(49,170,.34,30,1.8),B+q); K.append(B+q); s.add('hat',hat(o=True),B+q+.5,.34,.15)
            for q in(1,3): s.add('snare',snare(.32,195,1.),B+q,.9); s.add('snare',clap(),B+q,.4)
            for q in range(8): s.add('bass',bass(m(r)+12 if m(r)<36 else m(r),.42*s.b,1200,1.1),B+q/2,.9 if q%2 else .65); s.add('hat',hat(),B+q/2,.24,-.2)
        else: s.add('taiko',taiko(60),B,.9); s.add('taiko',taiko(74),B+2,.6)
        if hi:
            for j,x in enumerate(c): s.add('brass',brass(m(x)-12,3.8*s.b,.12,1900),B,.34,(j-1)*.5)
        if i%8==7 or i==3:
            for q in range(8): s.add('snare',snare(.2,200),B+2+q/4,.2+.09*q)
        if i in(4,8,12,18,20): s.add('fx',crash(3),B,.6)
    for b in(8,24,64): s.add('fx',riser(8*s.b,8500)*.3,b)
    A=[(1,'F#5'),(.5,'E5'),(.5,'D5'),(2,'A5'),(1.5,'G5'),(.5,'F#5'),(2,'E5'),(1,'F#5'),(.5,'G5'),(.5,'A5'),(2,'B5'),(1.5,'A5'),(.5,'G5'),(2,'D5'),(1,'F#5'),(.5,'E5'),(.5,'D5'),(2,'A5'),(1.5,'C#6'),(.5,'B5'),(2,'A5'),(1.5,'B5'),(.5,'C#6'),(2,'D6'),(3,'B5'),(1,'A5')]
    seq(s,'lead',A,lambda n,d:lead(n,d,2900),32,.9); seq(s,'lead',A,lambda n,d:strs(n-12,d,3000),32,.7,-.3)
    seq(s,'lead',A[-12:],lambda n,d:lead(n,d,3200),80,.9); seq(s,'lead',A[-12:],lambda n,d:strs(n,d,3800),80,.7,-.3); seq(s,'str2',[(4,'A4'),(4,'A4'),(4,'B4'),(4,'B4')],strs,64,1.)
    s.pump('pad',K,.65,.35); s.pump('bass',K,.45,.2); s.pump('sub',K,.75,.28)
    s.delay('lead',.75,.38,.26); s.verb({'pno':.25,'str':.3,'lead':.4,'brass':.35,'snare':.4,'str2':.6,'fx':.4,'taiko':.35},2.2,.3)
    s.out('n6_galaba',{'lead':.75,'pno':.8,'str':.8,'kick':.92,'snare':.75,'bass':.62,'pad':.85,'hat':1.2,'brass':.6,'sub':.65},-14,.9,.1)
A=dict(quyosh=quyosh,marra=marra,neon=neon,galaba=galaba)
for w in sys.argv[1:] or A: A[w]()
