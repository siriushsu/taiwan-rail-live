"""CK101（日治時期鐵道部 400 形，日本汽車製造；戰後編 CK100 型，全型八輛只保存這一輛）。懸賞兌換品：支線五章蓋滿送的限定車。
規格用 tw_specs.add 登記、建模函式登記進 tw_models.BUILDERS（build_tw.py 匯入本檔）；輪子、閥動裝置、煙箱門、車鉤沿用 tw_steam、tw_classic。
參考照片只在本機比對，檔名、作者、授權記在 catalog-source.json 的 photos；不放營運商標。車號牌是可移除的示意字牌。"""
import math
from mathutils import Matrix
from tw_specs import add
from tw_models import *
from tw_classic import ct_plate,ct_bar,ct_wheel,ty_lathe,ty_xplate
from tw_steam import st_colours,st_pipe,st_ring_y,st_ring_x,st_lathe_x,st_coal,st_plate_front,st_plate_side,st_hose,st_cladding,st_motion

# 實車最大寬 2,616 mm，比 CK124（C12 形，2,936 mm）窄一成：W 照同一個比例取 2.5，輪面 yw 跟著從 1.02 縮到 .91，
# 車庫依車寬把整列縮到同一個寬度（garage-model.js 的 1.25/size.y）之後，輪子落在軌道上的位置跟 CK124 一樣。
add('ck101','steam',L=7.7,W=2.5,H=3.52,drivers=3,driverRadius=.55,leading=1,trailing=1,tank=True,body='101314',accent='E4B73A',power='steam',label='CK101')

def ck_ribbon(name,pts,t,y0,y1,material):
 """沿側面折線 pts=[(x, z), ...] 往內側（走向的右手邊）偏 t 的板，沿 Y 從 y0 擠到 y1。折線可以有垂直段（ct_strip 只往下偏，垂直段會沒有厚度）。"""
 n=len(pts);inner=[]
 for i,(x,z) in enumerate(pts):
  a,b=pts[max(i-1,0)],pts[min(i+1,n-1)];dx,dz=b[0]-a[0],b[1]-a[1];l=math.hypot(dx,dz);inner.append((x+dz/l*t,z-dx/l*t))
 return ct_plate(name,pts+inner[::-1],y0,y1,material)

def ck_archwin(x,d,y,z0,z1,w):
 """駕駛室前後牆的長圓窗：上緣半圓、下緣小圓角，銅框。d 是牆面朝外的方向（+1 前牆、-1 後牆）。"""
 r,rc=w/2,.06
 pts=[(y+r*math.cos(math.pi*i/10),z1-r+r*math.sin(math.pi*i/10)) for i in range(11)]
 pts+=[(y-r+rc-rc*math.cos(math.pi/2*i/3),z0+rc-rc*math.sin(math.pi/2*i/3)) for i in range(4)]
 pts+=[(y+r-rc+rc*math.sin(math.pi/2*i/3),z0+rc-rc*math.cos(math.pi/2*i/3)) for i in range(4)]
 use('02');ty_xplate('長圓窗玻璃',pts,x+d*.002,x+d*.010,'glass')
 for a,b in zip(pts,pts[1:]+pts[:1]):rod('長圓窗銅框',(x+d*.012,a[0],a[1]),(x+d*.012,b[0],b[1]),.016,'stgold',5)

def ck_coupler(x,end,z):
 """自動車鉤：形狀同 st_coupler，鉤頭用深鋼色（照片上是沒上漆的深灰，不是亮銀）。"""
 use('07');box('車鉤座',(x,0,z),(.30,.52,.26),'stsoot',.02);box('自動車鉤本體',(x+end*.20,0,z),(.24,.26,.24),'cksteel',.02)
 box('車鉤鉤爪',(x+end*.34,.11,z),(.14,.16,.22),'cksteel',.02);box('車鉤鉤舌',(x+end*.31,-.13,z),(.10,.10,.20),'cksteel',.02)

