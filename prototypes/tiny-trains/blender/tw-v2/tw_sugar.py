"""台糖五分車（地圖用，不進收藏車庫）：各園區機車與客車照現況塗裝各做一款。
尺寸照照片比例估，沒有官方車長；不放廠牌與營運商標誌，車號不放字，側板的照片與彩繪花草是別人的作品，只用色塊代替。參考照片只在本機比對：
Commons「DIEMA B.JPG」（SSR2000，CC BY-SA 3.0）、「臺糖德馬牌機車、650號蒸氣機車及Dougal蒸氣機車於蒜頭糖廠-2.jpg」（台灣糖業公司，Attribution）、
「勝利號.jpg」（Wengch，CC BY-SA 4.0）；塗裝另對照五個園區的遊記照片（溪湖 2020、蒜頭 2026、烏樹林 2021、橋頭 2015、新營 2024）。"""
import math
from tw_specs import add
from tw_models import *
from tw_steam import st_colours
from tw_classic import ct_plate,ct_bar,ty_xplate
from tw_extra import small_trucks

add('tscdiema','forestloco',L=5.8,W=1.9,H=2.75,axles=3,power='diesel',body='E5A01C',accent='B5281F',label='德馬')
add('tscdiemaw','forestloco',L=5.8,W=1.9,H=2.75,axles=3,power='diesel',body='C9802A',accent='7B2331',label='德馬')
add('tschitachi','forestloco',L=5.8,W=1.9,H=2.9,axles=3,power='diesel',body='4E6E57',accent='C4401F',label='日立')
add('tschitachiq','forestloco',L=5.8,W=1.9,H=2.9,axles=3,power='diesel',body='6A2B2C',accent='E0891F',label='日立')
add('tscvictory','railcar',L=9.0,W=2.15,H=3.1,axles=2,power='diesel',body='2450A4',accent='F2EFE4',label='勝利號')
add('tscopen','forestcoach',L=5.4,W=1.9,H=2.5,axles=2,power='unpowered',body='E6DFC8',accent='2E9AA0',label='五分車')
add('tscwhite','forestcoach',L=5.4,W=1.9,H=2.5,axles=2,power='unpowered',body='EFEFEA',accent='1F5A3C',label='五分車')
add('tscgreen','forestcoach',L=5.4,W=1.9,H=2.5,axles=2,power='unpowered',body='1F6B52',accent='E08A2A',label='五分車')
add('tsccream','forestcoach',L=5.4,W=1.9,H=2.5,axles=2,power='unpowered',body='E9DDB4',accent='C9BE9C',label='五分車')

def sugar_colours():
 st_colours();hood_colours()
 color('tsyel','E5A01C',.06,.38,.24);color('tsred','B5281F',.06,.40,.22);color('tsslat','8A5A1C',.10,.45,.10);color('tstank','C98A24',.10,.40,.18)
 color('tsblue','2450A4',.06,.32,.32);color('tswhite','F2EFE4',.06,.34,.26);color('tssilver','C9CED0',.55,.25,.20)
 color('tsroof','22262A',.15,.42,.20);color('tsteal','3E9C8C',.05,.45,.12);color('tsseat','8A5A34',.05,.60,.05);color('tsamber','F0A325',.05,.30,.30)

def both_ends(n):
 """從第 n 個零件起是建在 +X 端的，複製一份到 −X 端。"""
 mirror_cab(list(p.MODEL[n:]))

def drawgear(xe,z,frame='hdblack'):
 """車端連結器（建在 +X 端）：緩衝座、鉤頭與鉤舌、插銷、兩側制軔軟管、安全鏈。"""
 use('07');box('緩衝座',(xe+.05,0,z),(.12,.40,.30),frame,.01)
 for sd in [-1,1]:box('緩衝座導板',(xe+.13,sd*.14,z),(.12,.05,.26),frame,0)
 box('鉤頭',(xe+.17,0,z),(.20,.17,.15),'metal',.01);box('鉤舌',(xe+.27,.05,z),(.08,.09,.13),'metal',.01);cyl('鉤頭插銷',(xe+.22,0,z+.10),.022,.16,'metal','Z',10,0)
 for sd in [-1,1]:line('制軔軟管',[(xe+.03,sd*.30,z+.12),(xe+.13,sd*.33,z-.06),(xe+.08,sd*.40,z-.22)],.020,'hdhose')
 line('安全鏈',[(xe+.06,-.20,z-.12),(xe+.17,-.10,z-.24),(xe+.17,.10,z-.24),(xe+.06,.20,z-.12)],.014,'metal')

