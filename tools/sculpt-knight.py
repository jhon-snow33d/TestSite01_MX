"""Original parametric/classical marble knight. Isosurface model, not an image."""
import json, struct, math, base64
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter, binary_closing, binary_fill_holes
from skimage.measure import marching_cubes
import fast_simplification

q=Path(__file__).resolve().parent
step=.0072
lo=np.array([-.57,.28,-.385],dtype=np.float32)
hi=[.58,2.19,.39]
A=[np.arange(a,b,step,dtype=np.float32) for a,b in zip(lo,hi)]
x,y,z=np.meshgrid(*A,indexing='ij',sparse=True)

def ell(cx,cy,cz,sx,sy,sz,angle=0,roll=0):
    c,s=math.cos(angle),math.sin(angle);a=(x-cx)*c+(y-cy)*s;b=-(x-cx)*s+(y-cy)*c
    d=z-cz
    if roll:
        C,S=math.cos(roll),math.sin(roll); b,d=b*C+d*S,-b*S+d*C
    u=(a/sx)**2+(b/sy)**2+(d/sz)**2
    v=(a/(sx*sx))**2+(b/(sy*sy))**2+(d/(sz*sz))**2
    return (np.sqrt(u)*(np.sqrt(u)-1))/np.maximum(np.sqrt(v),1e-7)

def sd(a,b,r):
    ax,ay,az=a;vx,vy,vz=np.array(b)-np.array(a);dx=x-ax;dy=y-ay;dz=z-az
    t=np.clip((vx*dx+vy*dy+vz*dz)/(vx*vx+vy*vy+vz*vz),0,1)
    return np.sqrt((dx-t*vx)**2+(dy-t*vy)**2+(dz-t*vz)**2)-r
def mix(a,b,k=.03):
    h=np.maximum(k-np.abs(a-b),0)/k
    return np.minimum(a,b)-h*h*k*.25
def cut(a,b,k=.01):return -mix(-a,b,k)
def polycurve(points,radius):
    d=None
    for a,b in zip(points,points[1:]):
        z=sd(a,b,radius)
        d=z if d is None else np.minimum(d,z)
    return d
def e(u,a,k=.028):return mix(u,ell(*a),k)

# High bowed neck, asymmetrical stylised molding, powerful cheek and long muzzle.
d=ell(.04,.76,0,.289,.377,.232,-.075)
for a,k in [
 ((.086,1.095,0,.265,.47,.222,-.23),.071),
 ((.121,1.368,0,.228,.35,.192,-.275),.068),
 ((.024,1.596,0,.239,.205,.181,.16),.046),
 ((-.083,1.539,0,.145,.243,.148,-.62),.05),
 ((-.199,1.424,0,.110,.231,.117,-.59),.047),
 ((-.296,1.319,0,.102,.180,.126,-.64),.034),
 ((-.366,1.230,0,.115,.079,.131,.55),.027),
 ((-.361,1.166,0,.083,.049,.111,.59),.015),
 ((-.101,1.428,0,.140,.187,.173,-.33),.038),
 ((-.219,1.241,0,.106,.099,.109,.47),.017),
 ]:d=e(d,a,k)
# Taper the throat and carve a defined lower jaw / nose bridge.
d=cut(d,ell(-.33,1.084,0,.163,.104,.23,.24),.037)

mane=ell(.232,1.57,0,.115,.28,.123,-.17)
for a in [(.326,1.40,0,.106,.28,.132,-.12),(.306,1.13,0,.114,.30,.132,.14),(.246,.9,0,.105,.29,.14,-.18),(.208,.64,0,.108,.20,.119,-.31),(.054,1.769,0,.185,.08,.118,-.1)]:
    mane=e(mane,a,.035)