def ck_door(xs,bz,R):
 """煙箱門：外框、碟形門、一圈小門扣、左側（+Y，從正面看在右邊）兩條鉸鏈；上面那條被車號牌蓋住一半。門扣比 C12 的小，所以不用 st_door。"""
 use('03');st_ring_x('煙箱門框',xs-.02,0,bz,R-.10,R+.02,.08,'stblack',56)
 st_lathe_x('煙箱門',xs,bz,[(R-.085,-.04),(R-.10,.012),(R*.68,.042),(R*.34,.056),(0,.06)],'stblack',56)
 for i in range(9):
  a=2*math.pi*(i+.5)/9;c,sn=math.cos(a),math.sin(a);rod('煙箱門扣',(xs+.032,(R-.135)*c,bz+(R-.135)*sn),(xs+.032,(R-.015)*c,bz+(R-.015)*sn),.022,'stblack',6)
 for z,y0 in [(bz+.25,.37),(bz-.30,.02)]:
  box('煙箱門鉸鏈',(xs+.056,(y0+R*.94)/2,z),(.022,R*.94-y0,.05),'stblack',0);cyl('鉸鏈軸',(xs+.03,R*.93,z),.030,.12,'stblack','Z',10,0)

def ck101(s):
 """CK101：1C1 過熱式水櫃車。外觀照 2007–2014 年停在彰化扇形車庫的樣子（Commons 這段時間有前、左前、右後上方三個方位的照片）：
 全黑、步道外緣一條黃銅色邊線沿弧形護板彎下前端甲板、駕駛室窗框與門口扶手黃色、連桿紅色、輪箍白色。
 量測（鐵道部 E400 形式圖，Commons「Data of the Steam Locomotive Class 400 of Taiwan Railway.jpg」，mm）：全長 11,405、最大寬 2,616、最大高 3,658、
 鍋爐中心高 2,337、動輪徑 1,245、先從輪徑 762；前鉤面起 521（端梁）｜775｜2,286｜1,905｜1,905｜1,981｜1,511｜521。
 圖上量的（約 6.7 mm/px，誤差約 ±40 mm）：鍋爐外徑 1,170、步道高 1,298、前端甲板高 969、水櫃 3,504–8,267 頂 2,465、前圓頂中心 3,701 寬 857 頂 3,572、
 後圓頂中心 5,487 寬 804 頂 3,526、煙囪中心 2,054、煙箱 1,250–2,759、駕駛室前牆 8,130 後牆 10,017、屋頂 8,092–10,329 頂 3,486、煤櫃後緣 10,704–10,829 頂 2,504。
 換成車庫 Q 版：高 ×.96、寬 ×.956、前後端梁之間的長度 ×.74（跟 CK124 一樣端梁之間約 7.7）；動輪照 CK124 的比例縮小（半徑 .55）、動輪軸距壓到 1.32。
 推估（照片沒拍到或角度不夠）：後端梁以下的排障器與軟管、煤櫃後牆車牌的左右位置、兩顆圓頂之間與鍋爐底下的管路、駕駛室內部。
 後端燈在屋頂後緣中央、後牆兩扇長圓窗照 Kurogane no Michi 2000 年彰化機務段的後方照（只當外觀事實，不是授權素材）。"""
 R=.55;yw=.91;bz,br,rs=2.25,.555,.615;xs,xsb=3.23,2.18;zl,zdk=1.25,.95;xf=3.76;hb=1.27;hw=1.16
 dxs=[1.48,.16,-1.16];main=1;xlw,xtw,rw=3.20,-2.66,.33;st_colours();color('ckdeck','1B1F21',.30,.62,.05);color('cksteel','596165',.55,.48,.10)
 # 步道：高段從後端梁到煙箱前，弧形護板彎下前端甲板；彎下去的那段與甲板是花紋鋼板，黃銅色邊線沿外緣走完全程。
 arc=[(xs+.33+.24*math.cos(a),zdk+.24+.24*math.sin(a)) for a in [math.pi*(1+i/12) for i in range(7)]]
 rb=[(-xf-.07,zl),(xs+.03,zl),(xs+.075,zl-.02),(xs+.09,zl-.06)]+arc+[(xf+.07,zdk)]
 use('01')
 for side in [-1,1]:
  ck_ribbon('兩側步道板',rb[:2],.05,side*.60,side*hb,'stblack');ck_ribbon('弧形護板與前端甲板',rb[1:],.05,side*.60,side*hb,'ckdeck')
  ck_ribbon('步道外緣黃線',rb,.07,side*hb,side*(hb+.012),'stline')
  ct_plate('前端甲板側板',[(xs+.33,zdk-.04),(xf+.07,zdk-.04),(xf+.07,zdk-.36),(xs+.50,zdk-.36),(xs+.33,zdk-.20)],side*(hb-.03),side*hb,'stblack')
  box('端梁側緣黃線',(xf-.09,side*(hb+.006),zdk-.21),(.03,.012,.36),'stline',0)
 box('前端甲板',((xs+xf)/2,0,zdk-.025),(xf+.07-xs+.07,1.22,.05),'ckdeck',0);box('台枠頂板',(-.20,0,zl-.07),(6.90,1.22,.04),'stsoot',0)
 box('甲板工具箱',(xs+.26,-.36,zdk+.07),(.34,.46,.14),'stblack',.01)
 # 煙箱鞍座：前板上窄下寬、沿邊一圈鉚釘。
 zs1=bz-.33;ty_xplate('煙箱鞍座前板',[(-.62,zdk),(.62,zdk),(.52,zs1),(-.52,zs1)],xs-.16,xs-.08,'stblack')
 box('汽缸鞍座',((xs-.16+xsb)/2,0,(1.0+zs1)/2),(xs-.16-xsb,1.02,zs1-1.0),'stblack',0)
 for side in [-1,1]:
  for i in range(6):cyl('鞍座鉚釘',(xs-.075,side*(.57-.085*i/5),zdk+.07+(zs1-zdk-.16)*i/5),.016,.014,'stblack','X',8,0)
 for i in range(7):
  a=math.radians(-90+(i-3)*15);cyl('鞍座鉚釘',(xs-.075,(rs+.07)*math.cos(a),bz+(rs+.07)*math.sin(a)),.016,.014,'stblack','X',8,0)
 # 鍋爐、煙箱（比鍋爐粗一圈）、煙箱門、車號牌。門中央的手輪與把手是鋼色。
 xcf=-1.80;cyl('圓筒鍋爐',((xcf+xsb)/2,0,bz),br,xsb-xcf+.10,'stblack','X',48,0);cyl('前煙箱',((xs+xsb)/2,0,bz),rs,xs-xsb,'stblack','X',48,0)
 for x in [2.02,.84,-.48,-1.16]:cyl('鍋爐箍帶',(x,0,bz),br+.012,.035,'stsoot','X',48,0)
 ck_door(xs,bz,rs);st_plate_front(xs+.06,bz+.27,.70,.235,'CK101',.16)
 use('03');st_ring_x('煙箱門手輪',xs+.10,0,bz-.04,.07,.095,.02,'metal',18);cyl('手輪轂',(xs+.085,0,bz-.04),.028,.07,'metal','X',10,0)
 for k in range(3):
  a=2*math.pi*k/3+.5;rod('手輪輻',(xs+.10,0,bz-.04),(xs+.10,.085*math.cos(a),bz-.04+.085*math.sin(a)),.010,'metal',6)
 rod('煙箱門把手',(xs+.085,-.02,bz-.07),(xs+.085,-.05,bz-.34),.013,'metal',6);rod('煙箱門扳手',(xs+.05,-rs*.80,bz-.02),(xs+.05,-rs*.58,bz-.02),.012,'stblack',6)
 # 煙囪：高直筒、上緣一圈外張的帽緣、喇叭狀基座；前燈在煙囪前面的托架上，燈上有往前伸的遮簷。
 xch=2.70;zc0=bz+rs-.05;rc=.19
 use('05');ty_lathe('煙囪',xch,0,[(.285,zc0),(.25,zc0+.07),(rc+.05,zc0+.15),(rc+.025,zc0+.25),(rc,3.36),(rc+.025,3.43),(rc+.085,3.49),(rc+.09,3.52),(rc-.02,3.52),(rc-.02,3.38),(0,3.38)],'stblack',36,(6,7,8,9))
 box('煙囪後方箱',(xch-.30,.12,zc0+.22),(.15,.17,.36),'stblack',.01)
 xlp,zlp,rl=xs-.17,bz+rs+.25,.105
 use('03');box('前燈托架',(xlp-.04,0,bz+rs+.03),(.38,.34,.035),'stblack',0);box('前燈座',(xlp-.06,0,zlp-rl-.09),(.22,.20,.10),'stblack',0)
 cyl('前燈燈殼',(xlp-.06,0,zlp),rl+.06,.30,'stblack','X',24,.006);box('前燈頂罩',(xlp-.13,0,zlp+rl+.07),(.14,.14,.05),'stblack',0)
 lamp('煙箱上方前燈',lambda y,zz:xlp-.03,0,zlp,rl)
 ct_plate('前燈遮簷',[(xlp-.02,zlp+rl+.065),(xlp+.22,zlp+rl+.115),(xlp+.22,zlp+rl+.13),(xlp-.02,zlp+rl+.09)],-.175,.175,'stblack')
 for side in [-1,1]:ct_plate('前燈遮簷側板',[(xlp+.09,zlp+.02),(xlp+.21,zlp+rl+.115),(xlp+.02,zlp+rl+.07)],side*.165,side*.175,'stblack')
 # 兩顆圓頂：前面那顆大而平頂，後面那顆略小、頂上有蓋。圓頂幾乎跟鍋爐一樣寬，基座往下伸進鍋爐裡，側面才不會露縫。
 use('05')
 for x,r,zt,lid in [(1.48,.41,3.434,False),(.16,.385,3.39,True)]:
  zb=bz+.24;ty_lathe('圓頂',x,0,[(r+.045,zb),(r+.03,zb+.16),(r,zb+.30),(r,zt-.20),(r*.96,zt-.11),(r*.82,zt-.045),(r*.5,zt-.008),(0,zt),(0,zb)],'stblack',36,(0,))
  if lid:cyl('汽包頂蓋',(x,0,zt),r*.42,.035,'stblack','Z',20,0);cyl('汽包頂螺帽',(x,0,zt+.035),.04,.05,'stsoot','Z',8,0)
 # 駕駛室前的安全閥（銅色兩支）、汽笛；從煙囪後面斜下到空氣壓縮機的蒸汽管。
 xsv=-1.50;cyl('安全閥座',(xsv,0,bz+br+.03),.17,.10,'stblack','Z',18,0)
 for y in [-.08,.08]:cyl('安全閥',(xsv,y,bz+br+.195),.055,.24,'stgold','Z',12,0);cyl('安全閥帽',(xsv,y,bz+br+.33),.066,.03,'stgold','Z',12,0)
 rod('汽笛桿',(xsv+.24,.24,bz+br-.08),(xsv+.24,.24,bz+br+.40),.018,'stblack',8);cyl('汽笛',(xsv+.24,.24,bz+br+.45),.036,.11,'stgold','Z',10,0)
 st_pipe('壓縮機蒸汽管',[(xch-.26,.22,bz+rs-.02),(2.30,.44,bz+.46),(2.02,.72,bz+.22),(1.92,.90,2.46)],.022,'stblack',6)
 for side in [-1,1]:
  line('鍋爐側扶手',[(xcf,side*.615,bz+.14),(xsb,side*.615,bz+.14),(xsb+.06,side*.67,bz+.14),(xs-.06,side*.67,bz+.14)],.014,'metal')
  cyl('扶手銅頭',(xs-.05,side*.67,bz+.14),.028,.05,'stgold','X',8,0)
 # 兩側水櫃：前上角圓角、上緣壓條、頂上注水口；側面中央偏前紅色車號牌，後半段四排壓縮空氣冷卻管（兩端 U 形彎），後端往下接到步道下的主空氣筒。
 xt0,zt,rt=1.63,2.37,.12
 tp=[(xcf,zl),(xt0,zl),(xt0,zt-rt)]+[(xt0-rt+rt*math.cos(math.pi/2*i/5),zt-rt+rt*math.sin(math.pi/2*i/5)) for i in range(1,6)]+[(xcf,zt)]
 zs=[1.56,1.69,1.82,1.95];xa,xb=-.50,-1.66
 for side in [-1,1]:
  use('01');ct_plate('水櫃',tp,side*.60,side*hw,'stblack');rod('水櫃上緣壓條',(xcf,side*(hw+.004),zt-.014),(xt0-rt,side*(hw+.004),zt-.014),.02,'stsoot',6)
  cyl('水櫃注水口',(-.55,side*.88,zt+.02),.14,.05,'stblack','Z',18,0);cyl('注水口把手',(-.55,side*.88,zt+.06),.03,.04,'stsoot','Z',8,0)
  for z in [1.62,1.98]:box('水櫃前踏階',(xt0+.06,side*.92,z),(.12,.30,.03),'stsoot',0)
  st_plate_side(.15,side*(hw+.002),1.84,.58,.22,'CK101',.12)
  use('01');yy=side*(hw+.035)
  for k,z in enumerate(zs):
   rod('壓縮空氣冷卻管',(xa,yy,z),(xb,yy,z),.028,'stblack',6)
   if k<3:xe=xb if k%2==0 else xa;rod('冷卻管彎頭',(xe,yy,z),(xe,yy,zs[k+1]),.028,'stblack',6)
  for x in [xa-.10,(xa+xb)/2,xb+.10]:box('冷卻管夾',(x,side*(hw+.015),(zs[0]+zs[3])/2),(.035,.03,zs[3]-zs[0]+.10),'stblack',0)
  rod('冷卻管下行管',(xb-.05,yy,zs[0]),(xb-.05,yy,zl-.12),.020,'stblack',6);rod('冷卻管下行管',(xb,yy,zs[0]),(xb-.05,yy,zs[0]),.020,'stblack',6)
 rod('壓縮空氣管',(xt0+.04,hw+.035,zs[3]),(xa,hw+.035,zs[3]),.024,'stblack',6);panel('水櫃前警示貼紙',(xt0+.006,.84,2.16),.10,.13,'stline','front',r=.01,depth=.006);use('01');box('水櫃頂工具箱',(1.05,.86,zt+.06),(.52,.36,.12),'stblack',.02)
 # 空氣壓縮機（左側、水櫃前面）：下面是有散熱片的氣缸，上面是兩道銅箍的汽缸，旁邊銅管；前面步道上一支直立的小筒。右側步道上是機械式給油器。
 use('05');xc,yc=1.90,.93
 cyl('壓縮機底座',(xc,yc,zl+.05),.10,.10,'stblack','Z',12,0);cyl('壓縮機氣缸',(xc,yc,zl+.30),.135,.40,'stblack','Z',18,0)
 for k in range(6):cyl('氣缸散熱片',(xc,yc,zl+.14+k*.064),.165,.018,'stsoot','Z',18,0)
 cyl('壓縮機中段',(xc,yc,zl+.60),.07,.22,'stblack','Z',12,0);cyl('壓縮機汽缸',(xc,yc,zl+.90),.14,.40,'stblack','Z',18,0)
 for z in [zl+.72,zl+1.08]:cyl('壓縮機銅箍',(xc,yc,z),.15,.035,'stgold','Z',18,0)
 cyl('壓縮機頂蓋',(xc,yc,zl+1.13),.10,.05,'stblack','Z',14,0);cyl('壓縮機油杯',(xc+.05,yc,zl+1.20),.035,.10,'stgold','Z',10,0)
 st_pipe('壓縮機銅管',[(xc+.10,yc+.13,zl+.70),(xc+.10,yc+.16,zl+.45),(xc+.08,yc+.17,zl+.02)],.010,'stgold',5)
 cyl('步道上直立筒',(2.66,.90,zl+.24),.11,.48,'stblack','Z',14,0)
 for z in [zl+.10,zl+.38]:cyl('直立筒箍',(2.66,.90,z),.118,.03,'stsoot','Z',14,0)
 box('機械式給油器',(2.30,-.92,zl+.13),(.26,.22,.26),'stblack',.01);cyl('給油器手輪',(2.30,-1.04,zl+.15),.06,.02,'stgold','Y',10,0)
 # 駕駛室：側面前段一扇黃框玻璃窗，後面上半開放、下半是腰板，最後面是出入口；門上有雨遮，門口黃色扶手與銀色扶手。
 xcr=-3.19;ze,crown=3.07,3.35;zw=2.25;xw0,xw1=-2.02,-2.32;zw0,zw1=2.30,2.94;xo,xd,zo=-2.42,-2.74,2.97
 sidep=[(xcf,zl),(xcf,ze),(xcr,ze),(xcr,zl),(xcr+.07,zl),(xcr+.07,zo),(xo,zo),(xo,zw),(xd,zw),(xd,zl)]
 for side in [-1,1]:
  use('01');ct_plate('駕駛室側板',sidep,side*(hw-.03),side*hw,'stblack')
  ty_xplate('門上雨遮',[(side*hw,zo+.05),(side*(hw+.10),zo-.005),(side*(hw+.10),zo-.02),(side*hw,zo+.035)],xcr,xo+.04,'stblack')
  box('門口後緣黃條',(xcr+.085,side*(hw+.004),(zl+zo)/2),(.03,.01,zo-zl-.06),'stline',0)
  use('02');panel('駕駛室側窗玻璃',((xw0+xw1)/2,side*(hw+.002),(zw0+zw1)/2),xw0-xw1-.02,zw1-zw0-.02,'glass',r=.04,depth=.012)
  for a,b in [((xw0,zw0),(xw1,zw0)),((xw1,zw0),(xw1,zw1)),((xw1,zw1),(xw0,zw1)),((xw0,zw1),(xw0,zw0))]:ct_bar('駕駛室窗黃框',a,b,.032,.012,side*(hw+.012),'stline')
  use('05');rod('腰板扶手',(xw0+.02,side*(hw+.035),2.03),(xd+.07,side*(hw+.035),2.03),.014,'metal',6)
  st_pipe('門口黃色扶手',[(xw1,side*(hw+.03),zw0-.03),(xd+.05,side*(hw+.03),zw0-.03),(xd+.02,side*(hw+.03),zw0-.09),(xd+.02,side*(hw+.03),zl+.06)],.016,'stline',6)
  rod('門口前扶手',(xd+.07,side*(hw+.045),zl+.08),(xd+.07,side*(hw+.045),2.16),.013,'metal',6);rod('門口後扶手',(xcr+.035,side*(hw+.04),zl+.08),(xcr+.035,side*(hw+.04),2.36),.013,'metal',6)
  rod('駕駛室前角扶手',(xcf+.035,side*(hw-.07),2.44),(xcf+.035,side*(hw-.07),2.90),.014,'metal',6)
  for z in [.50,.86]:box('司機踏階',((xd+xcr)/2+.04,side*(hw-.02),z),(.34,.24,.035),'stsoot',0)
  for x in [xd+.02,xcr+.06]:rod('踏階吊架',(x,side*(hw+.06),.48),(x,side*(hw+.06),zl-.04),.016,'stsoot',6)
 use('03');panel('駕駛室側銘牌',(xw0-.15,-(hw+.004),1.72),.13,.08,'stplate',r=.01,depth=.008)
 use('01');top=lambda y:ze+(crown-ze)*(1-(y/(hw+.08))**2)
 wall=[(-hw+.02,zl),(hw-.02,zl)]+[(hw-.02-2*(hw-.02)*i/12,top(hw-.02-2*(hw-.02)*i/12)-.03) for i in range(13)]
 ty_xplate('駕駛室前牆',wall,xcf-.06,xcf,'stblack');ty_xplate('駕駛室後牆',wall,xcr,xcr+.06,'stblack')
 box('駕駛室地板',((xcf+xcr)/2,0,zl+.03),(xcf-xcr,2*hw-.04,.06),'stsoot',0);box('火箱後板',(xcf-.20,0,(zl+2.72)/2),(.30,1.30,2.72-zl),'stsoot',.02)
 k=14;roof=[(-hw-.08+2*(hw+.08)*i/k,top(-hw-.08+2*(hw+.08)*i/k)) for i in range(k+1)]
 ty_xplate('駕駛室圓拱頂',roof+[(y,z-.05) for y,z in reversed(roof)],xcr-.23,xcf+.04,'stblack',True,{0,k,k+1,2*k+1})
 use('05');box('駕駛室頂通風器',(-2.36,0,crown+.035),(.62,.52,.12),'stblack',.02)
 st_pipe('通風器把手',[(-2.19,-.15,crown+.09),(-2.19,-.15,crown+.14),(-2.19,.15,crown+.14),(-2.19,.15,crown+.09)],.012,'metal',6)
 # 前牆：外側長圓窗、內側上方圓窗，都是銅框；後牆兩扇長圓窗；屋頂後緣中央是後端燈（不發光的鏡片）。
 for side in [-1,1]:
  ck_archwin(xcf,1,side*.85,2.46,2.98,.27);ck_archwin(xcr,-1,side*.52,2.52,3.00,.27)
  st_ring_x('圓窗銅框',xcf+.012,side*.41,2.93,.10,.13,.03,'stgold',20);cyl('圓窗',(xcf+.006,side*.41,2.93),.105,.012,'glass','X',20,0)
 use('03');xrl=xcr-.12;box('後端燈座',(xrl,0,crown),(.24,.20,.03),'stblack',0);cyl('後端燈燈殼',(xrl,0,crown+.085),.085,.22,'stblack','X',18,0);cyl('後端燈鏡片',(xrl-.115,0,crown+.085),.062,.012,'stlens','X',18,0)
 # 煤櫃：接在駕駛室後牆後面，上緣往後外張；頂上是煤；後牆紅色車號牌。
 xbk,zbt=-3.70,2.46
 use('01');ct_plate('煤櫃',[(xcr,zl),(xbk,zl),(xbk,zbt-.22),(xbk-.09,zbt),(xcr,zbt)],-hw,hw,'stblack')
 for side in [-1,1]:ct_plate('煤櫃側上緣',[(xcr,zbt-.03),(xbk-.09,zbt-.03),(xbk-.09,zbt+.02),(xcr,zbt+.02)],side*(hw-.01),side*(hw+.03),'stsoot')
 box('煤櫃後上緣',(xbk-.09,0,zbt-.005),(.04,2*hw+.06,.05),'stsoot',0);st_coal(xbk-.06,xcr-.02,hw-.05,zbt,.13,5,8,18)
 use('03');panel('煤櫃後端車牌',(xbk-.01,0,1.92),.52,.21,'stplate','front',r=.012,depth=.012);text_label('CK101',(xbk-.022,0,1.92),.11).rotation_euler=Matrix(((0,0,-1),(-1,0,0),(0,1,0))).to_euler()
 use('05')
 for side in [-1,1]:
  rod('煤櫃後扶手',(xbk-.03,side*(hw-.14),zl+.10),(xbk-.03,side*(hw-.14),zbt-.30),.013,'metal',6)
  st_pipe('煤櫃側扶手',[(xcr-.05,side*(hw+.035),1.80),(xcr-.05,side*(hw+.035),zbt-.16),(xcr-.10,side*(hw+.035),zbt-.11),(xbk+.08,side*(hw+.035),zbt-.11)],.013,'metal',6)
 # 前後端梁、排障器（直柵）、車鉤、氣管；前端甲板上的橫扶手與兩支圓頭立桿。
 use('01');box('緩衝梁',(xf,0,.74),(.14,2*hb,.42),'stblack',0);box('後端緩衝梁',(-xf,0,.76),(.14,2*hb,.46),'stblack',0)
 use('04')
 for end in [-1,1]:
  xp=end*(xf+.07)
  for i in range(11):rod('排障器直柵',(xp+end*.24,-.90+i*.18,.14),(xp+end*.06,-.90+i*.18,.50),.028,'stblack',6)
  rod('排障器上緣',(xp+end*.06,-.98,.50),(xp+end*.06,.98,.50),.03,'stblack',6);rod('排障器下緣',(xp+end*.24,-.98,.14),(xp+end*.24,.98,.14),.034,'stblack',6)
  for side in [-1,1]:box('排障器吊架',(xp+end*.03,side*.66,.40),(.06,.10,.34),'stblack',0);box('排障器立柱',(xp+end*.10,side*1.02,.47),(.05,.09,.70),'stblack',0)
 for side in [-1,1]:
  box('前端踏階',(xf-.12,side*1.13,.34),(.22,.24,.035),'stsoot',0);rod('踏階吊架',(xf-.12,side*1.22,.34),(xf-.12,side*1.22,.56),.016,'stsoot',6)
  use('05');rod('前端標誌桿',(xs+.44,side*1.06,zdk),(xs+.44,side*1.06,zdk+.78),.016,'metal',8)
  cyl('標誌桿圓頭',(xs+.44,side*1.06,zdk+.80),.032,.05,'metal','Z',10,.006);cyl('標誌桿座',(xs+.44,side*1.06,zdk+.015),.045,.03,'metal','Z',10,0);use('04')
 use('05');st_pipe('前端橫扶手',[(xf+.03,-1.08,zdk),(xf+.03,-1.02,zdk+.20),(xf+.03,1.02,zdk+.20),(xf+.03,1.08,zdk)],.016,'stblack',6)
 for y in [-.45,.45]:rod('前端扶手支柱',(xf-.10,y,zdk),(xf+.03,y,zdk+.20),.014,'stblack',6)
 ck_coupler(xf+.14,1,.80);st_hose(xf+.09,.72);box('折角塞門',(xf+.12,.40,.77),(.07,.06,.09),'strod',.01)
 ck_coupler(-xf-.14,-1,.80);st_hose(-xf-.34,.72,-1)
 # 台枠、汽缸與外罩、閥室、步道下的主空氣筒、灰箱。
 use('04');xcy,zcy=2.47,.62
 for side in [-1,1]:
  box('主台枠',(0,side*.52,.90),(7.40,.10,.56),'stsoot',0)
  cyl('外置汽缸',(xcy,side*1.00,zcy),.23,.58,'stblack','X',24,0);st_cladding(xcy,side*1.20,zcy+.04,zl-.03,.28,.70)
  box('導框支架',(1.72,side*.88,.92),(.07,.40,.50),'stsoot',0)
  cyl('主空氣筒',(-.50,side*1.04,1.07),.125,1.05,'stblack','X',16,0)
  for x in [-.90,-.10]:box('空氣筒吊帶',(x,side*1.04,1.13),(.04,.27,.16),'stsoot',0)
 box('灰箱',(-1.05,0,.92),(.90,.90,.50),'stsoot',0)
 # 輪子：輻條動輪三軸、先輪與從輪也是輻條輪，輪箍外側整圈白；連結桿與主連桿紅色。
 for x in dxs:cyl('動輪軸',(x,0,R),.085,2*yw-.10,'stsoot','Y',14,0)
 for side,th in [(-1,math.radians(-40)),(1,math.radians(50))]:
  for i,x in enumerate(dxs):
   ct_wheel(x,side*yw,R,13,white=False,counter=(th+math.pi,math.radians(90 if i==main else 62)));st_ring_y('輪箍白線',x,side*(yw+.058),R,R-.085,R-.012,.008,'white',44)
  st_motion(side,dxs,main,R,.27,xcy,zcy,1.98,1.72,(.085,.095),yw)
 for x in [xlw,xtw]:
  cyl('先從輪軸',(x,0,rw),.065,1.62,'stsoot','Y',12,0)
  for side in [-1,1]:ct_wheel(x,side*.86,rw,9,white=False);st_ring_y('輪箍白線',x,side*(.86+.058),rw,rw-.075,rw-.012,.008,'white',36)
 box('先台車架',(xlw,0,.50),(.80,1.24,.12),'stsoot',0);box('從台車架',(xtw,0,.54),(.86,1.30,.12),'stsoot',0)

BUILDERS.update({'ck101':ck101})
