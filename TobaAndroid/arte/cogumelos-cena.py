# 🍄 Floresta do Toba Launcher em 3D (Blender 4.5 como módulo: pip install bpy). Tudo gerado aqui, sem modelo de fora.
# uso: python cena.py <largura> <amostras> <saida.exr>   depois: python cor.py
import bpy, sys, math, random
import numpy as np
from mathutils import Vector
W=int(sys.argv[1]); SPP=int(sys.argv[2]); OUT=sys.argv[3]
Q=1.0
rng=np.random.default_rng(11); random.seed(11)
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene; COL=S.collection
rr=lambda a,b: float(rng.uniform(a,b))

# ---------- ruído ----------
_T=rng.random(65536)
def vn(x,y,z):
    x,y,z=[np.asarray(a,float) for a in np.broadcast_arrays(x,y,z)]
    X,Y,Z=[np.floor(a).astype(np.int64) for a in (x,y,z)]
    f=[a-b for a,b in ((x,X),(y,Y),(z,Z))]; f=[a*a*(3-2*a) for a in f]; o=0
    for i in (0,1):
        for j in (0,1):
            for k in (0,1):
                h=_T[((X+i)*73856093^(Y+j)*19349663^(Z+k)*83492791)&65535]
                o=o+h*(f[0] if i else 1-f[0])*(f[1] if j else 1-f[1])*(f[2] if k else 1-f[2])
    return o*2-1
def fbm(x,y,z,o=4):
    s=0;a=1;t=0
    for i in range(o): s=s+a*vn(x*2**i+i*17,y*2**i,z*2**i);t+=a;a*=.5
    return s/t

# ---------- malha ----------
def obj(name,v,f,mat,smooth=True,link=True,idx=None):
    m=bpy.data.meshes.new(name); v=np.asarray(v,np.float32); f=np.asarray(f,np.int32)
    n=f.shape[1]; m.vertices.add(len(v)); m.vertices.foreach_set('co',v.ravel())
    m.loops.add(f.size); m.loops.foreach_set('vertex_index',f.ravel())
    m.polygons.add(len(f)); m.polygons.foreach_set('loop_start',np.arange(0,f.size,n,dtype=np.int32))
    m.update(calc_edges=True)
    for a in (mat if isinstance(mat,(list,tuple)) else [mat]): m.materials.append(a)
    if idx is not None: m.polygons.foreach_set('material_index',np.asarray(idx,np.int32))
    m.polygons.foreach_set('use_smooth',np.full(len(f),smooth)); m.validate()
    o=bpy.data.objects.new(name,m)
    if link: COL.objects.link(o)
    return o
def grid(nu,nv,wrap=True,off=0):
    i,j=np.meshgrid(np.arange(nu if wrap else nu-1),np.arange(nv-1),indexing='ij'); a=(i%nu)*nv+j; b=((i+1)%nu)*nv+j
    return np.stack([a,b,b+1,a+1],-1).reshape(-1,4)+off
class Pack: # junta muita malha num objeto só
    def __init__(s): s.v=[];s.f=[];s.n=0
    def add(s,v,f): s.v.append(v.reshape(-1,3)); s.f.append(f+s.n); s.n+=len(s.v[-1])
    def make(s,name,mat,**k): return obj(name,np.concatenate(s.v),np.concatenate(s.f),mat,**k)
def frames(P):
    T=np.gradient(P,axis=0); T/=np.linalg.norm(T,axis=1,keepdims=True)+1e-9
    N=np.zeros_like(P); n=np.cross(T[0],[0.3,1,.2]); n/=np.linalg.norm(n)
    for i in range(len(P)):
        n=n-T[i]*np.dot(n,T[i]); n/=np.linalg.norm(n)+1e-9; N[i]=n
    return T,N,np.cross(T,N)
def smooth(P,n):
    P=np.asarray(P,float); t=np.linspace(0,len(P)-1,n); i=np.clip(t.astype(int),0,len(P)-2); u=(t-i)[:,None]
    p0=P[np.clip(i-1,0,None)];p1=P[i];p2=P[i+1];p3=P[np.clip(i+2,None,len(P)-1)]
    return .5*(2*p1+(p2-p0)*u+(2*p0-5*p1+4*p2-p3)*u*u+(3*p1-p0-3*p2+p3)*u**3)
def tube(pk,P,R,seg=10,bark=0,freq=3.,sd=None):
    P=np.asarray(P,float); R=np.broadcast_to(np.asarray(R,float),(len(P),)); T,N,B=frames(P); sd=rr(0,99) if sd is None else sd
    th=np.linspace(0,2*np.pi,seg,endpoint=False)[:,None]; s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))][None]
    r=np.repeat(R[None],seg,0)
    if bark:
        w=th+s*.35
        a=1-np.abs(fbm(np.cos(w)*freq+sd,np.sin(w)*freq,s*.55+sd,3))*2.2
        b=fbm(np.cos(th)*freq*3+sd,np.sin(th)*freq*3,s*2.2,2)
        r=r*(1+bark*(a-.5)+bark*.35*b)
    V=P[None]+r[...,None]*(np.cos(th)[...,None]*N[None]+np.sin(th)[...,None]*B[None])
    pk.add(V,grid(seg,len(P)))

# ---------- materiais (cinza: a cor entra no cor.py) ----------
def mat(name,base,rough=.7,bump=.4,scale=8,moss=0,emit=0,stretch=1,var=.4,spec=.35,trans=0):
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; p=n['Principled BSDF']
    p.inputs['Roughness'].default_value=rough; p.inputs['Specular IOR Level'].default_value=spec
    tc=n.new('ShaderNodeTexCoord'); mp=n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1,1,1/stretch); l.new(tc.outputs['Object'],mp.inputs[0])
    no=n.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=scale; no.inputs['Detail'].default_value=9; no.inputs['Roughness'].default_value=.65; l.new(mp.outputs[0],no.inputs['Vector'])
    ra=n.new('ShaderNodeValToRGB'); e=ra.color_ramp.elements; e[0].position=.32; e[1].position=.7
    e[0].color=(base*(1-var),)*3+(1,); e[1].color=(base*(1+var),)*3+(1,); l.new(no.outputs['Fac'],ra.inputs[0]); col=ra.outputs[0]
    if moss:
        g=n.new('ShaderNodeNewGeometry'); sp=n.new('ShaderNodeSeparateXYZ'); l.new(g.outputs['Normal'],sp.inputs[0])
        n2=n.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value=2.2; n2.inputs['Detail'].default_value=8; l.new(tc.outputs['Object'],n2.inputs['Vector'])
        a=n.new('ShaderNodeMath'); a.operation='ADD'; l.new(sp.outputs[2],a.inputs[0]); l.new(n2.outputs['Fac'],a.inputs[1])
        r2=n.new('ShaderNodeValToRGB'); r2.color_ramp.elements[0].position=.72; r2.color_ramp.elements[1].position=1.0; l.new(a.outputs[0],r2.inputs[0])
        mx=n.new('ShaderNodeMix'); mx.data_type='RGBA'; l.new(r2.outputs[0],mx.inputs[0]); l.new(col,mx.inputs[6]); mx.inputs[7].default_value=(moss,)*3+(1,); col=mx.outputs[2]
    l.new(col,p.inputs['Base Color'])
    if bump:
        b=n.new('ShaderNodeBump'); b.inputs['Strength'].default_value=bump; b.inputs['Distance'].default_value=.06; l.new(no.outputs['Fac'],b.inputs['Height']); l.new(b.outputs[0],p.inputs['Normal'])
    if trans: p.inputs['Transmission Weight'].default_value=0; p.inputs['Subsurface Weight'].default_value=trans; p.inputs['Subsurface Radius'].default_value=(.3,.3,.3)
    if emit: p.inputs['Emission Color'].default_value=(1,1,1,1); p.inputs['Emission Strength'].default_value=emit
    return m