def running_gear(xs,r,crank=False,tank=None,tank_colour='tsred'):
 """三軸小車輪、外側車架與軸箱、彈簧、砂管、閘瓦；crank 畫連桿；tank 是車架外的橫放風缸位置。"""
 use('04')
 for x in xs:
  cyl('輪軸',(x,0,r),.05,1.10,'stblack','Y',10,0)
  for sd in [-1,1]:
   o=cyl('小車輪',(x,sd*.46,r),r,.10,'stblack','Y',24,0);o['wheel_center']=True;o['radius']=r
   torus_y('輪緣',(x,sd*.40,r),r*.96,.016,'metal',n=24,m=4)
   box('軸箱',(x,sd*.66,r+.02),(.22,.12,.24),'hdblack',.01);box('軸箱蓋',(x,sd*.73,r+.02),(.14,.03,.14),'hdframe',0)
   for k in range(3):box('板彈簧',(x,sd*.70,r+.20+k*.03),(.46-k*.12,.06,.022),'metal',0)
   box('閘瓦',(x+r+.03,sd*.46,r),(.05,.10,.24),'hdframe',0)
   if crank:box('平衡塊',(x,sd*.80,r-.02),(.16,.05,.32),'hdframe',.02);cyl('曲柄銷',(x,sd*.84,r+.08),.045,.07,'metal','Y',12,0)
 for sd in [-1,1]:
  box('外側車架',((xs[0]+xs[-1])/2,sd*.62,.60),(xs[-1]-xs[0]+1.0,.07,.20),'hdframe',.01)
  if crank:ct_bar('連結桿',(xs[0],r+.08),(xs[-1],r+.08),.07,.035,sd*.85,'metal')
  for x in [xs[0]-.42,xs[-1]+.42]:line('砂管',[(x,sd*.50,.80),(x+(.12 if x<0 else -.12),sd*.47,.30),(x+(.16 if x<0 else -.16),sd*.46,.10)],.018,'hdframe')
  if tank is not None:
   cyl('橫放風缸',(tank,sd*.79,.60),.14,.80,tank_colour,'X',20,.02)
   for d in [-.26,.26]:box('風缸箍',(tank+d,sd*.79,.60),(.03,.30,.30),'hdblack',0)

def half_plane(poly,g):
 return clip_poly(poly,g,lambda a,b,t:(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t))

def hazard_beam(xe,hw,z0,z1,chamfer=.16):
 """黃黑斜紋端板（建在 +X 端）：下面兩角切掉；左右兩半的黃紋由外下往內上斜，在中線頂上會合。"""
 use('01');out=[(-hw,z0+chamfer),(-hw+chamfer,z0),(hw-chamfer,z0),(hw,z0+chamfer),(hw,z1),(-hw,z1)]
 ty_xplate('端板',out,xe-.06,xe,'hdblack')
 for sd in [-1,1]:
  for k in range(-3,9):
   a=k*.21;s=[(sd*(a+0),z0),(sd*(a+.10),z0),(sd*(a+.10-(z1-z0)*.85),z1),(sd*(a-(z1-z0)*.85),z1)]
   for g in [lambda q:q[0]*sd-.004,lambda q:hw-.01-q[0]*sd,lambda q:(hw-q[0]*sd)+(q[1]-z0)-chamfer]:
    if len(s)>2:s=half_plane(s,g)
   if len(s)>2:ty_xplate('黃色警戒斜紋',s if sd<0 else list(reversed(s)),xe,xe+.008,'tsyel')

def handrail(pts,mat='hdrail',r=.017):
 use('07');line('扶手',pts,r,mat)

def cab_glass(name,x,sd,y,z,w,h,frame='hdblack'):
 use('02');panel(name+'框',(x,sd*(y+.006),z),w,h,frame,r=.04);panel(name,(x,sd*(y+.016),z),w-.08,h-.08,'glass',r=.03,depth=.012)

