import sys
from syn import *
want=sys.argv[1:]
def seq(s,bus,notes,fn,start=0,g=1.,pan=0.):
    b=start
    for d,n in notes:
        if n is not None: s.add(bus,fn(m(n),d*s.b),b,g,pan)
        b+=d
def env(n,hi,lo,dec): t=np.arange(n)/SR; return lo+(hi-lo)*np.exp(-t*dec)

def tungi():  # 1. Sintveyv, 106
    s=Song(106,20); ch=[('A2',['A3','C4','E4','B4']),('F2',['A3','C4','F4','G4']),('C3',['G3','C4','E4','B4']),('G2',['G3','B3','D4','A4'])]
    last=[('A2',ch[0][1]),('F2',ch[1][1]),('G2',ch[3][1]),('E2',['G#3','B3','E4','B4'])]
    prog=(ch*2+ch+last+ch[:2]+last[2:])[:20]; kicks=[]
    def bass(n,d):
        k=int(d*SR); x=osc('saw',hz(n),k,0)+.6*osc('saw',hz(n)*1.006,k)+.7*osc('sqr',hz(n-12),k,0); return filt(x,env(k,1500,260,14),1.6)*adsr(k,.003,.2,.6,.02)*.5
    def lead(n,d):
        k=int((d+.12)*SR); t=np.arange(k)/SR; f=hz(n)*(1+.0045*np.sin(2*np.pi*5.4*t)*np.clip((t-.18)*4,0,1)); f[:900]*=np.linspace(.97,1,900)
        x=osc('saw',f,k)+osc('saw',f*1.005,k)+.6*osc('sqr',f*.5,k,pw=.3); return filt(x,900+2600*adsr(k,.03,.5,.6,.1),1.1)*adsr(k,.012,.3,.75,.12)*.33
    for i,(r,c) in enumerate(prog):
        B=i*4; k=int(4*s.b*SR+6000)
        l=np.zeros(k,np.float32); rr=l.copy()
        for q in c:
            a,b_=sup(m(q),k,7,.13); l+=a; rr+=b_
        op=1100+(i%4)*260+(900 if i>=12 else 0); e=adsr(k,.12,1.5,.8,.14); s.add('pad',(filt(l,op,.8)*e*.16,filt(rr,op,.8)*e*.16),B)
        for q in range(16): s.add('bass',bass(m(r)+(12 if q%4==2 and q>8 else 0),.23*s.b),B+q/4,.95 if q%4 else .62)
        ar=[m(x)+12 for x in c]; pat=[0,1,2,3,2,1,2,3,0,2,1,3,2,3,1,2]
        for q in range(16):
            k2=int(.2*SR); x=osc('sqr',hz(ar[pat[q]]+(12 if q in(3,11) else 0)),k2,pw=.28); s.add('arp',filt(x,env(k2,2600+1800*np.sin(i/20*np.pi),500,16),1.3)*adsr(k2,.002,.09,.1,.03)*.22,B+q/4,1 if i>1 else .55,.55*(-1)**q)
        if i>=2:
            for q in range(4): s.add('kick',kick(),B+q); kicks.append(B+q)
            for q in range(8): s.add('hat',hat(o=(q%2==1)),B+q/2,.34 if q%2 else .2,.15)
        else:
            s.add('kick',kick(),B); kicks.append(B)
        if i>=4:
            for q in (1,3): s.add('snare',snare(.34,175),B+q,.95)
            for q in range(16): s.add('hat',hat(),B+q/4,.12+.07*(q%4==2),-.2)
        if i%4==3 and i>2:
            for j,(q,f) in enumerate([(3,150),(3.25,150),(3.5,118),(3.75,92)]): s.add('snare',tom(f),B+q,.7,.5-j*.33)
        if i in(4,8,12,16): s.add('fx',crash(),B,.6)
    for b in(12,44): s.add('fx',riser(4*s.b)*.3,b-0)
    A=[(1.5,'E5'),(.5,'D5'),(1,'C5'),(1,'E5'),(2,'A5'),(1,'G5'),(1,'F5'),(1.5,'G5'),(.5,'E5'),(1,'C5'),(1,'D5'),(3,'D5'),(1,'B4')]
    Bm=[(1.5,'E5'),(.5,'D5'),(1,'C5'),(1,'A5'),(2,'C6'),(1,'A5'),(1,'G5'),(1.5,'B5'),(.5,'A5'),(1,'G5'),(1,'D5'),(2,'G#5'),(2,'E5')]
    seq(s,'lead',A+Bm,lead,32)
    seq(s,'lead',[(2,'C5'),(1,'B4'),(1,'A4'),(2,'A4'),(1,'C5'),(1,'F5'),(3,'D5'),(1,'B4'),(4,'E5')],lead,64,.8)
    s.pump('bass',kicks,.55,.24); s.pump('pad',kicks,.6,.4); s.pump('arp',kicks,.3,.25)
    s.delay('lead',.75,.45,.34); s.delay('arp',.75,.4,.3); s.verb({'lead':.4,'pad':.3,'arp':.35,'snare':.55,'fx':.4},2.1,.3)
    s.out('1_tungi_trassa',{'kick':.95,'bass':.8,'pad':1.,'lead':.95,'snare':.8,'hat':1.5},-14,1.2,.15)

