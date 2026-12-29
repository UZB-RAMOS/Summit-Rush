#include <math.h>
#include <stdlib.h>
#include <string.h>
#define SR 44100.0f
static unsigned int rs=1; static float rnd(){rs=rs*1664525u+1013904223u;return (float)rs/2147483648.0f-1.0f;}
void svf(float*x,const float*fc,float q,int mode,int n){float a=0,b=0;for(int i=0;i<n;i++){float f=fc[i];if(f>19000)f=19000;float g=tanf(3.14159265f*f/SR),k=1.0f/q,a1=1/(1+g*(g+k)),a2=g*a1,a3=g*a2;float v3=x[i]-b,v1=a1*a+a2*v3,v2=b+a2*a+a3*v3;a=2*v1-a;b=2*v2-b;x[i]=mode==0?v2:mode==1?v1*k:x[i]-k*v1-v2;}}
static float blep(float t,float d){if(t<d){t/=d;return t+t-t*t-1;}if(t>1-d){t=(t-1)/d;return t*t+t+t+1;}return 0;}
void saw(float*o,const float*f,float ph,int n){float p=ph;for(int i=0;i<n;i++){float d=f[i]/SR;o[i]+=2*p-1-blep(p,d);p+=d;if(p>=1)p-=1;}}
void sqr(float*o,const float*f,float pw,float ph,int n){float p=ph;for(int i=0;i<n;i++){float d=f[i]/SR,p2=p+1-pw;if(p2>=1)p2-=1;o[i]+=(p<pw?1:-1)+blep(p,d)-blep(p2,d);p+=d;if(p>=1)p-=1;}}
void pluck(float*o,float f,float decay,float bright,float pick,unsigned seed,int n){rs=seed*7919u+13u;float per=SR/f-0.5f;int N=(int)per;float fr=per-N;float*b=calloc(N+2,4),*c=calloc(N+2,4);float l=0;for(int i=0;i<N;i++){l+=bright*(rnd()-l);b[i]=l;}int pp=(int)(pick*N);for(int i=0;i<N;i++)c[i]=b[i]-b[(i+N-pp)%N];memcpy(b,c,N*4);
 float g=powf(0.001f,1.0f/(f*decay)),prev=0,ap=0,x1=0,C=(1-fr)/(1+fr);int k=0;for(int i=0;i<n;i++){float s=b[k];float y=g*(0.5f*(s+prev));prev=s;float z=C*y+x1-C*ap;x1=y;ap=z;b[k]=z;o[i]+=s;if(++k>=N)k=0;}free(b);free(c);}
void noise(float*o,unsigned seed,int n){rs=seed*104729u+7u;for(int i=0;i<n;i++)o[i]=rnd();}
/* stereo FDN reverb */
void verb(const float*l,const float*r,float*ol,float*or_,float t60,float damp,int n){static const int D[8]={1557,1617,1491,1422,1277,1356,1188,1116};int M[8];float*b[8];float g[8],lp[8]={0};int k[8]={0};for(int j=0;j<8;j++){M[j]=(int)(D[j]*1.9f);b[j]=calloc(M[j],4);g[j]=powf(0.001f,M[j]/(SR*t60));}
 int A[4]={225,556,441,341};float*al[4],*ar[4];int ka[4]={0};for(int j=0;j<4;j++){al[j]=calloc(A[j],4);ar[j]=calloc(A[j],4);}
 for(int i=0;i<n;i++){float a=l[i],c=r[i];for(int j=0;j<4;j++){float s=al[j][ka[j]],w=a+0.6f*s;al[j][ka[j]]=w;a=s-0.6f*w;s=ar[j][ka[j]];w=c+0.6f*s;ar[j][ka[j]]=w;c=s-0.6f*w;if(++ka[j]>=A[j])ka[j]=0;}
 float y[8],s=0;for(int j=0;j<8;j++){float v=b[j][k[j]];lp[j]+=(1-damp)*(v-lp[j]);y[j]=lp[j]*g[j];s+=y[j];}s*=0.25f;ol[i]=y[0]+y[2]-y[4]+y[6];or_[i]=y[1]-y[3]+y[5]+y[7];for(int j=0;j<8;j++){b[j][k[j]]=y[j]-s+(j&1?c:a)*0.3f;if(++k[j]>=M[j])k[j]=0;}}
 for(int j=0;j<8;j++)free(b[j]);for(int j=0;j<4;j++){free(al[j]);free(ar[j]);}}
void comp(float*l,float*r,float thr,float ratio,float att,float rel,float makeup,int n){float e=0;float ca=expf(-1/(att*SR)),cr=expf(-1/(rel*SR));for(int i=0;i<n;i++){float p=fmaxf(fabsf(l[i]),fabsf(r[i]));e=p>e?ca*e+(1-ca)*p:cr*e+(1-cr)*p;float g=e>thr?powf(e/thr,1/ratio-1):1;g*=makeup;l[i]*=g;r[i]*=g;}}
void limit(float*l,float*r,float top,int n){int L=220;float g=1;float cr=expf(-1/(0.12f*SR));float*w=malloc(n*4);for(int i=0;i<n;i++){float p=fmaxf(fabsf(l[i]),fabsf(r[i]));w[i]=p>top?top/p:1;}
 /* sliding min ahead */float cur=1;for(int i=0;i<n;i++){float m=1;for(int j=0;j<L&&i+j<n;j+=4)if(w[i+j]<m)m=w[i+j];if(m<cur)cur+= (m-cur)*0.06f;else cur=cr*cur+(1-cr)*m;float a=l[i]*cur,b=r[i]*cur;l[i]=a>top?top:a<-top?-top:a;r[i]=b>top?top:b<-top?-top:b;}free(w);(void)g;}