def diema(body,skirt,line_colour='hdblack',louvre='tsslat',trim='hdblack'):
 """德馬 B 型（德國 Diema）：長機房那端是整面橫條散熱器格柵，駕駛室在另一端。腰上兩道細黑線；機房側面四扇百葉門、靠駕駛室一塊黑色進氣口；
 機房頂前緣一對圓頭燈、紅色喇叭；駕駛室前窗往外掀，車頂倒角、頂上紅色警示燈；車架四周深色裙板，三軸藏在外側車架裡，中間一支橫放風缸。"""
 deck=.90;xg,xc,xr=2.52,-.62,-2.42;hw,cw=.70,.82
 use('01');box('走道板',(-.02,0,deck-.03),(5.36,1.80,.06),'hdframe',0)
 for sd in [-1,1]:
  box('車架側裙',(-.02,sd*.905,.76),(5.36,.05,.26),skirt,.01)
  for x in [-1.9,-.9,.1,1.1,2.1]:box('側裙加強肋',(x,sd*.934,.76),(.05,.016,.22),skirt,0)
 n=len(p.MODEL);box('端梁',(2.72,0,.62),(.12,1.90,.64),skirt,.02)
 for sd in [-1,1]:box('緩衝墊座',(2.80,sd*.78,.80),(.06,.14,.14),'hdblack',0);cyl('緩衝墊',(2.85,sd*.78,.80),.05,.06,'hdframe','X',12,0);box('端梁踏階',(2.60,sd*.84,.36),(.24,.16,.03),'hdblack',0)
 drawgear(2.78,.56);both_ends(n)
 block('機房',[(xc-.02,hw,deck,2.00,.16),(xg,hw,deck,1.96,.16)],body);box('機房頂蓋',(1.10,0,2.00),(2.0,.62,.05),body,.01)
 for k in range(4):box('頂蓋鉸鏈',(.32+k*.52,0,2.03),(.05,.66,.02),trim,0)
 block('駕駛室',[(xr,cw,deck,2.46,.02),(xc,cw,deck,2.46,.02)],body);block('駕駛室倒角車頂',[(xr-.03,cw+.03,2.44,2.72,.22),(xc+.03,cw+.03,2.44,2.72,.22)],body)
 for x in [-2.0,-1.52,-1.04]:box('車頂壓條',(x,0,2.725),(.03,1.20,.014),body,0)
 for z in [1.60,1.70]:
  plan_band('腰線',[(xr,cw),(xc,cw)],z,z+.035,line_colour);plan_band('腰線',[(xc,hw),(xg,hw)],z,z+.035,line_colour);front_patch('正面腰線',lambda y,z:xg,-hw,hw,z,z+.035,line_colour,.010,cols=2,rows=1)
 g=lambda y,z:xg;front_panel('散熱器格柵框',g,0,1.31,1.10,.70,'hdblack',.02,.02,rows=2)
 for i in range(11):box('散熱器百葉',(xg+.045,0,1.015+i*.059),(.035,.98,.026),louvre,0)
 for sd in [-1,1]:box('格柵邊柱',(xg+.04,sd*.52,1.31),(.04,.04,.70),body,0)
 front_panel('廠牌位置空牌',g,0,1.83,.34,.10,'hdblack',.01,.02,rows=2);front_panel('廠牌位置空牌邊',g,0,1.83,.37,.13,'tssilver',.01,.012,rows=2)
 for sd in [-1,1]:
  lamp('格柵下角小燈',g,sd*.62,1.00,.045);lamp('機房頂頭燈',lambda y,z:xg-.26,sd*.13,2.14,.09);cyl('頭燈外殼',(xg-.34,sd*.13,2.14),.105,.16,'tssilver','X',20,.01)
  box('頭燈座',(xg-.34,sd*.13,2.03),(.10,.05,.08),'hdblack',0);cyl('反光片',(xg+.012,sd*.62,1.52),.035,.02,'tsred','X',12,0)
  handrail([(2.66,sd*.86,deck),(2.66,sd*.86,1.62),(2.36,sd*.74,1.72)],trim);handrail([(xg-.10,sd*.72,1.84),(-.50,sd*.72,1.88)],trim,.014)
  for k in range(5):rod('扶手座',(xg-.16-k*.70,sd*.68,1.84),(xg-.16-k*.70,sd*.73,1.85),.012,trim)
  for k in range(4):
   x=2.14-k*.62;use('02')
   for d in [-.13,.13]:
    for i in range(9):box('百葉開孔',(x+d,sd*(hw+.004),1.12+i*.046),(.19,.012,.020),'hdblack',0)
   box('檢修門門縫',(x+.31,sd*(hw+.006),1.28),(.014,.010,.72),'hdblack',0)
   for z in [1.02,1.54]:box('檢修門鉸鏈',(x+.28,sd*(hw+.012),z),(.06,.018,.03),'hdframe',0)
   cyl('檢修門把手',(x-.27,sd*(hw+.02),1.30),.022,.03,'metal','Y',10,0)
  use('02');panel('進氣口框',(-.42,sd*(hw+.008),1.30),.30,.52,'hdblack',r=.02)
  for i in range(6):box('進氣口百葉',(-.42,sd*(hw+.024),1.10+i*.08),(.25,.014,.02),'hdslat',0)
  cab_glass('駕駛室側窗',-1.08,sd,cw,2.06,.58,.54);cab_glass('門窗',-1.92,sd,cw+.010,2.06,.42,.54)
  for d in [-.28,.28]:box('駕駛室門縫',(-1.92+d,sd*(cw+.006),1.66),(.014,.012,1.42),'hdblack',0)
  box('門把',(-1.70,sd*(cw+.03),1.52),(.10,.03,.03),'metal',0);box('通風百葉框',(-1.08,sd*(cw+.006),1.28),(.42,.012,.30),'hdblack',0)
  for i in range(5):box('通風百葉',(-1.08,sd*(cw+.016),1.18+i*.05),(.36,.012,.018),'hdslat',0)
  handrail([(-2.28,sd*(cw+.05),1.10),(-2.28,sd*(cw+.05),2.00)],trim);handrail([(-1.56,sd*(cw+.05),1.10),(-1.56,sd*(cw+.05),2.00)],trim)
  for z in [.34,.60]:box('登車踏階',(-1.92,sd*.90,z),(.42,.16,.035),'hdblack',0)
  front_panel('前窗框',lambda y,z:xc,sd*.42,2.24,.60,.40,'hdblack',.03,.012);front_panel('前窗',lambda y,z:xc,sd*.42,2.24,.52,.32,'glass',.02,.022)
 ct_plate('掀起的前窗',[(xc+.02,2.47),(xc+.40,2.33),(xc+.40,2.31),(xc+.02,2.45)],-.72,-.12,'glass');handrail([(xc+.36,-.42,2.32),(xc+.03,-.42,2.10)],trim,.010);wiper(lambda y,z:xc,.42,2.24,.24)
 use('05');cyl('紅色喇叭',(.10,.34,2.16),.055,.10,'tsred','X',16,0);cyl('喇叭管',(-.10,.34,2.14),.022,.34,'tsred','X',10,0);cyl('喇叭座',(-.02,.34,2.06),.02,.12,'hdblack','Z',8,0)
 cyl('紅色警示燈',(-1.05,0,2.80),.075,.14,'taillamp','Z',16,0);cyl('警示燈座',(-1.05,0,2.73),.09,.03,'hdblack','Z',16,0)
 cyl('排氣管',(-.42,-.32,2.22),.055,.52,'hdblack','Z',14,0);cyl('排氣管帽',(-.42,-.32,2.50),.075,.04,'hdblack','Z',14,0)
 n=len(p.MODEL);r=lambda y,z:-xr
 for sd in [-1,1]:
  front_panel('後窗框',r,sd*.42,2.10,.54,.50,'hdblack',.04,.010);front_panel('後窗',r,sd*.42,2.10,.46,.42,'glass',.03,.020);wiper(r,sd*.42,2.08,.26)
  lamp('後頭燈',lambda y,z:-xr-.02,sd*.14,2.56,.075);cyl('頭燈外殼',(-xr-.02,sd*.14,2.56),.09,.10,'tssilver','X',18,.01)
  lamp('後角小紅燈',r,sd*.68,1.06,.045,red=True);box('後方小百葉',(-xr+.010,sd*.64,1.36),(.012,.16,.46),'hdblack',0);handrail([(-xr+.06,sd*.50,1.10),(-xr+.06,sd*.50,1.50)],trim)
 front_panel('廠牌位置空牌',r,0,1.80,.32,.10,'hdblack',.01,.022,rows=2);to_rear(list(p.MODEL[n:]))
 running_gear([-1.35,0,1.35],.33,tank=.68,tank_colour=skirt)

