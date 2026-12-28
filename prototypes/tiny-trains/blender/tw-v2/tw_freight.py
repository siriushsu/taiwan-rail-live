"""台鐵貨車六種。外形照 Commons 照片與公開尺寸（見 catalog-source.json），只寫形式代號，不放任何公司標誌。"""
import math,random
import blender_parts as p
from blender_parts import *
from refine_parts import *
from tw_models import BUILDERS
from tw_specs import S

def add(id,L,H,label,W=2.7):S[id]=dict(id=id,family='coach',L=L,W=W,H=H,doors=0,doorLeaves=1,doorW=.6,body='1E2226',accent='E8E6DC',label=label)
add('bh35',6.0,2.75,'P35BH');add('ch35',6.1,3.25,'P35CH');add('n35',6.2,3.25,'35N');add('c35',6.3,3.15,'35C');add('f35',6.4,2.2,'35F');add('ck3',3.9,3.4,'3CK')

DECK=1.08
def tones():
 color('frblack','1F2326',.12,.56,.06);color('frframe','2B2F33',.20,.60,.02);color('frgrey','A9ABA6',.10,.52,.08);color('frpale','D3D5D0',.08,.50,.10)
 color('frlid','8C8F8B',.14,.55,.06);color('frrock','A3A9A2',.02,.88,0);color('frrock2','8B928C',.02,.90,0);color('frrust','7C5240',.10,.80,0)
 color('frwood','8A6A4C',.02,.80,0);color('frcon','B8B6AE',.02,.82,0);color('fryellow','F2B21F',.05,.42,.14);color('frink','EDEBE2',.02,.6,0);color('frblue','2F6EA8',.08,.45,.1);color('frbrown','5E4632',.05,.7,0)

def solid(name,polys,material,bevel=0,smooth=False):
 """polys：同點數的多個截面（每個是 xyz 清單），依序接成實體，兩端封口。"""
 n=len(polys[0]);v=[q for s in polys for q in s]
 f=[tuple(range(n)),tuple(range((len(polys)-1)*n,len(polys)*n))]+[(k*n+i,k*n+(i+1)%n,(k+1)*n+(i+1)%n,(k+1)*n+i) for k in range(len(polys)-1) for i in range(n)]
 return mesh(name,v,f,material,bevel,smooth)
def along(name,ring,x0,x1,material,bevel=0):return solid(name,[[(x,y,z) for y,z in ring] for x in (x0,x1)],material,bevel)
def across(name,pts,w,material,bevel=0):return solid(name,[[(x,y,z) for x,z in pts] for y in (-w,w)],material,bevel)
def arch(w,z0,z1,rise,n=12,top=None):
 """下面直、上面弧頂的斷面。top 給上緣半寬，側面就往內收。"""
 t=top or w;return [(-w,z0),(w,z0)]+[(t*math.cos(math.pi*i/n),z1+rise*math.sin(math.pi*i/n)) for i in range(n+1)]
def grow(ring,d,z0):
 cy=0;cz=sum(z for _,z in ring)/len(ring);return [(y+d*(1 if y>0 else -1 if y<0 else 0),z if z<=z0+1e-6 else z+d) for y,z in ring]
def side_text(s,x,z,size=.24):
 for sd in (1,-1):
  o=text_label(s['label'],(x,sd*(s['W']/2+.03),z),size,'side',sd);o.data.materials.clear();o.data.materials.append(p.M['frink'])