def choqqi():  # 2. Epik kino, 96
    s=Song(96,20,6); pr=[('D2',['D3','F3','A3','D4']),('Bb1',['D3','F3','Bb3','D4']),('F2',['C3','F3','A3','C4']),('C2',['C3','E3','G3','C4']),('D2',['D3','F3','A3','F4']),('Bb1',['D3','F3','Bb3','F4']),('G1',['D3','G3','Bb3','D4']),('A1',['C#3','E3','A3','E4'])]; pr=pr+pr+pr[:2]+pr[6:]
    def spic(n,g=1.):
        k=int(.26*SR); x=osc('saw',hz(n),k)+osc('saw',hz(n)*1.007,k)+osc('saw',hz(n)*.994,k)+nz(k)*.12*env(k,1,0,60); return filt(x,env(k,3600*g+400,700,15),.9)*adsr(k,.006,.11,.12,.05)*.3
    def brass(n,d,sw=.25,br=2400):
        k=int((d+.15)*SR); t=np.arange(k)/SR; f=hz(n)*(1+.003*np.sin(2*np.pi*4.8*t)*np.clip(t-.4,0,1)); x=sum(osc('saw',f*q,k) for q in(1,1.004,.9965)); e=np.minimum(t/sw,1)**1.4; return filt(np.tanh(x*.7),250+br*e*(.65+.35*np.exp(-t*1.2)),.9)*adsr(k,.05,1,.85,.15)*.42
    def choir(n,d):
        k=int((d+.5)*SR); t=np.arange(k)/SR; o=0
        for q in range(4): o=o+osc('saw',hz(n)*(1+.004*(q-1.5))*(1+.004*np.sin(2*np.pi*(4.6+q*.3)*t+q)),k)
        return sum(a*filt(o,f,Q,1) for f,Q,a in((720,7,1),(1150,8,.6),(2700,9,.25)))*adsr(k,.35,1,.9,.5)*.3
    osti=[0,7,12,7,3,7,12,7,0,7,14,7,12,7,3,7]
    for i,(r,c) in enumerate(pr):
        B=i*4; lift=min(1,.45+i*.06)
        root=m(c[0])+12; tones=[m(x)+12 for x in c]
        for q in range(16):
            n=[tones[0],tones[2],tones[3],tones[2],tones[1],tones[2],tones[3],tones[2]][q%8]; s.add('str',spic(n,lift),B+q/4,(1. if q%4==0 else .62)*lift,-.35)
            if i>=8: s.add('str',spic(n+12,lift),B+q/4,(.6 if q%4==0 else .32),.4)
        s.add('low',brass(m(r),4*s.b,.08,900),B,.8); s.add('low',brass(m(r)+12,4*s.b,.08,700),B,.5)
        if i>=4:
            for j,x in enumerate(c): s.add('brass',brass(m(x),4*s.b*.97,.5 if i%4 else .2,1500+i*70),B,.42,(j-1.5)*.35)
        for j,x in enumerate(c[1:]): s.add('choir',choir(m(x)+12,4*s.b),B,.5+(.35 if i>=8 else 0),(j-1)*.6)
        s.add('sub',np.sin(2*np.pi*hz(m(r))*T(4*s.b)).astype(np.float32)*adsr(int(4*s.b*SR),.02,1,.8,.1),B,.4)
        hits=[(0,1)] if i<4 else [(0,1),(1.5,.55),(2,.8),(3,.6),(3.5,.7)] if i<8 else [(0,1),(.75,.5),(1.5,.7),(2,.95),(2.75,.5),(3,.7),(3.25,.6),(3.5,.8),(3.75,.75)]
        for q,g in hits: s.add('taiko',taiko(58 if q in(0,2) else 78),B+q,g,rng.uniform(-.3,.3))
        if i>=8:
            for q in range(16): s.add('perc',tom(210,.16),B+q/4,.16+.14*(q%4==0)+.1*(q%8==6),.5*(-1)**q)
            for q in(1,3): s.add('perc',snare(.4,150,.7),B+q,.42)
        if i in(0,4,8,12,16): s.add('fx',crash(3.4),B,.55); s.add('fx',taiko(42,2.4),B,.9)
    for b in(12,28,44,60): s.add('fx',riser(4*s.b,7000)*.32,b)
    th=[(3,'D4'),(1,'E4'),(3,'F4'),(1,'D4'),(2,'A4'),(1,'G4'),(1,'F4'),(4,'E4'),(3,'F4'),(1,'A4'),(3,'D5'),(1,'C5'),(2,'Bb4'),(1,'A4'),(1,'G4'),(4,'A4')]
    seq(s,'tema',th,lambda n,d:brass(n,d,.09,2700),32,.95,.1); seq(s,'tema',th,lambda n,d:brass(n-12,d,.09,2000),32,.55,-.2)
    seq(s,'tema',[(4,'D4'),(4,'F4'),(4,'D4'),(4,'C#4')],lambda n,d:brass(n,d,.3,1800),16,.6)
    s.verb({'str':.35,'brass':.45,'tema':.5,'choir':.7,'taiko':.4,'perc':.4,'fx':.5},3.1,.38,1.,120)
    s.out('2_choqqi',{'taiko':.95,'str':1.15,'brass':.8,'tema':1.,'choir':.75,'low':.6,'perc':.9,'sub':.5},-14,1.5,.2)