def tscdiema(s):
 """蒜頭（橘黃車身、紅色車架）。"""
 sugar_colours();diema('tsyel','tsred')
def tscdiemaw(s):
 """烏樹林（橘褐車身、酒紅車架）；駕駛室那端朝前行駛。駕駛室正面的蝴蝶蘭彩繪不畫。"""
 sugar_colours();color('tsoch','C9802A',.06,.40,.22);color('tsmar','7B2331',.06,.42,.18);diema('tsoch','tsmar')

def hitachi(up,low,sill,cab,hood_top,stack,rim='tswhite'):
 """日立柴油機車：散熱器那端朝前，機房在前、駕駛室接客車。上下兩色、中間一道白帶，白帶在正面橫條百葉上折成 V 字；
 駕駛室前牆兩扇圓角窗，中間一支粗進氣筒從機房頂立到車頂上方，旁邊一顆喇叭；機房前端一盞帶架頭燈；白色扶手；黃黑斜紋端板。"""
 deck=.92;xf,xm,xc,xr=2.52,1.92,-.55,-2.46;fw,hw,cw=.86,.70,.90;b0,b1=1.62,1.71;top=2.04
 use('01');box('走道板',(0,0,deck-.03),(5.36,1.82,.06),'hdframe',0);box('車架大梁',(0,0,.78),(5.2,1.10,.20),'hdblack',0)
 for sd in [-1,1]:box('走道邊',(0,sd*.91,deck-.055),(5.36,.045,.11),sill,.005)
 n=len(p.MODEL);hazard_beam(2.74,.94,.26,.92);use('07')
 for sd in [-1,1]:box('緩衝托架',(2.79,sd*.80,.74),(.10,.14,.05),'hdblack',0);box('緩衝托架立板',(2.77,sd*.80,.68),(.06,.05,.16),'hdblack',0);box('端部踏階',(2.52,sd*.86,.44),(.26,.14,.03),'hdblack',0)
 drawgear(2.75,.56);both_ends(n)
 # 機房（前段散熱器罩比後段寬）、駕駛室
 def two(name,rings,split_lo=None):
  block(name,[(x,w,deck,b1,.002) for x,w in rings],low);block(name+'上半',[(x,w,b1-.01,top,.10) for x,w in rings],up)
 two('散熱器罩',[(xm,fw),(xf,fw)]);two('機房',[(xc-.02,hw),(xm+.02,hw)]);block('機房頂蓋',[(xc+.05,hw-.16,top-.01,top+.05,.03),(xm-.05,hw-.16,top-.01,top+.05,.03)],hood_top)
 block('駕駛室下半',[(xr,cw,deck,b1,.002),(xc,cw,deck,b1,.002)],low);block('駕駛室上半',[(xr,cw,b1-.01,2.60,.02),(xc,cw,b1-.01,2.60,.02)],cab)
 k=12;hwr=cw+.05;arc=[(-hwr+2*hwr*i/k,2.55+.22*(1-abs(-1+2*i/k)**3.2)) for i in range(k+1)];ty_xplate('弧形車頂',[(y,z+.05) for y,z in arc]+list(reversed(arc)),xr-.10,xc+.10,cab,True,{0,k,k+1,2*k+1})
 plan_band('白帶',[(xr,cw),(xc,cw)],b0,b1,rim);plan_band('白帶',[(xc,hw),(xm,hw)],b0,b1,rim);plan_band('白帶',[(xm,fw),(xf,fw)],b0,b1,rim)
 f=lambda y,z:xf
 for sd in [-1,1]:a,b=sorted((sd*.64,sd*fw));front_patch('正面白帶',f,a,b,b0,b1,rim,.010,cols=2,rows=1)
 # 百葉：每一片照 V 字切成中央上色、白、下色三段
 front_panel('散熱器百葉框',f,0,1.46,1.30,.84,'hdblack',.02,.012,rows=2);lo,hi=1.10,1.83;rowsn=14
 for i in range(rowsn):
  z=lo+(hi-lo)*i/(rowsn-1);e=[]
  for q in (z-.017,z+.017):
   yo=.64 if q>=b0+.06 else max(0,(q-1.10)/(b0+.06-1.10))*.64;yi=.64 if q>=b1+.03 else max(0,(q-1.27)/(b1+.03-1.27))*.64
   e.append((yo,min(yi,yo)))
  (o0,i0),(o1,i1)=e
  for l0,h0,l1,h1,m in [(-.64,-o0,-.64,-o1,low),(-o0,-i0,-o1,-i1,rim),(-i0,i0,-i1,i1,up),(i0,o0,i1,o1,rim),(o0,.64,o1,.64,low)]:
   if h0-l0>.004 or h1-l1>.004:ty_xplate('百葉片',[(l0,z-.017),(max(h0,l0+.002),z-.017),(max(h1,l1+.002),z+.017),(l1,z+.017)],xf+.022,xf+.067,m)
 for sd in [-1,1]:
  handrail([(xf+.05,sd*.80,1.02),(xf+.05,sd*.80,1.92),(xf-.05,sd*.80,1.98)]);handrail([(xm+.10,sd*(fw+.05),1.02),(xm+.10,sd*(fw+.05),1.92)]);handrail([(xm-.10,sd*.60,top+.10),(xc+.30,sd*.60,top+.10)])
  for q in range(4):rod('扶手座',(xm-.16-q*.62,sd*.60,top),(xm-.16-q*.62,sd*.60,top+.10),.013,'hdrail')
  handrail([(xf-.06,sd*.16,top+.10),(xf-.06,sd*.78,top+.10),(xm+.06,sd*.78,top+.10)]);rod('扶手座',(xf-.06,sd*.78,top-.04),(xf-.06,sd*.78,top+.10),.013,'hdrail')
  use('02')
  for q in range(4):
   x=1.60-q*.56
   box('檢修門門縫',(x+.28,sd*(hw+.006),1.46),(.014,.010,1.02),'hdblack',0)
   for i in range(7):box('上百葉',(x,sd*(hw+.010),1.78+i*.028 if i<6 else 1.76),(.44,.014,.014),'hdblack',0)
   for i in range(8):box('下百葉',(x,sd*(hw+.010),1.30+i*.036),(.44,.016,.018),'hdblack',0)
   for z in [1.02,1.22]:box('檢修門鉸鏈',(x+.24,sd*(hw+.012),z),(.07,.018,.03),low,0)
   cyl('檢修門把手',(x-.22,sd*(hw+.02),1.16),.022,.03,'metal','Y',10,0)
  box('工具箱',(xc+.20,sd*(hw+.10),1.24),(.30,.20,.60),low,.02);box('工具箱蓋縫',(xc+.20,sd*(hw+.206),1.44),(.28,.010,.012),'hdblack',0)
  cab_glass('駕駛室側窗',-1.20,sd,cw,2.12,.70,.58)
  box('側窗中柱',(-1.20,sd*(cw+.026),2.12),(.03,.012,.50),cab,0);cab_glass('側門窗',-2.02,sd,cw,2.12,.44,.58)
  for d in [-.29,.29]:box('側門門縫',(-2.02+d,sd*(cw+.006),1.70),(.014,.012,1.52),'hdblack',0)
  box('門把',(-1.80,sd*(cw+.03),1.50),(.10,.03,.03),'metal',0);panel('號牌',(-1.10,sd*(cw+.010),1.42),.26,.14,'tsred',r=.01)
  for x in [-2.36,-1.68]:handrail([(x,sd*(cw+.05),1.02),(x,sd*(cw+.05),2.10)])
  for z in [.34,.62]:box('登車踏階',(-2.02,sd*.90,z),(.44,.16,.035),'hdblack',0)
  fc=lambda y,z:xc;front_panel('前窗框',fc,sd*.55,2.28,.58,.46,'hdblack',.10,.012);front_panel('前窗',fc,sd*.55,2.28,.50,.38,'glass',.08,.022);wiper(fc,sd*.52,2.28,.24)
  lamp('走道紅色標誌燈',lambda y,z:2.62,sd*.72,1.02,.055,red=True);rod('標誌燈支桿',(2.60,sd*.72,deck),(2.60,sd*.72,1.02),.014,'hdblack')
  cyl('屋簷紅燈',(xc+.12,sd*.80,2.60),.03,.04,'taillamp','X',10,0)
 use('05');cyl('進氣筒',(xc+.24,0,2.52),.20,1.00,stack,'Z',28,.02);cyl('進氣筒頂蓋',(xc+.24,0,3.03),.21,.03,stack,'Z',28,0);cyl('進氣筒箍',(xc+.24,0,2.30),.21,.03,stack,'Z',28,0)
 cyl('排氣口蓋',(.40,0,top+.12),.17,.08,'tsseat','Z',20,.01);cyl('排氣口',(.40,0,top+.05),.10,.12,'hdblack','Z',16,0)
 cyl('喇叭口',(xc+.34,-.34,2.78),.09,.07,stack,'X',18,0);cyl('喇叭管',(xc+.16,-.34,2.78),.04,.32,stack,'X',12,0)
 lamp('機房頂頭燈',lambda y,z:xf-.32,0,top+.24,.10);cyl('頭燈外殼',(xf-.40,0,top+.24),.115,.16,'tssilver','X',22,.01)
 for sd in [-1,1]:rod('頭燈支架',(xf-.40,sd*.14,top+.02),(xf-.40,sd*.05,top+.16),.014,'hdblack')
 n=len(p.MODEL);r=lambda y,z:-xr
 for sd in [-1,1]:front_panel('後窗框',r,sd*.46,2.16,.56,.52,'hdblack',.06,.010);front_panel('後窗',r,sd*.46,2.16,.48,.44,'glass',.05,.020);wiper(r,sd*.44,2.14,.26);lamp('後角紅燈',r,sd*.76,1.04,.045,red=True);handrail([(-xr+.05,sd*.62,1.06),(-xr+.05,sd*.62,1.52)])
 a=[(-cw,b0,b1)];front_patch('後牆白帶',r,-cw,cw,b0,b1,rim,.008,cols=2,rows=1);lamp('後頭燈',lambda y,z:-xr+.02,0,2.54,.08);cyl('頭燈外殼',(-xr-.01,0,2.54),.095,.10,'tssilver','X',18,.01);to_rear(list(p.MODEL[n:]))
 running_gear([-1.30,-.10,1.10],.33,crank=True,tank=1.90,tank_colour='hdframe')