BARK=mat('casca',.15,.85,.9,7,moss=.34,stretch=5); VINE=mat('cipo',.10,.8,.3,20); GROUND=mat('chao',.11,.95,1,6,moss=.26)
STONE=mat('pedra',.20,.38,.8,5,moss=.0,spec=.6); GRASS=mat('grama',.26,.6,0,3); FERN=mat('samambaia',.24,.6,0,3)
CAP=mat('chapeu',.22,.42,.5,5,spec=.5,var=.55,trans=.1); WART=mat('pinta',.9,.7,.5,20); STEM=mat('pe',.42,.75,.6,9,stretch=9,var=.35); GILL=mat('lamela',.38,.8,0,9)
CAT=mat('gato',.014,.5,.25,60,spec=.5); 
def pelagem(m):
    # a luz sai em cinza (claro/escuro do pelo) e a cor vai numa camada à parte, 'pelo', que o cor.py multiplica
    n=m.node_tree.nodes; l=m.node_tree.links; p=n['Principled BSDF']
    at=n.new('ShaderNodeAttribute'); at.attribute_name='tom'; bw=n.new('ShaderNodeSeparateColor'); l.new(at.outputs['Alpha'],p.inputs['Base Color'])
    ao=n.new('ShaderNodeOutputAOV'); ao.aov_name='pelo'; l.new(at.outputs['Color'],ao.inputs[0]); n.remove(bw); return m
pelagem(CAT); GLOW=mat('brilho',.5,.6,0,9,emit=7); LAMP=mat('janela',.5,.5,0,9,emit=9); WOOD=mat('madeira',.16,.8,.8,9,stretch=6)