def under(s,axles=2,wheelbase=None,fish=True):
 """貨車底架：槽鋼邊梁、端梁、鑄鋼三片式轉向架（或兩軸車的板彈簧）、手煞車輪、車鉤。"""
 L,W=s['L'],s['W'];use('04')
 box('底架',(0,0,DECK-.09),(L-.08,W*.90,.16),'frframe',.02)
 for sd in (1,-1):
  box('邊梁',(0,sd*(W/2-.07),DECK-.12),(L-.04,.10,.24),'frblack',.015)
  if fish:across('魚腹梁',[(-L*.30,DECK-.2),(-L*.16,DECK-.50),(L*.16,DECK-.50),(L*.30,DECK-.2)],.05,'frblack').location.y=sd*W*.30
 for e in (1,-1):box('端梁',(e*(L/2-.05),0,DECK-.14),(.12,W*.92,.30),'frblack',.015)
 if axles==2 and wheelbase is None:
  for c in (-(L/2-1.12),L/2-1.12):
   for x in (c-.46,c+.46):
    cyl('輪軸',(x,0,.36),.075,W*.78,'chassis','Y',14)
    for y in (-W*.35,W*.35):wheel(x,y,.36)
   box('枕梁',(c,0,.62),(.34,W*.74,.20),'frframe',.03)
   for sd in (1,-1):
    y=sd*W*.42
    solid('鑄鋼側架',[[(x,yy,z) for x,z in [(c-.66,.42),(c-.60,.54),(c-.26,.72),(c+.26,.72),(c+.60,.54),(c+.66,.42),(c+.52,.34),(c+.30,.40),(c+.20,.26),(c-.20,.26),(c-.30,.40),(c-.52,.34)]] for yy in (y-.05,y+.05)],'frblack',.012)
    for x in (c-.46,c+.46):cyl('軸箱',(x,y+sd*.05,.38),.095,.09,'metal','Y',16,.01)
    for dx in (-.09,.09):cyl('線圈彈簧',(c+dx,y+sd*.06,.46),.062,.24,'frrust','Z',12,.004)
 else:
  h=(wheelbase or 2.0)/2
  for x in (-h,h):
   cyl('輪軸',(x,0,.40),.075,W*.78,'chassis','Y',14)
   for y in (-W*.35,W*.35):wheel(x,y,.40)
   for sd in (1,-1):
    y=sd*W*.43;box('軸箱守',(x,y,.60),(.34,.06,.50),'frblack',.01);cyl('軸箱',(x,y+sd*.05,.42),.10,.10,'metal','Y',16,.01)
    for k in range(4):box('板彈簧',(x,y+sd*.05,.60+k*.028),(.66-.12*k,.07,.022),'frrust',.004)
 box('風缸',(-.45,.40,.62),(.10,.10,.10),'frframe',.01);cyl('副風缸',(-.35,.36,.60),.15,.80,'frframe','X',20,.03);cyl('煞車缸',(.55,-.30,.60),.13,.46,'frframe','X',20,.03)
 rod('煞車拉桿',(-L*.26,-.1,.50),(L*.26,-.1,.50),.022,'metal')
 for e in (1,-1):coupler(e*(L/2+.08),W,e)

def ladder(x,y,z0,z1,face='side',w=.30):
 use('02');d=(w/2,0) if face=='side' else (0,w/2)
 for k in (1,-1):rod('爬梯立柱',(x+k*d[0],y+k*d[1],z0),(x+k*d[0],y+k*d[1],z1),.016,'metal')
 n=max(2,round((z1-z0)/.24))
 for i in range(n):z=z0+(z1-z0)*(i+.6)/n;rod('爬梯踏桿',(x-d[0],y-d[1],z),(x+d[0],y+d[1],z),.013,'metal')
def brakewheel(x,y,z,e):
 use('02');rod('手煞車軸',(x,y,DECK-.1),(x,y,z),.018,'metal');pts=[(x+e*.02,y+.17*math.cos(a*math.pi/12),z+.17*math.sin(a*math.pi/12)) for a in range(25)];line('手煞車輪',pts,.016,'red' if 'red' in p.M else 'frrust')
 for a in (0,60,120):rod('手煞車輪輻',(x+e*.02,y+.17*math.cos(math.radians(a)),z+.17*math.sin(math.radians(a))),(x+e*.02,y-.17*math.cos(math.radians(a)),z-.17*math.sin(math.radians(a))),.010,'metal')