def tschitachi(s):
 """溪湖：上紅下綠、白色 V 字，駕駛室整個橘紅（2020 年現況）。"""
 sugar_colours();color('txgrn','4E6E57',.06,.42,.20);color('txred','A33A28',.06,.42,.20);color('txcab','C4401F',.06,.38,.24);color('txtop','6E3327',.08,.50,.10)
 hitachi('txred','txgrn','tsyel','txcab','txtop','txcab')
def tschitachiq(s):
 """橋頭：上橘下酒紅、白色 V 字，進氣筒橘色。"""
 sugar_colours();color('tqorg','E0891F',.06,.38,.24);color('tqmar','6A2B2C',.06,.42,.18);color('tqtop','B9701C',.08,.45,.14)
 hitachi('tqorg','tqmar','tsyel','tqorg','tqtop','tqorg')

def tscvictory(s):
 """勝利號（新營，藍白色單節柴油客車）：窗上白、窗下藍，中間一條白腰帶在正面垂成 V 字；圓角車頭三片窗（中間是貫通門、右邊司機窗圓角）；
 黑色弧頂上一排通風器、前端支架頂一顆頭燈、兩角橘色小燈；側面前後各一扇車門、中間一排開著的窗，窗裡是湖水綠；前後黑色排障框。"""
 L,W,H=s['L'],s['W'],s['H'];sugar_colours();zb,ze=.72,2.62;hw=W/2;xe=L/2-.22
 use('01');nose=[(xe,hw-.16),(xe-.05,hw-.09),(xe-.14,hw-.03),(xe-.28,hw)]
 rings=lambda a,b,rt=.002:[(-x,y,a,b,rt) for x,y in nose]+[(x,y,a,b,rt) for x,y in reversed(nose)]
 block('藍色車身',rings(zb,2.30),'tsblue');block('白色窗上',rings(2.28,ze),'tswhite')
 arch=lambda x,y,d:(x,y+.03,ze-.02,H-.12-d,min(.26,H-.12-d-ze-.02))
 drop=(.18,.09,.03,0);block('黑色弧頂',[arch(-x-.03,y,d) for (x,y),d in zip(nose,drop)]+[arch(x+.03,y,d) for (x,y),d in reversed(list(zip(nose,drop)))],'tsroof')
 path=[(-x,y) for x,y in nose]+[(x,y) for x,y in reversed(nose)];plan_band('白色腰帶',path,1.46,1.62,'tswhite')
 head=len(p.MODEL);f=lambda y,z:xe
 for sd in [-1,1]:
  a,b=sorted((0,sd*(hw-.16)));tip=lambda y:1.46-.40*max(0,1-abs(y)/.62)**1.6;front_patch('正面 V 字',f,a,b,tip,1.62,'tswhite',.012,cols=14,rows=2)
  lamp('頂角橘色小燈',lambda y,z:xe-.06,sd*.72,2.60,.035);p.MODEL[-1].data.materials[0]=p.M['tsamber']
 front_panel('貫通門框',f,0,2.02,.50,1.02,'tswhite',.03,.014);front_panel('貫通門玻璃',f,0,2.08,.38,.82,'glass',.02,.024)
 front_panel('左窗框',f,-.58,1.98,.48,.62,'tswhite',.02,.014);front_panel('左窗',f,-.58,1.98,.40,.54,'glass',.02,.024)
 front_panel('司機窗框',f,.58,2.04,.50,.54,'metal',.14,.014);front_panel('司機窗',f,.58,2.04,.44,.48,'glass',.12,.024);wiper(f,.56,2.10,.26)
 use('07')
 for sd in [-1,1]:rod('門邊扶手',(xe+.07,sd*.30,1.50),(xe+.07,sd*.30,2.30),.018,'tswhite');rod('排障框直柱',(xe+.16,sd*.98,.30),(xe+.16,sd*.98,1.06),.035,'hdblack')
 for z in [.32,.50]:box('排障框橫條',(xe+.16,0,z),(.05,1.96,.06),'hdblack',0)
 box('中央連結器',(xe+.16,0,.62),(.34,.34,.16),'hdblack',.01);box('連結器箱',(xe+.05,0,1.02),(.10,.46,.16),'hdblack',.01);mirror_cab(list(p.MODEL[head:]))
 lamp('車頂頭燈',lambda y,z:xe-.40,0,H+.06,.11);use('05');box('頭燈支架',(xe-.42,0,H-.10),(.10,.42,.14),'hdblack',0)
 for k in range(5):box('車頂通風器',(-2.9+k*1.35,0,H-.08),(.56,.34,.12),'tsroof',.03)
 xw=[3.72,3.18]+[1.72-k*.60 for k in range(8)]+[-3.62]
 for sd in [-1,1]:
  y=sd*(hw+.004)
  for x in xw:panel('白色窗框',(x,y,1.99),.52,.60,'tswhite',r=.02);panel('側窗',(x,y+sd*.012,2.02),.42,.50,'glass',r=.02,depth=.012);box('湖水綠窗柱',(x,y+sd*.020,2.02),(.03,.008,.50),'tsteal',0)
  for x in [2.48,-3.02]:
   panel('車門開口',(x,y+sd*.004,1.66),.70,1.74,'tsteal',r=.02);panel('車門裡面',(x+.10,y+sd*.014,1.86),.44,1.26,'glass',r=.02,depth=.012);box('車門踏階',(x,sd*(hw-.02),.52),(.60,.20,.04),'hdblack',0)
   for d in [-.40,.40]:rod('車門扶手',(x+d,sd*(hw+.05),1.20),(x+d,sd*(hw+.05),1.90),.018,'tswhite')
 use('04');box('車底大梁',(0,0,.66),(L-.9,.90,.16),'hdframe',0);box('柴油引擎',(.20,0,.46),(1.60,1.30,.34),'hdframe',.02);cyl('圓筒油箱',(-1.10,.0,.46),.18,1.50,'tstank','Y',18,0)
 small_trucks(L,W,[-2.85,2.85],.30,pitch=.95,frame='hdframe')