# ---------- cogumelo ----------
def mush(name,h,R,dome=.6,seg=96,spots=0,gills=90,bend=.0,sw=.13,foot=1.8,glow=False,ring=True,flat=1.0,wave=.03,link=False,capm=None):
    seg=max(20,int(seg*Q)) if seg>40 else seg; sd=rr(0,99); V=[];F=[];M=[]; n=0
    th=np.linspace(0,2*np.pi,seg,endpoint=False)[:,None]
    def add(v,f,m):
        nonlocal n; V.append(v.reshape(-1,3)); F.append(f+n); M.append(np.full(len(f),m)); n+=len(V[-1])
    bx=lambda z: bend*(z/h)**2
    # chapéu: topo, borda enrolada e a volta por baixo
    k=max(10,int(seg*.45)); u=np.linspace(.001,1,k); ch=R*dome
    r=R*np.sin(u*np.pi/2)**(.9*flat); z=ch*np.cos(u*np.pi/2)**1.05
    e=np.linspace(0,1,7)[1:]; r=np.r_[r,R*(1-.05*e)]; z=np.r_[z,-ch*.13*np.sin(e*np.pi*.62)]
    w=1+wave*fbm(np.cos(th)*1.6+sd,np.sin(th)*1.6,0,2)*2.2*(r/R)[None]**2
    b=fbm(np.cos(th)*r*3/R+sd,np.sin(th)*r*3/R,z*2/R,3)*.035*R
    x=np.cos(th)*r*w; y=np.sin(th)*r*w; zz=h+z[None]+b+wave*.9*R*fbm(np.cos(th)*1.3+sd,np.sin(th)*1.3,5,2)*(r/R)[None]**3
    add(np.stack([x+bx(h),y,zz],-1),grid(seg,len(r)),0)
    rim=zz[:,-1:]; rs=R*sw*.8
    t=np.linspace(0,1,6)[None]; rx=(R*.95*w[:,-1:])*(1-t)+rs*t; uz=rim*(1-t)+(h+ch*.10)*t+ch*.10*np.sin(t*np.pi)
    add(np.stack([np.cos(th)*rx+bx(h),np.sin(th)*rx,uz],-1),grid(seg,6),2 if not glow else 4)
    if gills:
        g=max(24,int(gills*Q)); a=np.linspace(0,2*np.pi,g,endpoint=False)[:,None]; t=np.linspace(0,1,7)[None]
        ii=(a[:,0]/(2*np.pi)*seg).astype(int)%seg; rm=rim[ii]; ww=w[ii,-1:]
        rx=(R*.89*ww)*(1-t)+rs*t; top=rm*(1-t)+(h+ch*.10)*t+ch*.10*np.sin(t*np.pi); d=ch*.17*np.sin(np.clip(t*1.05,0,1)*np.pi)**1.1
        up=np.stack([np.cos(a)*rx+bx(h),np.sin(a)*rx,top],-1); lo=up.copy(); lo[...,2]-=d
        v=np.concatenate([up,lo],1); f=[]
        for i in range(6): f.append([i,i+1,i+8,i+7])
        f=(np.array(f)[None]+np.arange(g)[:,None,None]*14).reshape(-1,4); add(v,f,2 if not glow else 4)
    # pé
    m=max(14,int(60*Q)) if seg>40 else 10; s=np.linspace(0,1,m); ss=max(10,seg//2); tt=np.linspace(0,2*np.pi,ss,endpoint=False)[:,None]
    rad=R*sw*(1+(foot-1)*np.exp(-s*5)+.12*np.sin(s*7+sd)-.12*s); rg=1+.05*np.sin(tt*13+3*fbm(np.cos(tt),np.sin(tt),s*3+sd,2))+.10*fbm(np.cos(tt)*1.5+sd,np.sin(tt)*1.5,s*4,3)
    zs=s*(h+ch*.12)-.03*h; add(np.stack([np.cos(tt)*rad*rg+bend*s**2,np.sin(tt)*rad*rg,np.broadcast_to(zs,(ss,m))],-1),grid(ss,m),1)
    if ring:
        q=np.linspace(0,1,8); r0=R*sw*1.0; zr=h*.86; a=1+.12*np.sin(th*9+sd)*q+.1*vn(np.cos(th)*3+sd,np.sin(th)*3,0)*q
        x=np.cos(th)*(r0+R*sw*.62*q**1.3)*a+bend*.64; y=np.sin(th)*(r0+R*sw*.62*q**1.3)*a; z=zr-R*sw*.8*q**1.6+R*sw*.12*np.sin(th*18)*q
        add(np.stack([x,y,z],-1),grid(seg,8),1)
    # pintas em relevo
    made=[]; tries=0
    while len(made)<spots and tries<spots*30:
        tries+=1; uu=rr(.05,.95)**.6; a=rr(0,6.283); rx=R*math.sin(uu*np.pi/2)**(.9*flat); c=np.array([math.cos(a)*rx,math.sin(a)*rx,ch*math.cos(uu*np.pi/2)**1.05])
        sz=R*rr(.035,.105)*(1.1-.45*uu)
        if any(np.linalg.norm(c-p)<(sz+q)*1.25 for p,q in made): continue
        made.append((c,sz)); nn=np.array([c[0]/R**2,c[1]/R**2,c[2]/ch**2+1e-6]); nn/=np.linalg.norm(nn); t1=np.cross(nn,[0,.3,1.]); t1/=np.linalg.norm(t1); t2=np.cross(nn,t1)
        kk=18; a2=np.linspace(0,2*np.pi,kk,endpoint=False)[:,None]; pr=np.linspace(0.02,1,6)[None]; rad=sz*pr*(1+.22*vn(np.cos(a2)*1.7+a*9,np.sin(a2)*1.7,uu*50))
        hh=sz*.42*np.sqrt(np.clip(1-pr**2.6,0,1))+sz*.05*vn(np.cos(a2)*pr*4,np.sin(a2)*pr*4,a*20)-sz*.08
        v=c+np.array([bx(h),0,h])+nn*(hh[...,None]+.02*R)+t1*(np.cos(a2)*rad)[...,None]+t2*(np.sin(a2)*rad)[...,None]; add(v,grid(kk,6),3)
    return obj(name,np.concatenate(V),np.concatenate(F),[capm or CAP,STEM,GILL,WART,GLOW],link=link,idx=np.concatenate(M))

def put(src,x,y,z,s=1,rz=0,tilt=0,ta=0):
    o=bpy.data.objects.new(src.name+'i',src.data); COL.objects.link(o); o.location=(x,y,z); o.scale=(s,s,s*rr(.9,1.12)); o.rotation_euler=(tilt*math.cos(ta),tilt*math.sin(ta),rz); return o

# ---------- chão e caminho ----------
HX,HY=1.75,19.0
def path_x(y): return .15+1.0*np.sin(np.asarray(y)*.33-1.1)*np.clip((17.5-np.asarray(y))/9,0,1)+(HX-.35)*np.clip((np.asarray(y)-3)/14,0,1)**1.3
def gz(x,y):
    x,y=np.broadcast_arrays(np.asarray(x,float),np.asarray(y,float)); d=np.abs(x-path_x(y))
    k=np.clip((d-.75)/2.6,0,1); k=k*k*(3-2*k)
    return .035*y+k*(.75+.10*np.clip(d-3,0,8))+(.10+.35*k)*fbm(x*.55,y*.55,3,4)+.05*k*fbm(x*3,y*3,1,3)
nx,ny=int(420*Q)+60,int(520*Q)+60
xs=np.linspace(-1,1,nx); ys=np.linspace(0,1,ny)**1.7*52+1
Y,X=np.meshgrid(ys,xs); X=X*(4+Y*.75)
obj('chao',np.stack([X,Y,gz(X,Y)],-1).reshape(-1,3),grid(nx,ny,False),GROUND)
stones=[]
for i in range(9):
    a,b=np.meshgrid(np.linspace(0,2*np.pi,40,endpoint=False),np.linspace(1e-4,np.pi-1e-4,24),indexing='ij'); sd=i*7.
    d=np.stack([np.cos(a)*np.sin(b),np.sin(a)*np.sin(b),np.cos(b)],-1); q=np.sign(d)*np.abs(d)**np.array([.75,.75,.55])
    r=1+.22*fbm(d[...,0]*1.2+sd,d[...,1]*1.2,d[...,2]*1.2,3)+.05*fbm(d[...,0]*5+sd,d[...,1]*5,d[...,2]*5,3)
    stones.append(obj('pedra%d'%i,(q*r[...,None]*np.array([.5,.42,.13])).reshape(-1,3),grid(40,24),STONE,link=False))
y=1.6
while y<17.4:
    n=rng.integers(4,6); w=1.5; px=float(path_x(y)); 
    for i in range(n):
        x=px-w/2+w*(i+.5)/n+rr(-.09,.09); yy=y+rr(-.10,.10); o=put(stones[rng.integers(9)],x,yy,float(gz(x,yy))+.02+rr(-.03,.05),w/n*rr(.98,1.2),rr(-.3,.3)+(math.pi if rr(0,1)>.5 else 0),rr(0,.09),rr(0,6))
    y+=.29+rr(-.03,.04)
for _ in range(150):
    y=rr(2,20)**1.; s=1 if rr(0,1)>.5 else -1; x=float(path_x(y))+s*rr(.8,1.35); put(stones[rng.integers(9)],x,y,float(gz(x,y)),rr(.15,.5),rr(0,6),rr(0,.5),rr(0,6))

# ---------- árvores de figueira: miolo + raízes trançadas ----------
def tree(x,y,R,H,strands,lean=0,seg=60,spread=2.6,bark=.22,twist=.5,mt=BARK):
    pk=Pack(); z0=float(gz(x,y)); n=int(150*Q)+40; s=np.linspace(0,1,n)
    cx=x+lean*s**1.4+.25*R*np.sin(s*5+x); cy=y+.2*R*np.sin(s*4+1+x); cz=z0-.4+s*H
    tube(pk,np.stack([cx,cy,cz],-1),R*(.80+.55*np.exp(-s*H/1.4)-.12*s),int(seg*2.2*Q)+20,bark,3.2)
    for i in range(strands):
        a0=2*np.pi*i/strands+rr(-.2,.2); tw=rr(-1,1)*twist+twist*.6; r0=R*rr(.16,.34); fl=rr(.7,1)*spread
        hh=s*H; ang=a0+tw*hh/3+.25*np.sin(hh*rr(.6,1.4)+i); rad=R*(.78+.10*np.sin(hh*rr(.7,1.6)+i*2))+R*.95*np.exp(-hh/.9)
        P=np.stack([cx+np.cos(ang)*rad,cy+np.sin(ang)*rad,cz],-1)
        # a ponta de baixo sai andando pelo chão
        m=int(46*Q)+14; t=np.linspace(1,0,m)[:-1]; L=fl*rr(.7,1.4); wob=rr(-.8,.8)
        ax=ang[0]+wob*t+.4*np.sin(t*5+i); ro=np.hypot(P[0,0]-x,P[0,1]-y)+L*t; gx=x+np.cos(ax)*ro; gy=y+np.sin(ax)*ro
        G=np.stack([gx,gy,gz(gx,gy)+.5*r0*(1-t)+.12*np.sin(t*9+i)*(1-t)*t*2-.10*t-.02],-1); k=int(n*.05)
        A=smooth(np.concatenate([G[::4],P[k::5]]),n+m); rs=np.concatenate([np.linspace(.25,1,m)**.8,np.linspace(1,.75,n)])
        tube(pk,A,r0*rs,int(26*Q)+8,.16,2.2)
    pk.make('arvore',mt); return cx,cy,cz
BR=Pack(); TIPS=[]
def branch(p,ang,L,r,depth,curl=0.,yv=0.):
    n=int(L*26*(.6+.4*Q))+(30 if r<.035 else 16); s=np.linspace(0,1,n); st=L/n; k1=rr(-.9,.9); k2=rr(-1.6,1.6); ph=rr(0,6)
    c=(rr(16,34) if r<.035 else rr(5.5,9.5))*(1 if rr(0,1)>.5 else -1) if curl==0 else curl
    a=ang+np.cumsum((k1*np.sin(s*5+ph)+k2*np.sin(s*11+ph)+c*np.clip(s-.55,0,1)**2*5/ max(L,.5))*st)
    P=np.array(p)+np.stack([np.cumsum(np.cos(a))*st,yv*s*L+.12*np.sin(s*6+ph)*L*.3,np.cumsum(np.sin(a))*st],-1)
    R=r*(1-s)**.75+.006; tube(BR,P,R,int((8+r*70)*Q)+6,.18 if r>.05 else .08,2.)
    for i in range(3,n,max(3,n//9)): TIPS.append((P[i],R[i]))
    if depth:
        for i in range(rng.integers(2,5)):
            j=int(n*rr(.18,.9)); sg=1 if rr(0,1)>.5 else -1; branch(P[j],a[j]+sg*rr(.5,1.25),L*rr(.34,.62),R[j]*rr(.45,.72),depth-1,0,rr(-.3,.3))
A=tree(-2.05,6.4,.78,13,11,lean=.35,seg=90,spread=1.9)
B=tree(2.62,7.9,.55,13,9,lean=-.25,seg=80,spread=1.7)
tree(-3.6,12,.9,16,8,lean=.6); tree(4.7,14.5,.75,17,7,lean=-.4)
def at(T,h): i=int(np.argmin(abs(T[2]-h))); return [T[0][i],T[1][i],T[2][i]]
for h,an,L,r in [(4.3,.35,2.0,.12),(5.3,.75,3.4,.26),(5.9,.25,3.0,.2),(6.6,.6,2.6,.16),(3.4,-.25,.9,.06)]: branch(at(A,h),an,L,r,3 if L>1.5 else 2,0,.1)
for h,an,L,r in [(4.2,math.pi-.2,1.3,.09),(5.2,math.pi-.7,2.3,.2),(6.1,math.pi-.3,2.6,.17),(6.7,math.pi-.1,2.0,.12)]: branch(at(B,h),an,L,r,3 if L>1.5 else 2,0,-.05)
BR.make('galhos',BARK)
# barba-de-velho e cipós pendurados
VN=Pack(); LV=Pack()
for p,r in TIPS:
    meio=.3<p[0]*17/p[1]<3.6
    if p[2]<3.2 or rr(0,1)>(.07 if meio else .24): continue
    for _ in range(rng.integers(1,4)):
        L=rr(.10,.42) if meio or rr(0,1)<.88 else rr(.7,1.7); q=p+rng.normal(0,.04,3); n=9; s=np.linspace(0,1,n)
        P=np.stack([q[0]+.05*L*np.sin(s*5+q[0]*9),q[1]+.04*L*np.cos(s*4+q[2]*5),q[2]-s*L],-1); tube(VN,P,.0042*(1-.6*s),4)
        if L>.6:
            for i in range(int(L*16)):
                j=rr(.05,1); c=np.array([np.interp(j,s,P[:,k]) for k in range(3)]); a=rr(0,6.28); w=rr(.018,.04); d=np.array([math.cos(a),math.sin(a)*.6,-.7]); e=np.array([-math.sin(a),math.cos(a),0])
                LV.add(np.array([c,c+d*w+e*w*.5,c+d*w*2.2,c+d*w-e*w*.5]),np.array([[0,1,2,3]]))
VN.make('barba',VINE); LV.make('folhas',FERN,smooth=False)
# árvores ao longe, na névoa
FAR=Pack()
for i in range(46):
    y=rr(25,62); x=rr(-.42,.42)*y*.9
    if abs(x-HX*1.2)<1.2 and y<34: continue
    R=rr(.22,.75); s=np.linspace(0,1,30); z=float(gz(x,min(y,50)))-1; tube(FAR,np.stack([x+rr(-1.5,1.5)*s**2+.2*np.sin(s*7+i),np.full(30,y),z+s*44],-1),R*(1+1.2*np.exp(-s*16)-.3*s),14,.12)
    for _ in range(3):
        h=rr(6,26); sg=1 if rr(0,1)>.5 else -1; t=np.linspace(0,1,12); L=rr(1.5,5); tube(FAR,np.stack([x+sg*L*t,np.full(12,y),z+h+L*.7*t**1.5+.2*np.sin(t*8)],-1),R*.3*(1-t)+.01,6)
FAR.make('longe',BARK)

# ---------- casa-cogumelo ----------
hz=float(gz(HX,HY))
casa=mush('casa',5.7,3.15,.68,240,spots=54,gills=200,bend=-.25,sw=.255,foot=2.0,link=True,wave=.05); casa.location=(HX,HY,hz-.1)
rk=Pack()
for i in range(13):
    a=2*np.pi*i/13+rr(-.15,.15)
    if abs((a-1.5*np.pi+np.pi)%(2*np.pi)-np.pi)<.34: continue
    L=rr(1.6,3.1); t=np.linspace(0,1,40); rad=.75+.45*t+L*t**1.7; an=a+rr(-.5,.5)*t+.2*np.sin(t*6+i); x=HX+np.cos(an)*rad; y=HY+np.sin(an)*rad
    z=np.maximum(gz(x,y)-.03,hz+2.6*(1-t)**3.2*rr(.6,1)); tube(rk,np.stack([x,y,z],-1),rr(.16,.30)*(1-t)**.6*np.clip(t*5+.02,0,1)**.6+.01,20,.18,2)
rk.make('raizes',BARK)
def face(z): return .835*(1+1.0*math.exp(-z/5.7*5)-.12*z/5.7)  # raio do pé nessa altura
def arch(w,h,yoff,z0,x0,mat,frame=.07,round_=False,bars=True):
    a=np.linspace(0,np.pi,24) if not round_ else np.linspace(0,2*np.pi,40)
    if round_: pts=np.stack([np.cos(a)*w/2,np.sin(a)*w/2+h/2],-1)
    else: pts=np.concatenate([[[w/2,0]],np.stack([np.cos(a)*w/2,np.sin(a)*w/2+h-w/2],-1),[[-w/2,0]]])
    c=np.array([[0,h/2]]); v=np.concatenate([c,pts]); V=np.stack([x0+v[:,0],np.full(len(v),yoff),z0+v[:,1]],-1); n=len(pts)
    obj('luz',V,np.array([[0,i,i+1] for i in range(1,n)]),mat)
    fr=Pack(); P=np.stack([x0+pts[:,0],np.full(n,yoff-.03),z0+pts[:,1]],-1); tube(fr,P,frame,10,.1)
    if bars:
        for q in ([[x0,yoff-.05,z0],[x0,yoff-.05,z0+h]],[[x0-w/2,yoff-.05,z0+h/2],[x0+w/2,yoff-.05,z0+h/2]]): tube(fr,np.linspace(*map(np.array,q),4),frame*.38,6)
    fr.make('batente',WOOD)
arch(.92,1.55,HY-1.63,hz+.12,HX-.05,LAMP,.10,bars=False); arch(.52,.52,HY-1.06,hz+2.55,HX-.10,LAMP,.06,True); arch(.34,.34,HY-.95,hz+3.75,HX+.26,LAMP,.045,True)
# porta entreaberta por cima da luz: ripa escura de um lado
dv=Pack()
for i in range(4): x=HX-.42+i*.13; tube(dv,np.linspace([x,HY-1.72-.05*i,hz+.12],[x,HY-1.72-.05*i,hz+1.25+.12*i],4),.07,8,.1)
dv.make('porta',WOOD)
for i in range(4): put(stones[i],HX-.1+rr(-.05,.05),HY-2.0-i*.33,hz+.10-i*.07,1.5,0)

# ---------- cogumelos soltos ----------
kinds=[mush('m%d'%i,*a[:2],a[2],72,spots=a[3],gills=70,bend=a[4],sw=a[5],foot=a[6],ring=a[7],flat=a[8],wave=a[9]) for i,a in enumerate([
 (1.0,.42,.62,16,.10,.12,2.0,True,1,.05),(.8,.55,.32,0,-.12,.08,1.8,False,.8,.10),(1.2,.30,1.15,0,.15,.12,1.6,True,1.2,.04),(.55,.46,.55,12,.05,.17,2.3,False,1,.06),
 (.9,.62,.22,0,.10,.07,1.8,False,.75,.16),(1.3,.36,.8,20,-.2,.10,1.9,True,1,.05),(.7,.28,1.0,0,.12,.10,1.5,False,1.3,.05)])]
glows=[mush('g%d'%i,h,R,d,48,gills=44,bend=b,sw=.09,foot=1.4,glow=True,ring=False,wave=.05) for i,(h,R,d,b) in enumerate([(.9,.24,.9,.1),(.7,.30,.55,-.1),(1.1,.2,1.2,.15)])]
def spot(x,y,s,src,sink=.03): put(src,x,y,float(gz(x,y))-sink,s,rr(0,6.28),rr(0,.22),rr(0,6.28))
for x,y,s,k in [(2.05,5.0,1.0,0),(-1.2,5.6,.95,1),(3.0,10.4,2.4,5),(-1.9,11.5,2.6,0),(-3.4,15.5,3.6,2),(4.9,16.5,3.4,1),(4.0,13.2,1.9,3),(-.6,9.4,.9,3),(-1.55,8.3,1.35,5),(2.6,6.1,.6,4),(-2.2,14.0,1.8,4),(5.3,21,4.6,0),(-2.6,22,5.0,5),(-5,27,6.5,1),(6.6,28,6.0,2)]: spot(x,y,s,kinds[k])
for _ in range(95):
    y=3+rr(0,1)**1.3*18; sd=1 if rr(0,1)>.5 else -1; cx=float(path_x(y))+sd*(1.0+abs(rng.normal(0,1.0))); k=rng.integers(7); b=rr(.16,.5)*(1+.03*y)
    for _ in range(rng.integers(2,7)): spot(cx+rng.normal(0,.22),y+rng.normal(0,.22),b*rr(.45,1.15),kinds[k])
for _ in range(34):
    y=3.0+rr(0,1)**1.4*13; sd=1 if rr(0,1)>.5 else -1; cx=float(path_x(y))+sd*(.85+abs(rng.normal(0,.55)))
    for _ in range(rng.integers(2,6)): spot(cx+rng.normal(0,.14),y+rng.normal(0,.14),rr(.18,.46),glows[rng.integers(3)])
# orelha-de-pau nos troncos
for T,x0,sg,yy in ((A,-2.05,1,6.4),(B,2.62,-1,7.9)):
    for _ in range(26):
        h=rr(.8,5.4); p=at(T,h); a=(-1.57 if rr(0,1)<.7 else 0)+rr(-.7,.7); a=a if sg>0 else (math.pi-a if a>-.8 else a); R=.78 if sg>0 else .56
        o=put(kinds[4 if rr(0,1)<.6 else 1],p[0]+math.cos(a)*R,p[1]+math.sin(a)*R,h-.35,rr(.22,.55),rr(0,6)); o.scale=(o.scale[0],o.scale[1],o.scale[2]*.45)

# ---------- capim, samambaia ----------
def blades(name,n,h,mt,spreadr=.16):
    pk=Pack()
    for _ in range(n):
        a=rr(0,6.28); L=h*rr(.45,1.15); w=rr(.004,.010); b=rr(.2,1.0)*L; s=np.linspace(0,1,6); d=np.array([math.cos(a),math.sin(a)]); o=rng.normal(0,spreadr*.5,2); e=np.array([-d[1],d[0]])
        c=np.stack([o[0]+d[0]*b*s**2,o[1]+d[1]*b*s**2,L*(s-.28*s**3)],-1); ww=(w*(1-s)**.7)[:,None]*np.array([*e,0])
        v=np.concatenate([c-ww,c+ww]); pk.add(v,np.array([[i,i+1,i+7,i+6] for i in range(5)]))
    return pk.make(name,mt,link=False)
def fern(name,nf,L):
    pk=Pack()
    for i in range(nf):
        a=2*np.pi*i/nf+rr(-.3,.3); d=np.array([math.cos(a),math.sin(a),0]); e=np.array([-d[1],d[0],0]); l=L*rr(.7,1.1); m=40; s=np.linspace(0,1,m)
        c=d*(l*.85*s)[:,None]+np.array([0,0,1])*(l*(1.15*s-1.05*s**2.2))[:,None]; tube(pk,c,.006*(1-s)+.001,4)
        for j in range(2,m):
            w=l*.26*math.sin(min(1,s[j]*1.25+.12)*np.pi)**.8*(1-s[j]*.4)+.004
            for sg in (-1,1):
                t=e*sg*w+d*w*.35+np.array([0,0,-w*.28]); u=d*l*.0095; pk.add(np.array([c[j]-u,c[j]+t*.5-u*1.1,c[j]+t,c[j]+t*.5+u*1.1]),np.array([[0,1,2,3]]))
    return pk.make(name,mt:=FERN,smooth=False,link=False)
tufts=[blades('t%d'%i,34,h,GRASS) for i,h in enumerate((.28,.36,.45,.6,.8))]; ferns=[fern('f%d'%i,n,L) for i,(n,L) in enumerate(((9,.7),(11,.55),(8,.95),(12,.8)))]
for _ in range(9500):
    y=1.4+rr(0,1)**1.25*26; x=float(path_x(y))+rng.normal(0,1)*(1.6+.14*y); d=abs(x-path_x(y))
    if d<.72+rr(0,.25) and y<17.4: continue
    put(tufts[min(4,int(abs(rng.normal(0,1.6))))],x,y,float(gz(x,y))-.02,rr(.6,1.25),rr(0,6.28),rr(0,.25),rr(0,6))
for _ in range(420):
    y=1.8+rr(0,1)*14; x=float(path_x(y))+rr(-.8,.8); put(tufts[rng.integers(2)],x,y,float(gz(x,y))+.02,rr(.18,.42),rr(0,6.28),rr(0,.3),rr(0,6))
for _ in range(330):
    y=2.2+rr(0,1)**1.2*20; sd=1 if rr(0,1)>.5 else -1; x=float(path_x(y))+sd*(1.25+abs(rng.normal(0,1.5)));
    if 7<y<9.6 and .2<x<2.4: continue
    put(ferns[rng.integers(4)],x,y,float(gz(x,y))-.03,rr(.5,1.25)*min(1,.35+y*.09),rr(0,6.28),rr(0,.25),rr(0,6))

# ---------- Gon e Killua, de costas, na pedra ----------
def mistura(a,b,k): return a+(b-a)*np.clip(k,0,1)[...,None]
def risco(x,larg=.5): # 1 no meio da listra, 0 fora, com borda macia
    c=np.abs(((x+.5)%1)-.5)*2; return np.clip((larg-c)/.22+.5,0,1)
def base(c,p): return np.broadcast_to(np.array(c),p.shape)
GOLA=.555 # altura do pescoço
def cor_gon(p,q,t): # tigrado: marrom e bege com risco preto, costas escuras, gola bege, cauda de pluma preta
    x,y,z=p.T; ax=np.abs(x); w=fbm(x*7+3,y*7,z*7,3); w2=fbm(x*26,y*26,z*15+5,2)
    marrom=(.23,.140,.078); bege=(.50,.36,.225); preto=(.026,.019,.014)
    c=mistura(base(marrom,p),np.array(bege),.28+1.5*w+.5*w2)
    if q==0:
        k=risco(z*11.5+ax*4.2+w*1.7,.50)*np.clip((ax-.02)/.03,0,1)*np.clip(.95+1.5*w2,.35,1)       # riscos quebrados descendo pelo lado
        k=np.maximum(k,np.clip((.052+.05*w+.03*w2-ax)/.03,0,1)*np.clip((GOLA-.04-z)/.05,0,1)*.92)      # costas escuras
        g=np.exp(-((z-GOLA)/.055)**2); c=mistura(c,np.array(bege),g*.75); k=k*(1-.72*g)
        k=np.maximum(k,risco(x*19+w,.36)*np.clip((z-.585)/.03,0,1)*.9)
    elif q==1:
        k=risco(x*22+w*.9,.50)*np.clip((z-.735)/.04,0,1)*np.clip((.115-ax)/.02,0,1)                    # riscos do cocuruto
        k=np.maximum(k,risco(z*15+ax*8+w,.36)*np.clip((ax-.085)/.03,0,1)*.8); c=mistura(c,np.array(bege),np.clip((.735-z)/.05,0,1)*.6)
    elif q in (2,3): c=mistura(base((.25,.175,.115),p),np.array(bege),np.clip(1-np.abs(t-.35)*4,0,1)*.4); k=np.clip((t-.66)*2,0,.6)
    else: k=np.clip(np.maximum(risco(t*7.5+w*.5,.55)*.85,(t-.35)*2.0),0,1); c=mistura(c,np.array((.36,.33,.30)),.35+w2)
    return mistura(c,np.array(preto),k*.95)
def cor_killua(p,q,t): # guaxinim: gola branca, manto cinza acastanhado fumê, orelha e cauda escuras
    x,y,z=p.T; ax=np.abs(x); w=fbm(x*6+9,y*6,z*6,3); w2=fbm(x*30,y*30,z*9+5,2)
    creme=(.80,.755,.70); cinza=(.125,.111,.103); escuro=(.055,.047,.043)
    if q==0:
        m=np.clip((.185-ax+w*.12)/.10,0,1)*np.clip((GOLA-.025-z+w*.05)/.03,0,1); c=mistura(base(creme,p),np.array(cinza),m*(.86+.8*w2)+.04)
        k=np.exp(-((z-.475+.25*ax)/.030)**2)*np.clip((.13-ax+w*.06)/.05,0,1)*.80                      # mancha escura no ombro
        k=np.maximum(k,np.clip((.055-ax+w*.05)/.05,0,1)*np.clip((.46-z)/.05,0,1)*(.38+.9*w2))            # fumê na espinha
        k=np.maximum(k,risco(z*13+ax*5+w,.36)*np.clip((.24-z)/.06,0,1)*np.clip((ax-.09)/.04,0,1)*.38)  # risquinho apagado na anca
        return mistura(c,np.array(escuro),np.clip(k,0,.9))
    if q==1:
        c=mistura(base(creme,p),np.array((.42,.385,.35)),np.clip((z-.745+w*.05)/.04,0,1)*.85); k=risco(x*21+w*.8,.40)*np.clip((z-.745)/.04,0,1)*np.clip((.105-ax)/.02,0,1)*.72
        return mistura(c,np.array(escuro),k)
    if q in (2,3): return mistura(base((.27,.235,.21),p),np.array(escuro),np.clip(np.abs(t-.35)*1.7-.15,0,.75))
    return mistura(base((.17,.142,.125),p),np.array(escuro),.45+t*.8+.5*w2)
def cat(x,y,z,s,tail,look,rz,pinta):
    # perfil de gato sentado: anca larga, ombro, pescoço curto e cabeça com bochecha
    zz=np.array([0,.03,.10,.20,.32,.44,.54,.62,.68]); wx=np.array([.02,.17,.225,.225,.19,.155,.135,.112,.09]); wy=np.array([.02,.20,.25,.24,.20,.165,.14,.115,.09]); oy=np.array([0,0,0,.01,.04,.08,.10,.11,.12])
    t=np.linspace(0,.68,60); a=np.linspace(0,2*np.pi,72,endpoint=False)[:,None]
    f=lambda q: smooth(np.stack([zz,q],-1),400)
    g=lambda q: np.interp(t,f(q)[:,0],f(q)[:,1])[None]
    # coxas saltando dos lados
    coxa=1+.13*np.exp(-((np.abs(np.cos(a))-.95)/.35)**2)*np.exp(-((t-.12)/.09)**2)
    parts=[]
    parts.append(np.stack([np.cos(a)*g(wx)*coxa+look*.015*(t/.68)**2,np.sin(a)*g(wy)+g(oy),np.broadcast_to(t,(72,60))],-1))
    b=np.linspace(1e-3,np.pi-1e-3,40)[None]; H=np.array([look*.02,.125,.765])
    ch=1+.12*np.exp(-((b-1.95)/.45)**2)*np.abs(np.cos(a))**2  # bochecha
    parts.append(H+np.stack([np.cos(a)*np.sin(b)*.148*ch,np.sin(a)*np.sin(b)*.125,np.cos(b)*np.ones_like(a)*.118],-1))
    for sg in (-1,1): # focinho não aparece de costas; orelha em concha
        e0=H+np.array([sg*.088,-.01,.062]); tip=e0+np.array([sg*.050,-.015,.190]); u=np.linspace(0,1,24)[None]
        c=e0*(1-u[...,None])+tip*u[...,None]; rad=.072*(1-u)**.72+.0015
        parts.append(c+np.stack([np.cos(a)*rad,np.sin(a)*rad*.42-.02*np.cos(a)**2*(1-u),np.zeros_like(rad*a)-np.abs(np.cos(a))*.02*(1-u)],-1))
    P=smooth(tail,70); T=Pack(); tube(T,P,np.interp(np.linspace(0,1,70),[0,.3,.8,1],[.045,.058,.056,.022]),24); parts.append(T.v[0].reshape(24,70,3))
    body=Pack(); fur=Pack(); cb=[]; cf=[]
    for q,p in enumerate(parts):
        nu,nv,_=p.shape; body.add(p,grid(nu,nv)); tv=np.broadcast_to(np.linspace(0,1,nv)[None],(nu,nv)).ravel(); cp=pinta(p.reshape(-1,3),q,tv); cb.append(cp*.8)
        du=np.roll(p,-1,0)-np.roll(p,1,0); dv=np.gradient(p,axis=1); n=np.cross(du,dv); n/=np.linalg.norm(n,axis=-1,keepdims=True)+1e-9
        cen=p.mean(0,keepdims=True); n*=np.sign((n*(p-cen)).sum(-1).mean())
        flow=-dv/(np.linalg.norm(dv,axis=-1,keepdims=True)+1e-9) if q==0 else dv/(np.linalg.norm(dv,axis=-1,keepdims=True)+1e-9)
        area=np.linalg.norm(du,axis=-1)*np.linalg.norm(dv,axis=-1); w=(area/area.sum()).ravel(); N=int([30000,12000,2600,2600,17000][q]*max(Q,.6)); k=rng.choice(nu*nv,N,p=w)
        p0=p.reshape(-1,3)[k]+rng.normal(0,.003,(N,3)); nn=n.reshape(-1,3)[k]; fl=flow.reshape(-1,3)[k]; L=(rng.uniform(.6,1.25,N)*[.042,.030,.016,.016,.092][q]*(1+.7*np.exp(-((p0[:,2]-GOLA)/.06)**2)*(q==0)))[:,None]
        d1=nn*.62+fl*.9+rng.normal(0,.16,(N,3)); d1/=np.linalg.norm(d1,axis=1,keepdims=True); d2=nn*.22+fl+rng.normal(0,.12,(N,3))-np.array([0,0,.15]); d2/=np.linalg.norm(d2,axis=1,keepdims=True)
        side=np.cross(d1,nn+1e-6); side/=np.linalg.norm(side,axis=1,keepdims=True)+1e-9; ww=.0016
        a0=p0; a1=p0+d1*L*.55; a2=a1+d2*L*.55; v=np.stack([a0-side*ww,a0+side*ww,a1-side*ww*.8,a1+side*ww*.8,a2-side*ww*.15,a2+side*ww*.15],1)
        cs=pinta(p0,q,tv[k])*rng.normal(1,.16,(N,1)).clip(.55,1.5); cf.append((cs[:,None]*np.array([.78,.78,1,1,1.3,1.3])[None,:,None]).reshape(-1,3))
        fur.add(v,(np.array([[0,1,3,2],[2,3,5,4]])[None]+np.arange(N)[:,None,None]*6).reshape(-1,4))
    for sg in (-1,1): # bigode aparecendo dos lados
        for i in range(5):
            o=H+np.array([sg*.10,.09,-.035-.008*i]); u=np.linspace(0,1,10); tube(fur,np.stack([o[0]+sg*u*.16,o[1]+.02*u,o[2]+(.045-.028*i)*u-.03*u*u],-1),.0011*(1-.8*u),4); cf.append(np.full((40,3),.55))
    for pk,nm,cc in ((body,'gato',cb),(fur,'pelo',cf)):
        o=pk.make(nm,CAT); cc=np.concatenate(cc); y_=cc.mean(1,keepdims=True); assert len(cc)==len(o.data.vertices)
        o.data.attributes.new('tom','FLOAT_COLOR','POINT').data.foreach_set('color',np.concatenate([cc/y_-1,y_],1).astype(np.float32).ravel())
        o.location=(x,y,z); o.scale=(s,)*3; o.rotation_euler=(0,0,rz)
CX,CY=1.18,8.3; cz=float(gz(CX,CY))
rock=put(stones[3],CX,CY,cz+.10,1.0,.2); rock.scale=(1.75,1.5,2.7); rock.data=rock.data.copy(); rock.data.materials.clear(); rock.data.materials.append(BARK)
top=cz+.42
cat(CX-.27,CY,top,1.0,[[-.02,-.20,.05],[-.20,-.29,.03],[-.33,-.24,.05],[-.37,-.16,.13],[-.31,-.13,.20]],1,-.12,cor_gon)
cat(CX+.30,CY+.03,top,.84,[[.0,-.19,.05],[.16,-.30,.03],[.27,-.33,-.05],[.30,-.34,-.20],[.24,-.34,-.33],[.29,-.34,-.42]],-1,.2,cor_killua)

# ---------- luz ----------
def lamp(kind,loc,to,power,size,group,**k):
    d=bpy.data.lights.new(group,kind); d.energy=power
    if kind=='AREA': d.shape='DISK'; d.size=size
    elif kind=='SUN': d.angle=size
    else: d.shadow_soft_size=size
    o=bpy.data.objects.new(group,d); COL.objects.link(o); o.location=loc; o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); o.lightgroup=group; return o
VL=S.view_layers[0]
for g in ('ceu','cheio','casa','brilho','gatos'): VL.lightgroups.add(name=g)
lamp('SUN',(3.0,40,26),(0,4,0),5.0,.09,'ceu'); lamp('AREA',(2,36,15),(1,6,1),9000,14,'ceu')
lamp('AREA',(1.5,11,17),(1.2,12,0),1500,7,'cheio'); lamp('AREA',(-3,-3,7),(1,12,2),260,4,'cheio')
lamp('POINT',(HX-.05,HY-2.5,hz+1.0),(0,0,0),90,.3,'casa'); lamp('POINT',(HX-.1,HY-1.7,hz+3.4),(0,0,0),22,.15,'casa')
# luz neutra que só pega nos gatos: sem ela a mata pinta tudo de uma cor e o pelo some
gl=lamp('AREA',(-1.1,3.2,4.6),(1.2,8.3,1.3),95,1.6,'gatos'); so=bpy.data.collections.new('so_gatos')
for o in COL.objects:
    if o.type=='MESH' and o.data.materials[:1]==[CAT]: so.objects.link(o)
gl.light_linking.receiver_collection=so
lamp('AREA',(.9,10,5.5),(-2,6.2,3),70,2.5,'ceu'); lamp('AREA',(.4,11,5.5),(2.6,7.9,3),50,2.5,'ceu')
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(1,1,1,1); w.node_tree.nodes['Background'].inputs[1].default_value=.035; w.lightgroup='cheio'
for o in COL.objects:
    if o.name.startswith('luz'): o.lightgroup='casa'
    elif o.name.startswith('g') and o.type=='MESH' and o.data.name[0]=='g' and o.data.name[1:2].isdigit(): o.lightgroup='brilho'
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); COL.objects.link(co); S.camera=co; cam.sensor_fit='VERTICAL'; cam.angle=math.radians(58); co.location=(0,0,1.95); co.rotation_euler=(math.radians(93),0,0); cam.clip_end=300

S.render.engine='CYCLES'; C=S.cycles; C.samples=SPP; C.use_adaptive_sampling=True; C.adaptive_threshold=.02; C.max_bounces=5; C.diffuse_bounces=3; C.use_denoising=False; C.caustics_reflective=C.caustics_refractive=False; C.sample_clamp_indirect=4
S.render.resolution_x=W; S.render.resolution_y=round(W*3120/1440); S.render.film_transparent=True; S.render.threads_mode='AUTO'; S.render.use_persistent_data=False
# distância suavizada junto com a imagem (R: quanto a névoa deixa passar, G: 0 perto e 1 longe, B: fundo)
VL.use_pass_normal=False; VL.cycles.denoising_store_passes=True; av=VL.aovs.add(); av.name='dist'; av.type='COLOR'; av=VL.aovs.add(); av.name='pelo'; av.type='COLOR'
for m in bpy.data.materials:
    n=m.node_tree.nodes; l=m.node_tree.links; cd=n.new('ShaderNodeCameraData'); ao=n.new('ShaderNodeOutputAOV'); ao.aov_name='dist'; cb=n.new('ShaderNodeCombineColor')
    def mt(op,a,b,clamp=False):
        q=n.new('ShaderNodeMath'); q.operation=op; q.use_clamp=clamp
        for k,v in enumerate((a,b)):
            if isinstance(v,(int,float)): q.inputs[k].default_value=v
            else: l.new(v,q.inputs[k])
        return q.outputs[0]
    d=cd.outputs['View Distance']
    l.new(mt('EXPONENT',mt('MULTIPLY',mt('MAXIMUM',mt('SUBTRACT',d,7.),0.),-1/20.),0.),cb.inputs[0]); l.new(mt('DIVIDE',mt('SUBTRACT',d,6.),12.,True),cb.inputs[1]); l.new(mt('GREATER_THAN',d,30.),cb.inputs[2]); l.new(cb.outputs[0],ao.inputs[0])
# cada luz sai limpa de grão, numa camada
S.use_nodes=True; nt=S.node_tree; nt.nodes.clear(); rl=nt.nodes.new('CompositorNodeRLayers'); fo=nt.nodes.new('CompositorNodeOutputFile'); fo.base_path=OUT.replace('.exr','_'); fo.format.file_format='OPEN_EXR_MULTILAYER'; fo.format.color_depth='16'; fo.file_slots.clear()
for g in ('ceu','cheio','casa','brilho','gatos'):
    dn=nt.nodes.new('CompositorNodeDenoise'); dn.prefilter='ACCURATE'; nt.links.new(rl.outputs['Combined_'+g],dn.inputs[0]); nt.links.new(rl.outputs['Denoising Normal'],dn.inputs['Normal']); nt.links.new(rl.outputs['Denoising Albedo'],dn.inputs['Albedo']); fo.file_slots.new(g); nt.links.new(dn.outputs[0],fo.inputs[g])
for a,b in (('dist','dist'),('pelo','pelo'),('Alpha','alfa')): fo.file_slots.new(b); nt.links.new(rl.outputs[a],fo.inputs[b])
S.render.image_settings.file_format="PNG"
if len(sys.argv)>4: x0,y0,x1,y1=map(float,sys.argv[4].split(",")); S.render.use_border=S.render.use_crop_to_border=True; S.render.border_min_x,S.render.border_max_x,S.render.border_min_y,S.render.border_max_y=x0,x1,1-y1,1-y0
S.render.filepath=OUT.replace('.exr','.png')
print('polígonos',sum(len(m.polygons) for m in bpy.data.meshes),'objetos',len(COL.objects),flush=True)
bpy.ops.render.render(write_still=True)