def rocks(x0,x1,w,z,rise,seed=7):
 """一堆石頭：起伏的底再撒大小不一的石塊。"""
 use('01');R=random.Random(seed);nx,ny=26,12;h={}
 for i in range(nx+1):
  for j in range(ny+1):
   u,v=2*i/nx-1,2*j/ny-1;edge=(1-abs(u)**4)*(1-abs(v)**2.4);h[i,j]=(x0+(x1-x0)*i/nx+R.uniform(-.05,.05)*(abs(u)<1),w*v+R.uniform(-.04,.04)*(abs(v)<1),z+rise*edge+R.uniform(-.04,.06)*(edge>0))
 vs=[h[i,j] for i in range(nx+1) for j in range(ny+1)];mesh('石料',vs,[(i*(ny+1)+j,(i+1)*(ny+1)+j,(i+1)*(ny+1)+j+1,i*(ny+1)+j+1) for i in range(nx) for j in range(ny)],'frrock2')
 for k in range(120):
  u,v=R.uniform(-.93,.93),R.uniform(-.88,.88);edge=(1-abs(u)**4)*(1-abs(v)**2.4);c=((x0+x1)/2+u*(x1-x0)/2,w*v,z+rise*edge);r=R.uniform(.07,.17)
  pts=[(c[0]+r*R.uniform(.7,1.25)*a,c[1]+r*R.uniform(.7,1.25)*b,c[2]+r*R.uniform(.6,1.0)*d) for a,b,d in [(1,0,0),(-1,0,0),(0,1,0),(0,-1,0),(0,0,1),(0,0,-1)]]
  mesh('石塊',pts,[(0,2,4),(2,1,4),(1,3,4),(3,0,4),(2,0,5),(1,2,5),(3,1,5),(0,3,5)],'frrock' if k%3 else 'frrock2')

def bh35(s):
 tones();L,W,H=s['L'],s['W'],s['H'];under(s);use('01');a,z1=L/2-.52,H-.12;hw=W/2-.12
 for sd in (1,-1):
  box('斗壁',(0,sd*hw,(1.62+z1)/2),(2*a,.05,z1-1.62),'frblack',.008);box('斗壁上緣',(0,sd*(hw+.02),z1),(2*a+.06,.12,.09),'frblack',.015)
  solid('卸料門',[[(x,sd*y,z) for y,z in [(hw,1.64),(hw+.035,1.60),(W/2+.02,1.12),(W/2-.05,1.10)]] for x in (-a+.05,a-.05)],'frblack',.008)
  for i in range(8):
   x=-a+.02+(2*a-.04)*i/7;box('斗壁立筋',(x,sd*(hw+.05),(1.66+z1)/2),(.075,.07,z1-1.68),'frblack',.012)
   rod('卸料門筋',(x,sd*(hw+.05),1.60),(x,sd*(W/2+.035),1.13),.026,'frblack',6)
  box('卸料門橫軸',(0,sd*(hw+.07),1.64),(2*a,.05,.06),'metal',.01)
 for e in (1,-1):
  box('端壁',(e*a,0,(1.62+z1)/2),(.05,2*hw,z1-1.62),'frblack',.008);box('端壁上緣',(e*(a+.02),0,z1),(.12,2*hw+.14,.09),'frblack',.015)
  for y in (-.62,0,.62):box('端壁立筋',(e*(a+.05),y,(1.30+z1)/2),(.07,.075,z1-1.36),'frblack',.012)
  solid('漏斗端斜板',[[(e*x,y,z) for x,z in [(a,1.64),(a-.62,1.02),(a-.68,1.02),(a-.06,1.64)]] for y in (-hw+.05,hw-.05)],'frframe')
 across('漏斗脊',[(-a+.7,1.0),(a-.7,1.0),(a-.7,1.62),(-a+.7,1.62)],hw-.1,'frframe');rocks(-a+.06,a-.06,hw-.05,z1-.22,.34)
 ladder(-a-.09,.95,1.1,z1,'end');ladder(a+.09,-.95,1.1,z1,'end');brakewheel(L/2-.16,.55,1.75,1);side_text(s,0,2.12,.26);return None

