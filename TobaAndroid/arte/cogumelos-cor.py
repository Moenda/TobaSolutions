# junta as luzes do cena.py com névoa, raios e a cor de cada hora. uso: python cor.py <entrada.exr> <pasta> [luzes]
import sys, numpy as np, OpenEXR
from PIL import Image
from scipy.ndimage import gaussian_filter as G, map_coordinates, zoom
ch={}
for k_,v in OpenEXR.File(sys.argv[1],separate_channels=True).parts[0].channels.items(): ch[k_]=v.pixels.astype(np.float32)
if len(sys.argv)>4: # REMENDO: pedaço renderizado de novo por cima do inteiro (arquivo x0,y0)
    _f,_x,_y=sys.argv[4].split(','); _x,_y=int(_x),int(_y)
    for k_,v in OpenEXR.File(_f,separate_channels=True).parts[0].channels.items():
        q=v.pixels.astype(np.float32); ch[k_]=ch[k_].copy() if k_ in ch else np.zeros_like(ch['alfa.V']); _h,_w=q.shape; _m=np.clip(np.minimum(np.minimum(np.arange(_h),_h-1-np.arange(_h))[:,None],np.arange(_w)[None])/45,0,1).astype(np.float32); z_=ch[k_][_y:_y+_h,_x:_x+_w]; ch[k_][_y:_y+_h,_x:_x+_w]=z_*(1-_m)+q*_m
def cam(n): return np.stack([ch[f'{n}.{c}'] for c in 'RGB'],-1)
A=np.clip(ch.get('alfa.V',ch.get('alfa.X',ch.get('alfa.R'))),0,1); H,W=A.shape; k=W/1440
lum=lambda n: cam(n).mean(-1)
ceu,cheio,casa,brilho=[lum(n) for n in ('ceu','cheio','casa','brilho')]
PELO=1+(cam('pelo') if 'pelo.R' in ch else 0) # cor do Gon e do Killua
D=np.clip(cam('dist'),0,1); passa=D[...,0]; longe=D[...,1]+1-A; fundo=np.clip(D[...,2]+1-A,0,1)
yy,xx=np.mgrid[0:H,0:W].astype(np.float32); u=xx/W; v=yy/H
rng=np.random.default_rng(5)
def cloud(s,seed):
    r=np.random.default_rng(seed); o=np.zeros((H,W),np.float32); a=1
    for i in range(5):
        n=r.random((int(s*2.17*2**i)+3,int(s*2**i)+3)).astype(np.float32); o+=a*zoom(n,(H/(n.shape[0]-2),W/(n.shape[1]-2)),order=3)[:H,:W]; a*=.5
    return (o-o.min())/(o.max()-o.min())
LX,LY=.64,.27
d=np.hypot((u-LX)*1.0,(v-LY)*1.55)
ar=(.06+.62*np.exp(-(d/.30)**2)+.55*np.exp(-(d/.13)**2)+.30*np.exp(-(d/.62)**2))*(1-.45*np.clip((v-.45)/.3,0,1))
ar*=.72+.56*cloud(3,3)
# raios: o clarão que sobra entre os galhos, puxado pra longe da luz
def rays(src,n=70,L=.95):
    s=zoom(src,.25,order=1); h,w=s.shape; Y,X=np.mgrid[0:h,0:w].astype(np.float32); cx,cy=LX*w,(LY-.22)*h; o=np.zeros_like(s); t=0
    for i in range(n):
        f=1-L*i/n; q=.972**i; o+=q*map_coordinates(s,[cy+(Y-cy)*f,cx+(X-cx)*f],order=1,mode='nearest'); t+=q
    o=G(o/t,1.2); return zoom(o,(H/h,W/w),order=1)
furo=G(fundo,1.5*k)
ang=np.arctan2(u-LX,v-(LY-.22)); r1=np.random.default_rng(8).random(400); fi=np.interp(ang,np.linspace(-3.2,3.2,400),np.convolve(r1,[.2,.6,.2],'same')).astype(np.float32)
raio=rays(furo*ar)*(.35+1.3*np.clip(fi-.25,0,1))
nev=1-passa; meio=longe*(1-fundo)
baixa=np.exp(-((v-.60)/.10)**2)*longe*cloud(4,9)
def ramp(x,stops):
    p=[s[0] for s in stops]; return np.stack([np.interp(x,p,[s[1][i] for s in stops]) for i in range(3)],-1).astype(np.float32)