def open_coach(post,rail,roof,sill,panel_style,roof_rise=.20,fascia=None,bars=0,posts=(-2.46,-1.55,1.55,2.46),door=(1.62,2.40)):
 """敞篷觀光客車：四邊立柱、弧形薄頂與車頂肋條、腰高側板與管狀欄杆、一端開口加踏階與鏈條、橫排木條長椅；兩軸小轉向架、連結器、車端紅燈。
 door 是開口的 x 範圍；bars>0 欄杆畫成直條。"""
 zf=.74;xe=2.50;hw=.90;eave=2.18;d0,d1=door
 use('01');box('底架',(0,0,zf-.08),(5.06,1.70,.12),'hdframe',0);box('地板',(0,0,zf),(5.0,1.76,.03),'tsseat',0)
 for sd in [-1,1]:
  box('側樑',(0,sd*.885,zf-.07),(5.06,.05,.18),sill,0)
  for x in [-1.9,-.9,.1,1.1,2.0]:box('側樑托架',(x,sd*.90,zf-.12),(.05,.06,.10),'hdframe',0)
 # 弧頂：外皮、兩端弧板、底下一排弧形肋條與三支縱條
 k=12;hr=1.02;arc=lambda q:[(-q+2*q*i/k,eave+roof_rise*(1-(-1+2*i/k)**2)) for i in range(k+1)];top=arc(hr)
 ty_xplate('弧形車頂',[(y,z+.05) for y,z in top]+[(y,z+.015) for y,z in reversed(top)],-2.635,2.635,roof,True,{0,k,k+1,2*k+1})
 for x in [-2.66,2.66]:ty_xplate('車頂端板',[(y,z+.05) for y,z in top]+[(hr,eave-.03),(-hr,eave-.03)],x-.02,x+.02,fascia or roof)
 for i in range(9):x=-2.32+i*.58;ty_xplate('車頂弧肋',[(y,z+.012) for y,z in top]+[(y,z-.03) for y,z in reversed(top)],x-.018,x+.018,post)
 for sd in [-1,1]:box('車頂邊條',(0,sd*(hr-.01),eave+.02),(5.36,.03,.07),fascia or roof,0);box('車頂縱樑',(0,sd*hw,eave-.02),(5.0,.06,.08),post,0)
 for x in posts:
  for sd in [-1,1]:
   box('立柱',(x,sd*hw,(zf+eave)/2),(.075,.075,eave-zf),post,0)
   for q in [-1,1]:
    if abs(x+q*.2)<xe:rod('立柱斜撐',(x+q*.03,sd*hw,eave-.26),(x+q*.24,sd*hw,eave-.05),.014,post)
 # 兩側：腰板＋欄杆；開口掛鏈條
 for sd in [-1,1]:
  segs=[(-xe+.05,d0)]+([(d1,xe-.05)] if xe-.05-d1>.12 else []);y=sd*hw
  for a,b in segs:
   panel_style(a,b,y,sd);w=b-a;use('07')
   if bars:
    n=max(2,int(w/.13))
    for i in range(n+1):box('欄杆直條',(a+w*i/n,y,1.17),(.022,.022,.66),rail,0)
   for z in ([1.50] if bars else [1.42,1.54]):rod('欄杆橫管',(a,y,z),(b,y,z),.024,rail)
   for x in [a,b]:rod('欄杆立管',(x,y,zf),(x,y,1.54),.024,rail)
  line('開口鏈條',[(d0,y,1.38),((d0+d1)/2,y,1.24),(d1,y,1.38)],.012,'yellow');box('踏階',((d0+d1)/2,sd*.93,.46),(.52,.20,.035),'hdframe',0)
  for x in [d0+.12,d1-.12]:box('踏階吊架',(x,sd*.86,.56),(.03,.05,.22),'hdframe',0)
  rod('上車扶手',(d0+.03,sd*.95,1.00),(d0+.03,sd*.95,1.70),.016,rail)
 # 兩端：端板、欄杆、車尾小紅燈
 n=len(p.MODEL)
 box('端板',(xe,0,1.02),(.04,1.70,.50),rail if bars else post,0)
 for z in [1.30,1.54]:rod('端部橫管',(xe,-hw,z),(xe,hw,z),.022,rail)
 for sd in [-1,1]:lamp('車端紅燈',lambda y,z:xe+.02,sd*.76,1.14,.045,red=True)
 rod('手軔機軸',(xe+.06,.52,.80),(xe+.06,.52,1.52),.018,'hdblack');cyl('手軔機轉盤',(xe+.06,.52,1.54),.13,.025,'hdblack','Z',18,0)
 drawgear(2.52,.56);both_ends(n)
 # 長椅：椅面三條、椅背三條、鐵腳
 use('05')
 for i,x in enumerate([-2.05,-1.35,-.65,.05,.75,1.45]):
  for j in range(3):box('椅面木條',(x-.12+j*.12,-.06,1.12),(.10,1.34,.025),'tsseat',0);box('椅背木條',(x+.19+j*.018,-.06,1.26+j*.12),(.022,1.34,.09),'tsseat',0)
  for y in [-.68,.56]:box('長椅鐵腳',(x,y,.93),(.30,.03,.36),'hdframe',0);rod('椅背鐵條',(x+.17,y,1.10),(x+.23,y,1.58),.014,'hdframe')
 small_trucks(5.4,1.9,[-1.55,1.55],.25,frame='hdframe')