def ch35(s):
 tones();L,W,H=s['L'],s['W'],s['H'];under(s);use('01');a=L/2-.50;hw=W/2-.06
 ring=[(-hw,1.14),(hw,1.14),(hw,2.10),(hw-.05,2.50),(hw-.22,2.82)]+[((hw-.22)*math.cos(math.pi*i/10),2.82+.13*math.sin(math.pi*i/10)) for i in range(1,10)]+[(-hw+.22,2.82),(-hw+.05,2.50),(-hw,2.10)]
 along('水泥斗車車體',ring,-a,a,'frgrey',.02)
 for i in range(11):x=-a+.05+(2*a-.10)*i/10;along('車體立筋',grow(ring,.028,1.14),x-.026,x+.026,'frgrey')
 for sd in (1,-1):box('車側下緣',(0,sd*(hw+.02),1.16),(2*a+.02,.07,.09),'frlid',.01);box('號碼底板',(0,sd*(hw+.045),1.74),(1.10,.02,.42),'frpale',.004)
 for e in (1,-1):
  solid('底部漏斗',[[(e*.95+x*k,y*k,z) for x,y in [(.75,.95),(-.75,.95),(-.75,-.95),(.75,-.95)]] for k,z in ((1,1.05),(.42,.56))],'frframe');box('卸料口',(e*.95,0,.54),(.46,.70,.10),'metal',.02)
 use('05');zt=2.95
 for x in (-1.95,-.65,.65,1.95):
  cyl('裝料口座',(x,0,zt+.05),.27,.18,'frlid','Z',28,.012);cyl('裝料口蓋',(x,0,zt+.17),.30,.07,'frgrey','Z',28,.02);rod('蓋把手',(x-.14,0,zt+.23),(x+.14,0,zt+.23),.016,'metal');box('蓋鎖扣',(x,.31,zt+.13),(.09,.06,.12),'metal',.01)
 for sd in (1,-1):box('車頂走道',(0,sd*.52,zt-.02),(2*a-.3,.24,.03),'frlid',.004)
 for e,y in ((1,.80),(-1,-.80)):
  x=e*(a+.07);ladder(x,y,1.12,3.0,'end');use('02')
  for k in (1,-1):line('爬梯拱把',[(x,y+k*.15,3.0),(x-e*.05,y+k*.15,3.17),(x-e*.22,y+k*.15,3.24),(x-e*.40,y+k*.15,3.16),(x-e*.46,y+k*.15,2.98)],.016,'metal')
 brakewheel(L/2-.16,-.55,1.70,1);side_text(s,0,1.74,.25)
 for o in p.MODEL[-2:]:o.data.materials.clear();o.data.materials.append(p.M['frblack']);o.location.y*=1.02
 return None