d=mix(d,mane,.024)
for sign in [-1,1]:
    s=sign
    # Eye sockets, eyelids, brow arch, and slightly recessed solid eyeballs.
    d=cut(d,ell(-.09,1.603,s*.151,.083,.064,.062,.15),.014)
    d=e(d,(-.091,1.604,s*.145,.048,.039,.041,.24),.006)
    d=e(d,(-.052,1.65,s*.15,.105,.032,.035,.26),.014)
    d=cut(d,ell(-.097,1.606,s*.180,.022,.017,.014,.2),.004)
    # Cheekbone, a carved masseter and the nasal fold.
    d=e(d,(-.035,1.472,s*.125,.142,.107,.058,-.22),.02)
    d=cut(d,ell(-.15,1.427,s*.173,.098,.023,.018,.52),.008)
    d=cut(d,ell(-.394,1.244,s*.120,.047,.027,.023,.47),.006)
    d=cut(d,polycurve([(-.454,1.202,s*.082),(-.400,1.187,s*.111),(-.347,1.194,s*.125),(-.288,1.218,s*.115)],.009),.004)
    # Upright volumetric ears with bowl and inner ridge. Uneven pitch is deliberate.
    pitch=-.17 if s==1 else -.35
    d=e(d,(.012 if s==1 else .14,1.887 if s==1 else 1.855,s*.085,.058,.133,.050,pitch,.31*s),.022)
    d=e(d,(.025 if s==1 else .162,1.973 if s==1 else 1.934,s*.112,.038,.067,.029,pitch,.22*s),.02)
    d=cut(d,ell(.012 if s==1 else .142,1.906 if s==1 else 1.866,s*.128,.036,.086,.037,pitch,.13*s),.01)
    d=e(d,(.003 if s==1 else .118,1.853 if s==1 else 1.82,s*.121,.027,.056,.024,pitch),.01)
    # Hair sweeps, actual relief: 10 sculpted, overlapping rills per side. The centerline changes angle from front lock to nape.
    for i in range(11):
        t=i/10
        sx=.085+.22*min(1,t*1.72)-.048*t
        sy=1.765-1.095*t
        line=[(sx,sy+.035,s*.11),(sx+.070,sy-.016,s*(.108+.028*t)),(sx+.086,sy-.103,s*(.095+.016*t)),(sx+.033,sy-.144,s*.080)]
        d=mix(d,polycurve(line,.018+.010*t),.014)
        line=[(sx-.015,sy+.008,s*(.127+.009*t)),(sx+.020,sy-.054,s*(.137+.012*t)),(sx+.053,sy-.106,s*.115)]
        d=cut(d,polycurve(line,.011),.004)
    # Stylised flutes in neck: sweeping incised lines and beveled edges.
    for i in range(6):
        t=i/5
        line=[(-.145+.205*t,1.272+.245*t,s*(.158-.036*t)),
              (-.094+.217*t,1.088+.14*t,s*(.206-.024*t)),
              (-.090+.305*t,.873+.085*t,s*(.24-.032*t)),
              (-.122+.301*t,.649+.018*t,s*(.202-.036*t))]
        d=cut(d,polycurve(line,.010+.003*t),.004)
# Finite flat foot hides into carved marble collar.
d=np.maximum(d,.44-y)
d=gaussian_filter(d,.72)
solid=d<0
closed=binary_fill_holes(binary_closing(solid,iterations=2))
fix=closed & ~solid
d[fix]=-step*.52
d=gaussian_filter(d,.48)
vs,fs,no,_=marching_cubes(d,0,spacing=[step]*3,allow_degenerate=False)
vs+=lo
# Confirm outward normals after simplification with signed volume.
f=fs[:,[0,2,1]].astype(np.int32)
v=np.ascontiguousarray(vs,dtype=np.float64)
assert len(f)>40000
def volume(a,b):return np.einsum("ij,ij->i",a[b[:,0]],np.cross(a[b[:,1]],a[b[:,2]])).sum()/6
if volume(v,f)<0:f=f[:,[0,2,1]]
out,vf=fast_simplification.simplify(v,np.ascontiguousarray(f),target_count=20000)
out2,vf2=fast_simplification.simplify(v,np.ascontiguousarray(f),target_count=12800)
def pack(vertices,faces):
    assert len(vertices)<65536 and volume(vertices,faces)>0
    return {"v":base64.b64encode(np.round(vertices*16384).astype('<i2').tobytes()).decode(),"i":base64.b64encode(faces.astype('<u2').tobytes()).decode()}
txt="/* Original solid knight sculpture; little-endian indexed mesh, coordinates / 16384. */\nexport const horseData="+json.dumps({"detail":pack(out,vf),"lite":pack(out2,vf2)},separators=(',',':'))+";\n"
(q.parent/'public/knight-mesh.mjs').write_text(txt)
print('original and final faces',len(f),len(vf),len(vf2),'module bytes',len(txt),'volume',volume(out,vf),volume(out2,vf2))