def picture(a,b,y,sd,frame,tones,z0=.80,z1=1.34):
 """側板圖框：外框加幾塊素色（原本的照片、彩繪不照抄）。"""
 use('02');w=b-a;box('側板',((a+b)/2,y,(z0+z1)/2),(w,.035,z1-z0),frame,0)
 parts=max(1,round(w/1.35));cell=(w-.10)/parts
 for i in range(parts):
  x=a+.05+cell*(i+.5);tone=tones[i%len(tones)];o=y+sd*.022
  box('側板圖面',(x,o,(z0+z1)/2),(cell-.05,.012,z1-z0-.09),tone[0],0)
  box('側板圖面色塊',(x-cell*.16,o+sd*.007,z0+.16),(cell*.52,.006,.16),tone[1],0);box('側板圖面色塊',(x+cell*.24,o+sd*.007,z1-.20),(cell*.26,.006,.18),tone[2],0)

def tscopen(s):
 """溪湖：米白立柱、湖水綠欄杆、灰白弧頂，長側板掛圖框。"""
 sugar_colours();color('tocream','E6DFC8',.05,.45,.15);color('toteal','2E9AA0',.06,.38,.22);color('togrey','C4C9C8',.10,.45,.14);color('tosill','8E8470',.10,.50,.08)
 color('toa','8C5E5A',.03,.45,.12);color('tob','C9A98A',.03,.45,.12);color('toc','4E6A78',.03,.45,.12);color('tod','6F7F5C',.03,.45,.12);color('toe','D8CDB0',.03,.45,.12)
 open_coach('tocream','toteal','togrey','tosill',lambda a,b,y,sd:picture(a,b,y,sd,'tocream',[('toa','tob','toe'),('tod','toe','toc'),('toc','tob','toe')]),.22)