def n35(s):
 tones();L,W,H=s['L'],s['W'],s['H'];under(s);use('01');a=L/2-.28;hw=W/2-.07;zt=2.86
 pts=[(-1.72,1.16),(1.72,1.16),(a,2.06),(a,zt),(-a,zt),(-a,2.06)];across('穀斗車車體',pts,hw,'frpale',.02)
 along('弧形車頂',[(-hw-.03,zt-.03),(hw+.03,zt-.03)]+[((hw+.03)*math.cos(math.pi*i/12),zt+.02+.16*math.sin(math.pi*i/12)) for i in range(13)],-a-.04,a+.04,'frpale',.01)
 for sd in (1,-1):
  for x in (-1.72,0,1.72):box('車側壓條',(x,sd*(hw+.012),(1.2+zt)/2),(.045,.03,zt-1.24),'frgrey',.006)
  box('車側上緣',(0,sd*(hw+.025),zt-.03),(2*a+.06,.05,.09),'frgrey',.01)
 for e in (1,-1):
  for sd in (1,-1):rod('端部支柱',(e*(L/2-.14),sd*(hw-.06),DECK),(e*(a-.02),sd*(hw-.06),2.10),.030,'frpale');rod('斜撐',(e*(L/2-.14),sd*(hw-.06),DECK+.05),(e*2.05,sd*(hw-.06),1.40),.020,'frpale')
  solid('底部漏斗',[[(e*.85+x*k,y*k,z) for x,y in [(.70,1.0),(-.70,1.0),(-.70,-1.0),(.70,-1.0)]] for k,z in ((1,1.18),(.42,.56))],'frgrey');box('卸料口',(e*.85,0,.54),(.44,.72,.10),'metal',.02)
 use('05');zz=zt+.19
 for sd in (1,-1):box('車頂走道',(0,sd*.34,zz+.05),(2*a-.1,.20,.03),'frlid',.004)
 for i in range(8):box('走道支座',(-a+.2+(2*a-.4)*i/7,0,zz+.01),(.05,.94,.05),'frlid',.006)
 for x in (-2.0,-.67,.67,2.0):box('長形裝料口',(x,0,zz+.06),(.98,.36,.10),'frgrey',.03);box('裝料口壓桿',(x,0,zz+.12),(.05,.44,.03),'metal',.006)
 ladder(-(a+.08),.80,DECK,zt+.1,'end');ladder(a+.08,-.80,DECK,zt+.1,'end');brakewheel(L/2-.12,.45,1.72,1);side_text(s,0,1.86,.32)
 for o in p.MODEL[-2:]:o.data.materials.clear();o.data.materials.append(p.M['frblack'])
 return None

def c35(s):
 tones();L,W,H=s['L'],s['W'],s['H'];under(s);use('01');a=L/2-.10;hw=W/2-.05;zt=2.92
 along('篷車車體',[(-hw,1.06),(hw,1.06),(hw,zt),(-hw,zt)],-a,a,'frblack',.015)
 along('弧形車頂',[(-hw-.04,zt-.02),(hw+.04,zt-.02)]+[((hw+.04)*math.cos(math.pi*i/14),zt+.02+.18*math.sin(math.pi*i/14)) for i in range(15)],-a-.03,a+.03,'frframe',.01)
 use('05')
 for i in range(9):along('車頂壓條',[((hw+.05)*math.cos(math.pi*k/14),zt+.03+.185*math.sin(math.pi*k/14)) for k in range(15)],-a+.15+(2*a-.3)*i/8-.018,-a+.15+(2*a-.3)*i/8+.018,'frblack')
 for sd in (1,-1):
  use('02')
  for g,x in ((1,-.82),(2,.82)):
   d=panel('側拉門',(x,sd*(hw+.035),1.98),1.60,1.72,'frblack',r=.02,depth=.045);d['side_door']=True;d['door_group']=g;d['side']=sd;d['leaf']=0
   for z in (1.42,1.98,2.52):box('側拉門橫筋',(x,sd*(hw+.066),z),(1.54,.022,.045),'frframe',.006)
   for dx in (-.76,.76):box('側拉門邊框',(x+dx,sd*(hw+.066),1.98),(.05,.022,1.68),'frframe',.006)
   rod('側拉門把手',(x-.55*(1 if x>0 else -1),sd*(hw+.10),1.72),(x-.55*(1 if x>0 else -1),sd*(hw+.10),1.92),.014,'metal')
  box('拉門上軌',(0,sd*(hw+.05),2.87),(4.7,.06,.06),'metal',.01);box('拉門下軌',(0,sd*(hw+.05),1.09),(4.7,.07,.05),'metal',.01)
  for x in (-2.45,2.45):box('車側立筋',(x,sd*(hw+.018),1.98),(.05,.035,1.80),'frframe',.008)
  ladder(-2.80,sd*(hw+.07),1.15,2.90)
 for e in (1,-1):
  for y in (-.62,0,.62):box('端壁立筋',(e*(a+.02),y,1.98),(.05,.07,1.80),'frframe',.01)
  for y in (-.95,.95):rod('端壁扶手',(e*(a+.09),y,1.35),(e*(a+.09),y,1.95),.015,'metal')
 brakewheel(L/2+.02,-.32,1.95,1);side_text(s,2.80,1.70,.17);side_text(s,-2.05,1.30,.13);return None