hx=lambda s:np.array([int(s[i:i+2],16)/255 for i in (0,2,4)])**2.2
#            clarão    ar em cima  ar embaixo  céu(rim)  cheio     casa      brilho   força
LUZ={'dia':  ('c8ffd8','2f9c74','1b6f9a','9dffd0','3f9fb0','ffb765','8dffe0',.80),
     'noite':('a5e4ff','2476a0','1c4f9a','86d2ff','2f66b8','ffa24a','6fe9ff',.78),
     'manha':('ffe3c4','c98a7c','4d7f86','ffd2b0','5f8fa0','ffb765','a8ffe6',.85),
     'tarde':('ffd08a','c8662f','5a5470','ffb270','6a6fa0','ffab55','9ff5e6',.82)}
pt=np.zeros((H,W),np.float32)
for i in range(230):
    px=rng.uniform(.25,1);py=rng.uniform(.08,.95);s=rng.choice([1.2,1.8,2.6,5],p=[.5,.3,.15,.05])*k; a=rng.uniform(.15,.9)*(.25 if s>4*k else 1)*(.35+np.exp(-((px-LX)/.25)**2))
    x0,y0=int(px*W),int(py*H); R=int(s*4)+2; ys=slice(max(0,y0-R),y0+R); xs=slice(max(0,x0-R),x0+R); pt[ys,xs]+=a*np.exp(-((xx[ys,xs]-x0)**2+(yy[ys,xs]-y0)**2)/(2*s*s))
for nome in (sys.argv[3].split(',') if len(sys.argv)>3 else LUZ):
    cl,a1,a2,cs,cc,ca,cb,F=LUZ[nome]; cl,a1,a2,cs,cc,ca,cb=map(hx,(cl,a1,a2,cs,cc,ca,cb))
    mix=np.clip((v-.18)/.55,0,1)[...,None]; tom=a1*(1-mix)+a2*mix
    quente=np.clip((d<.28)*(1-d/.28),0,1)[...,None]**1.4
    AR=(ar[...,None]*(tom*(1-.6*quente)+cl*.6*quente)*1.15)
    som=cs*(1-.65*mix)+a2*.9*mix
    im=2.3*(ceu*(.62+.5*longe))[...,None]*som+2.0*(cheio*(.32+.85*longe))[...,None]*cc+1.0*casa[...,None]*ca+1.1*brilho[...,None]*cb
    if 'gatos.R' in ch: im+=1.2*lum('gatos')[...,None]*(hx('ffe9cf' if nome in ('manha','tarde') else 'eaf0ee' if nome=='dia' else 'c3d2f2'))
    im=im*PELO
    n=nev[...,None]; im=im*(1-n)+AR*n*(1-.45*meio[...,None])
    im+=raio[...,None]*(tom*.6+cl*.4)*.55*(.05+.95*longe-.55*meio)[...,None]
    im+=baixa[...,None]*tom*.35
    im+=pt[...,None]*(cl*.6+tom)*.8
    im*=F
    # brilho em volta do que é claro
    im+=.10*np.stack([G(np.clip(im[...,i]-.35,0,3),22*k) for i in range(3)],-1)+.12*np.stack([G(np.clip(im[...,i]-.6,0,3),6*k) for i in range(3)],-1)
    # lado dos apps e bordas no escuro, pra ler
    vg=1-.72*np.clip((.42-u)/.42,0,1)**1.1; vg*=1-.62*np.clip((v-.66)/.34,0,1)**1.1; vg*=1-.35*np.clip((u-.86)/.14,0,1); vg*=1-.5*np.clip((.10-v)/.10,0,1); im*=vg[...,None]
    im=im*1.5; im=im*(2.51*im+.03)/(im*(2.43*im+.59)+.14)
    im=np.clip(im,0,1)**(1/2.2)
    im=im+(im-np.stack([G(im[...,i],1.3*k) for i in range(3)],-1))*.45
    im+=np.random.default_rng(1).normal(0,.006,(H,W,1))
    Image.fromarray((np.clip(im,0,1)*255+.5).astype(np.uint8)).save(f'{sys.argv[2]}/{nome}.png')
if len(sys.argv)<=3:
    for n in ('ceu','cheio','casa','brilho'): Image.fromarray((np.clip(lum(n)*1.5,0,1)**(1/2.2)*255).astype(np.uint8)).save(f'{sys.argv[2]}/g-{n}.png')