def tscwhite(s):
 """蒜頭：白立柱與白色直條欄杆、深綠屋簷的淺弧頂。"""
 sugar_colours();color('twwhite','EFEFEA',.05,.42,.18);color('twgreen','1F5A3C',.06,.42,.18);color('twroof','56605C',.15,.50,.10)
 color('twa','9AAE8C',.03,.45,.12);color('twb','E3DCCB',.03,.45,.12);color('twc','7C6A55',.03,.45,.12);color('twd','8FA9B8',.03,.45,.12)
 open_coach('twwhite','twwhite','twroof','hdblack',lambda a,b,y,sd:picture(a+.28,b-.28,y+sd*.03,sd,'twwhite',[('twa','twc','twb'),('twd','twb','twa')],.80,1.40),.14,fascia='twgreen',bars=1)
def tscgreen(s):
 """烏樹林：橘色立柱、深綠直條欄杆、白色圓弧頂、橘色側樑。"""
 sugar_colours();color('tgorg','E08A2A',.06,.40,.22);color('tggreen','1F6B52',.06,.42,.18);color('tgroof','DDE3E4',.08,.42,.16)
 color('tga','EDEBDD',.03,.45,.12);color('tgb','7FA9C4',.03,.45,.12);color('tgc','D98C8C',.03,.45,.12);color('tgd','A9C08A',.03,.45,.12)
 open_coach('tgorg','tggreen','tgroof','tgorg',lambda a,b,y,sd:picture((a+b)/2-.62,(a+b)/2+.62,y+sd*.03,sd,'tga',[('tga','tgb','tgc'),('tga','tgd','tgb')],.82,1.40),.34,bars=1)
def tsccream(s):
 """橋頭：米黃直條木側板與立柱、灰色弧頂。"""
 sugar_colours();color('tscpost','E9DDB4',.05,.45,.15);color('tscpan','DCCB97',.05,.48,.12);color('tscroof','8E9A94',.20,.45,.10)
 def boards(a,b,y,sd):
  use('02');box('側板',((a+b)/2,y,1.06),(b-a,.035,.56),'tscpan',0);n=max(1,int((b-a)/.20))
  for i in range(n+1):box('側板壓條',(a+(b-a)*i/n,y+sd*.024,1.06),(.030,.016,.56),'tscpost',0)
  box('側板上緣',((a+b)/2,y,1.36),(b-a,.07,.05),'tscpost',0)
 open_coach('tscpost','tscpost','tscroof','tosill' if 'tosill' in p.M else 'hdframe',boards,.24)

BUILDERS.update({'tscdiema':tscdiema,'tscdiemaw':tscdiemaw,'tschitachi':tschitachi,'tschitachiq':tschitachiq,'tscvictory':tscvictory,'tscopen':tscopen,'tscwhite':tscwhite,'tscgreen':tscgreen,'tsccream':tsccream})