def f35(s):
 """平車載一趟抽換下來要用的鋼軌與水泥枕。"""
 tones();L,W,H=s['L'],s['W'],s['H'];under(s);use('01');box('木板車面',(0,0,DECK+.02),(L-.10,W-.06,.07),'frwood',.008)
 for i in range(25):box('板縫',(-L/2+.18+(L-.36)*i/24,0,DECK+.058),(.012,W-.10,.004),'frbrown',0)
 use('02')
 for sd in (1,-1):
  for i in range(7):x=-L/2+.40+(L-.80)*i/6;box('柱插',(x,sd*(W/2+.02),DECK-.10),(.11,.07,.16),'metal',.01);box('立柱',(x,sd*(W/2+.02),DECK+.34),(.06,.06,.74),'frblack',.01)
 use('01')
 for x in (-1.9,-.6,.7,2.0):box('墊木',(x,0,DECK+.10),(.14,W*.80,.09),'frbrown',.01)
 for lay,(n,z) in enumerate(((7,DECK+.145),(6,DECK+.355))):
  for j in range(n):
   y=(j-(n-1)/2)*.27;ln=L-.75;x=.05*(-1)**(j+lay)
   box('鋼軌底',(x,y,z+.014),(ln,.150,.028),'frrust',.004);box('鋼軌腰',(x,y,z+.090),(ln,.030,.125),'frrust',.003);box('鋼軌頭',(x,y,z+.170),(ln,.075,.050),'metal',.008)
  if lay==0:
   for x in (-1.9,-.6,.7,2.0):box('墊木',(x,0,DECK+.345),(.10,W*.72,.022),'frbrown',.004)
 for x in (-1.25,1.35):
  for j in range(6):box('水泥枕',(x,(j-2.5)*.27,DECK+.63),(1.05,.21,.17),'frcon',.03)
  use('02');line('綁帶',[(x+.02,-W/2+.05,DECK+.06),(x+.02,-.86,DECK+.74),(x+.02,.86,DECK+.74),(x+.02,W/2-.05,DECK+.06)],.018,'fryellow');use('01')
 brakewheel(L/2-.14,-.9,1.62,1);side_text(s,-.53,DECK-.12,.17)
 return None

def clip_rect(poly,a,b,c,d):
 for ax,lim,sg in ((0,a,1),(0,b,-1),(1,c,1),(1,d,-1)):
  out=[]
  for i,q in enumerate(poly):
   r=poly[(i+1)%len(poly)];u,v=sg*(q[ax]-lim),sg*(r[ax]-lim)
   if u>=0:out.append(q)
   if u*v<0:t=u/(u-v);out.append((q[0]+(r[0]-q[0])*t,q[1]+(r[1]-q[1])*t))
  poly=out
  if not poly:return []
 return poly
def striped(name,x,y0,y1,z0,z1,e):
 """黃黑斜紋板（端面）。"""
 use('02');box(name+'底板',(x,(y0+y1)/2,(z0+z1)/2),(.045,y1-y0,z1-z0),'frblack',.008)
 for k in range(-6,8):
  q=clip_rect([(y0+k*.34,z0),(y0+k*.34+.17,z0),(y0+k*.34+.17+.55,z1),(y0+k*.34+.55,z1)],y0+.02,y1-.02,z0+.02,z1-.02)
  if len(q)>2:solid(name+'黃斜紋',[[(x+e*d,y,z) for y,z in q] for d in (.020,.030)],'fryellow')