def drift():  # 3. Drift (fonk), 132
    s=Song(132,24); roots=['E1','E1','G1','D1','E1','E1','C1','B0']; kicks=[]
    def bell(n,d=.3):
        k=int(.42*SR); t=np.arange(k)/SR; x=osc('sqr',hz(n),k,0)+.75*osc('sqr',hz(n)*1.504,k,0); x=filt(x,hz(n)*2.6,1.3,1)+.35*x; return f32(np.tanh(x*1.6)*(np.exp(-t*9)*.8+np.exp(-t*60)*.6)*np.clip((.42-t)/.03,0,1))*.42
    def b808(n,d):
        k=int(d*SR); t=np.arange(k)/SR; f=hz(n)*(1+.9*np.exp(-t*45)); x=np.sin(2*np.pi*np.cumsum(f)/SR)*adsr(k,.002,1.6,.45,.05); return f32(filt(np.tanh(x*3.6),1900,.7)*.7)
    h1=[(0,'E5'),(1,'E5'),(1.5,'G5'),(2.5,'F#5'),(3,'E5'),(3.5,'D5'),(4,'E5'),(5,'B4'),(5.5,'D5'),(6.5,'E5'),(7,'G5'),(7.5,'A5')]
    h2=[(0,'B5'),(1,'A5'),(1.5,'G5'),(2.5,'A5'),(3,'G5'),(3.5,'E5'),(4,'F#5'),(5,'D5'),(5.5,'F#5'),(6.5,'E5'),(7,'D5'),(7.5,'B4')]
    h3=[(0,'G5'),(1,'G5'),(1.5,'E5'),(2.5,'C5'),(3,'E5'),(3.5,'G5'),(4,'F#5'),(5,'D#5'),(5.5,'F#5'),(6.5,'B5'),(7,'A5'),(7.5,'F#5')]
    for i in range(24):
        B=i*4; r=m(roots[i%8])+12
        full=i>=4 and i not in(14,15)
        if i%2==0:
            for b,n in [h1,h2,h1,h3][(i//2)%4]: s.add('bell',bell(m(n)),B+b,1. if b%1==0 else .75); 
            if i>=16:
                for b,n in [h1,h2,h1,h3][(i//2)%4]: s.add('bell2',bell(m(n)+12),B+b,.32,.4)
        k=int(4*s.b*SR+4000); a=sup(r+24,k,5,.1); e=adsr(k,.3,1,.9,.2); s.add('pad',tuple(filt(x,650+(i%8)*60,.9)*e*.2 for x in a),B); a=sup(r+31,k,5,.1); s.add('pad',tuple(filt(x,650,.9)*e*.13 for x in a),B)
        if full or i>=14:
            for q,d in [(0,1.4),(1.5,.9),(2.5,.45),(3,.9)]: s.add('808',b808(r,d*s.b),B+q)
        if full:
            for q in (0,1.5,2.5) if i%2==0 else (0,.75,1.5,2.5,3.25): s.add('kick',kick(50,210,.32,34,2.4),B+q); kicks.append(B+q)
            for q in(1,3): s.add('clap',clap(),B+q); s.add('clap',snare(.22,210),B+q,.6)
            for q in range(16): s.add('hat',hat(),B+q/4,[.5,.2,.34,.24][q%4],.25)
            if i%4==3:
                for q in range(6): s.add('hat',hat(),B+3+q/6,.25+.05*q,-.3)
            for q in(.5,2.5): s.add('hat',hat(o=True),B+q,.35,-.2)
        elif i>=2 and i<4:
            for q in range(8): s.add('hat',hat(),B+q/2,.3)
        if i in(4,8,16): s.add('fx',crash(),B,.7)
    for b in(8,56): s.add('fx',riser(8*s.b,8500)*.34,b)
    s.pump('808',kicks,.35,.12); s.pump('pad',kicks,.7,.35); s.fx('bell',lambda x:np.tanh(x*1.5)*.8)
    s.delay('bell',.75,.35,.2); s.verb({'bell':.28,'bell2':.5,'clap':.25,'pad':.3,'fx':.35},1.7,.45)
    s.out('3_drift',{'kick':1.,'808':.8,'bell':1.15,'clap':.9,'hat':1.3,'pad':1.1},-13.5,.9,.25)

def rok():  # 4. Rok, 152
    s=Song(152,24)
    def gtr(ns,d,mute=False,bright=.8):
        k=int((d+.04)*SR); x=0
        for n in ns: x=x+pluck(hz(n),k,.16 if mute else 3.2,bright*(.55 if mute else 1),.13)
        t=np.arange(k)/SR; return x*np.clip((k/SR-t)/.03,0,1)
    def amp(x):
        x=bw(x,130,'high'); x=np.tanh(x*9); x=bw(x,[90,5200],'band'); x=np.tanh(x*2.2); x=bw(bw(x,4300,'low',4),95,'high'); return x+.5*filt(x,2300,1.4,1)-.35*filt(x,420,1.,1)
    P=lambda r:[m(r),m(r)+7,m(r)+12]
    # (uzunlik, tovush, bo'g'iq)
    R1=[(.5,'E2',1),(.5,'E2',1),(.5,'G2',0),(.5,'E2',1),(.5,'E2',1),(.5,'A2',0),(1,'G2',0),(.5,'E2',1),(.5,'E2',1),(.5,'D3',0),(.5,'E2',1),(.5,'B2',0),(.5,'A2',0),(.5,'G2',0),(.5,'D2',0)]
    R2=[(1.5,'E2',0),(.5,'E2',1),(1,'E2',0),(.5,'E2',1),(.5,'E2',1),(1.5,'C3',0),(.5,'C3',1),(1,'C3',0),(1,'D3',0),(1.5,'G2',0),(.5,'G2',1),(1,'G2',0),(1,'G2',0),(1.5,'D3',0),(.5,'D3',1),(1,'D3',0),(1,'B2',0)]
    plan=[(R1,0),(R1,8),(R1,16),(R1,24),(R2,32),(R2,48),(R1,64),(R1,72),(R2,80)]
    for ri,(R,st) in enumerate(plan):
        for side in(-1,1):
            b=st
            for d,n,mu in R:
                s.add('gL' if side<0 else 'gR',gtr([m(n)] if mu else P(n),d*s.b*.98,mu),b+rng.uniform(0,.012),.8 if mu else .62); b+=d
        b=st
        for d,n,mu in R:
            k=int(d*s.b*SR); x=pluck(hz(m(n)-(12 if m(n)>=40 else 0)),k,2.5,.5,.2)+.5*filt(osc('saw',hz(m(n)-(12 if m(n)>=40 else 0)),k),420)*adsr(k,.004,.6,.7,.02); s.add('bass',np.tanh(x*1.8).astype(np.float32)*adsr(k,.002,1,.9,.02),b,.55); b+=d
    for k_ in('gL','gR'): s.fx(k_,amp)
    s.bus['gL'][1]*=.18; s.bus['gR'][0]*=.18
    for i in range(24):
        B=i*4
        if i<2:
            for q in range(4): s.add('hat',hat(),B+q,.6)
            if i==1:
                for q in range(8): s.add('dr',snare(.2,200),B+q/2,.3+.08*q)
            continue
        half=8<=i<16 or i>=20
        for q in ((0,.5,1.5,2,2.5) if not half else (0,.75,2,2.75)) if i%2 else ((0,1.5,2,3.5) if not half else (0,1.5,2.5)): s.add('kick',kick(52,190,.3,34,2.),B+q)
        for q in(1,3): s.add('dr',snare(.32,195,1.1),B+q)
        for q in range(8): s.add('hat',hat(o=half),B+q/2,.42 if q%2==0 else .27,.3)
        if i%4==3:
            for j,(q,f) in enumerate([(2.5,170),(2.75,170),(3,130),(3.25,130),(3.5,96),(3.75,96)]): s.add('dr',tom(f,.4,1.8),B+q,.8,.5-j*.2)
        if i in(2,8,12,16,20): s.add('cym',crash(),B,.9,-.3)
        if half and i%2==0: s.add('cym',crash(1.8),B,.45,.3)
    def solo(n,d):
        k=int((d+.05)*SR); t=np.arange(k)/SR; f=hz(n)*(1+.009*np.sin(2*np.pi*5.8*t)*np.clip((t-.22)*4,0,1)); f*=1-.056*np.exp(-t*38); x=osc('saw',f,k)*.7+osc('sqr',f,k,pw=.4)*.3; x=np.tanh(filt(x,2600,.8)*4)*adsr(k,.006,1.2,.8,.05); return bw(filt(x,3400,.8),220,'high')*.45
    seq(s,'solo',[(1.5,'B4'),(.5,'D5'),(1,'E5'),(1,'G5'),(2,'E5'),(1,'D5'),(1,'C5'),(1.5,'D5'),(.5,'B4'),(1,'G4'),(1,'B4'),(3,'A4'),(1,'B4'),(1.5,'E5'),(.5,'F#5'),(1,'G5'),(1,'B5'),(2,'A5'),(1,'G5'),(1,'E5'),(1.5,'G5'),(.5,'A5'),(1,'B5'),(1,'D6'),(4,'B5')],solo,32)
    seq(s,'solo',[(3,'G5'),(1,'F#5'),(3,'E5'),(1,'C5'),(2,'D5'),(2,'B4'),(4,'F#5')],solo,80,.85)
    s.delay('solo',.75,.35,.25); s.verb({'dr':.4,'solo':.35,'gL':.1,'gR':.1,'cym':.2,'kick':.08},1.3,.4)
    s.out('4_motor_rok',{'gL':.62,'gR':.62,'bass':.62,'kick':.95,'dr':.85,'solo':.75,'hat':1.1,'cym':.8},-13.5,.3)

def ipak():  # 5. Ipak yo'li: doira, dutor va zamonaviy bit, 112
    s=Song(112,20); kicks=[]
    def dut(n,d,g=1.): # dutor: ikki tor, ipak tordek yumshoq
        k=int(max(d,.5)*SR); return pluck(hz(n),k,1.3,.5,.22)*np.clip((k-np.arange(k))/2500,0,1).astype(np.float32)*.75
    def dum(): t=T(.6); return f32(np.tanh((sum(a*np.sin(2*np.pi*88*q*t+2.4*(1-np.exp(-34*t)))*np.exp(-t*e) for q,a,e in((1,1,7),(1.59,.4,13),(2.3,.22,18)))+bw(nz(len(t)),[200,2600],'band')*np.exp(-t*70)*.9)*1.4)*np.clip((.6-t)/.05,0,1))
    def tak(): t=T(.2); return f32((sum(a*np.sin(2*np.pi*q*t)*np.exp(-t*e) for q,a,e in((410,.5,38),(655,.4,46),(960,.3,60)))+bw(nz(len(t)),[1800,8000],'band')*np.exp(-t*60)*1.3)*np.clip((.2-t)/.02,0,1))
    def ring(): t=T(.22); return f32(sum(np.sin(2*np.pi*f*t+i) for i,f in enumerate((4710,5630,6890,8120)))*np.exp(-t*24)*.13*(1-np.exp(-t*900)))
    def ney(n,d):
        k=int((d+.12)*SR); t=np.arange(k)/SR; f=hz(n)*(1+.007*np.sin(2*np.pi*5.2*t)*np.clip((t-.25)*3,0,1)); f*=1-.03*np.exp(-t*26); ph=2*np.pi*np.cumsum(f)/SR; x=np.sin(ph)+.32*np.sin(2*ph)+.14*np.sin(3*ph)+filt(nz(k),hz(n)*2,3,1)*.22; return f32(x*adsr(k,.07,.6,.85,.12))*.42
    U=[(0,'D'),(.5,'T'),(.75,'t'),(1,'T'),(1.5,'D'),(2,'D'),(2.5,'T'),(3,'T'),(3.25,'t'),(3.5,'t'),(3.75,'t')]
    M1=[(.5,'D4'),(.25,'Eb4'),(.25,'F#4'),(.5,'G4'),(.5,'F#4'),(.5,'Eb4'),(.5,'F#4'),(1,'D4'),(.5,'A4'),(.25,'Bb4'),(.25,'A4'),(.5,'G4'),(.5,'F#4'),(.5,'G4'),(.5,'Eb4'),(1,'F#4')]
    M2=[(.5,'A4'),(.25,'A4'),(.25,'Bb4'),(.5,'C5'),(.5,'Bb4'),(.5,'A4'),(.5,'G4'),(1,'A4'),(.5,'G4'),(.25,'A4'),(.25,'G4'),(.5,'F#4'),(.5,'Eb4'),(.5,'F#4'),(.5,'Eb4'),(1,'D4')]
    def dutor(M,st,g=1.):
        b=st
        for d,n in M:
            q=0
            while q<d-1e-6:
                acc=1 if q==0 else .5; s.add('dutor',dut(m(n),d*s.b),b+q,g*acc,-.2); s.add('dutor',dut(m('D3') if m(n)<m('G4') else m('A3'),d*s.b),b+q+.015,g*acc*.55,.2); q+=.25
            b+=d
    ro=['D2','D2','C2','D2','G1','G1','Eb2','D2']
    for i in range(20):
        B=i*4; r=m(ro[i%8]); full=i>=4
        for q,h in U:
            if i<1: break
            s.add('doira',dum() if h=='D' else tak(),B+q,(1. if h=='D' else .62 if h=='T' else .34),.12 if h=='D' else -.3); s.add('ring',ring(),B+q,.7 if h!='t' else .4,.35)
        if i%4==3:
            for q in range(8): s.add('doira',tak(),B+3+q/8,.25+.05*q,.3)
        dutor(M1 if (i//2)%2==0 else M2,B,1. if i<12 or i>=16 else .55) if i%2==0 else None
        k=int(4*s.b*SR+5000)
        for x,g in((r+24,1),(r+31,.8),(r+36,.6)):
            a=sup(x,k,5,.09); e=adsr(k,.35,1,.9,.2); s.add('pad',tuple(filt(y,700+(500 if full else 0),.8)*e*.17*g for y in a),B)
        if full:
            for q in range(4): s.add('kick',kick(47,165,.38),B+q,.95); kicks.append(B+q)
            for q in(1,3): s.add('clap',clap(),B+q,.6)
            for q in range(4): s.add('hat',hat(o=True),B+q+.5,.34,.2)
            for q in range(8):
                kk=int(.42*s.b*SR); x=osc('saw',hz(r+(12 if q in(3,7) else 0)),kk,0)+.9*osc('sqr',hz(r),kk,0); s.add('bass',filt(x,env(kk,1000,200,12),1.3)*adsr(kk,.004,.25,.6,.02)*.5,B+q/2,1 if q%2 else .6)
        if i in(4,12): s.add('fx',crash(),B,.6)
    s.add('fx',riser(4*s.b,7500)*.3,12); s.add('fx',riser(4*s.b,7500)*.3,44)
    seq(s,'ney',[(3,'A4'),(.5,'Bb4'),(.5,'C5'),(2,'D5'),(1,'C5'),(1,'Bb4'),(2,'C5'),(.5,'Bb4'),(.5,'A4'),(1,'G4'),(4,'A4'),(2,'Bb4'),(1,'A4'),(1,'G4'),(2,'A4'),(1,'G4'),(1,'F#4'),(2,'G4'),(1,'F#4'),(1,'Eb4'),(4,'D4')],lambda n,d:ney(n+12,d),48)
    seq(s,'ney',[(4,'D4'),(4,'F#4')],lambda n,d:ney(n+12,d),0,.5)
    s.pump('bass',kicks,.6,.26); s.pump('pad',kicks,.5,.35)
    s.delay('ney',.75,.4,.28); s.verb({'ney':.5,'dutor':.3,'doira':.25,'pad':.3,'clap':.3,'ring':.3,'fx':.35},2.,.35)
    s.out('5_ipak_yoli',{'dutor':1.25,'doira':.85,'kick':.85,'bass':.7,'pad':.8,'ney':.62,'clap':.55,'hat':1.1,'ring':1.1},-14,.6,.1)

A=dict(tungi=tungi,choqqi=choqqi,drift=drift,rok=rok,ipak=ipak)
for w in want or A: A[w]()