def ck3(s):
 tones();L,W,H=s['L'],s['W'],s['H'];under(s,wheelbase=2.05,fish=False);use('01');hw=W/2-.04;xb,xf=-L/2+.08,.92;xe=L/2-.10;zt=3.05
 along('守車車室',[(-hw,1.04),(hw,1.04),(hw,zt),(-hw,zt)],xb,xf,'frblack',.015)
 roof=[(-hw-.06,zt-.03),(hw+.06,zt-.03)]+[((hw+.06)*math.cos(math.pi*i/14),zt+.03+.22*math.sin(math.pi*i/14)) for i in range(15)];along('弧形車頂',roof,xb-.05,xe+.06,'frframe',.012)
 box('月台地板',((xf+xe)/2,0,1.09),(xe-xf,2*hw,.08),'frwood',.008)
 for sd in (1,-1):
  use('02')
  for x in (-.18,.20,.58):panel('車長室窗框',(x-.10,sd*(hw+.014),2.28),.36,.60,'frframe',r=.02);panel('車長室車窗',(x-.10,sd*(hw+.026),2.28),.30,.53,'glass',r=.015,depth=.014)
  solid('雨遮',[[(x,sd*y,z) for y,z in [(hw,2.70),(hw+.13,2.63),(hw+.13,2.60),(hw,2.66)]] for x in (-.55,.72)],'frblack')
  d=panel('貨物側拉門',(-1.10,sd*(hw+.03),1.98),.98,1.78,'frblack',r=.02,depth=.04);d['side_door']=True;d['door_group']=1;d['side']=sd;d['leaf']=0
  for z in (1.40,1.98,2.55):box('拉門橫筋',(-1.10,sd*(hw+.056),z),(.92,.02,.045),'frframe',.006)
  box('拉門上軌',(-.95,sd*(hw+.045),2.91),(1.55,.05,.05),'metal',.01);use('01')
  box('月台角柱',(xe-.05,sd*(hw-.05),2.06),(.10,.10,1.94),'frblack',.012);box('月台欄板',(xe-.30,sd*(hw-.03),1.44),(.46,.05,.66),'frblack',.01)
  use('02');rod('上車扶手',(xf+.10,sd*(hw+.03),1.30),(xf+.10,sd*(hw+.03),2.10),.018,'metal')
  for k,z in enumerate((.42,.70,.96)):box('上車踏階',(xf+.30,sd*(hw-.02-.03*k),z),(.46,.24,.035),'metal',.006)
  for x in (xf+.07,xf+.53):box('踏階側板',(x,sd*(hw-.05),.70),(.03,.20,.62),'frblack',.006)
 use('02');panel('車長室後門',(xf+.02,0,2.00),.74,1.76,'frframe','front',r=.03);panel('後門玻璃',(xf+.035,0,2.35),.46,.62,'glass','front',r=.03)
 striped('月台端板',xe-.02,-hw+.06,hw-.06,1.12,1.86,1);ringz=1.50
 for k in range(24):
  a=2*math.pi*k/24;b=2*math.pi*(k+1)/24;rod('手煞車輪',(xe+.08,.24*math.cos(a),ringz+.24*math.sin(a)),(xe+.08,.24*math.cos(b),ringz+.24*math.sin(b)),.024,'frblue',8)
 for a in (0,60,120):q=math.radians(a);rod('手煞車輪輻',(xe+.08,.23*math.cos(q),ringz+.23*math.sin(q)),(xe+.08,-.23*math.cos(q),ringz-.23*math.sin(q)),.013,'metal')
 use('03')
 for y in (-.98,.98):
  box('尾燈座',(xe+.05,y,2.72),(.12,.20,.24),'frblack',.02);cyl('尾燈',(xe+.12,y,2.72),.075,.03,'red' if 'red' in p.M else 'frrust','X',24,.006)
 use('05');cyl('火爐煙囪',(-.55,.55,zt+.36),.065,.36,'frframe','Z',18,.008);cyl('煙囪帽',(-.55,.55,zt+.56),.12,.05,'frframe','Z',18,.01)
 for x in (-1.2,.35):cyl('車頂通風器',(x,-.35,zt+.27),.13,.14,'frframe','Z',20,.03)
 side_text(s,.10,1.62,.22);return None

BUILDERS.update({'bh35':bh35,'ch35':ch35,'n35':n35,'c35':c35,'f35':f35,'ck3':ck3})
