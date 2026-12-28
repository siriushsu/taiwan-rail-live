// 由 scripts/build_ride_parked_models.mjs 從列車的車殼材質（ride/tra/runtime/modules/outside/form.mjs）產生，請勿手改。
export const vertexShader = `
uniform float step29;uniform vec4 self29;attribute vec4 spot,face,tint;
#ifdef MAP29
attribute vec2 uv28;varying vec2 uv29;
#endif
varying vec3 face136,where136,at136,pigment136,flag136,look90;varying float shade9;
void main(){
 vec3 at=spot.xyz*step29;float m=mod(spot.w,128.);where136=(modelMatrix*vec4(at,1.)).xyz;face136=normalize(mat3(modelMatrix)*face.xyz);at136=at;look90=transpose(mat3(modelMatrix))*(cameraPosition-where136);
#ifdef MAP29
 uv29=uv28;
#endif
 flag136=vec3(self29.y,mod(m,64.),step(63.5,m));pigment136=tint.rgb;shade9=tint.a;gl_Position=projectionMatrix*modelViewMatrix*vec4(at,1.);
}`;
export const fragmentShader = `
uniform mat4 modelMatrix;uniform vec4 weather,self29,dust29; // self29：舊的程度、這一節的編號、車窗中心高、窗高的一半。dust29：流下來的水泥灰、煤灰的顏色與濃度
#ifdef MAP29
uniform sampler2D map29;varying vec2 uv29;
#endif
#ifdef SIGN29
uniform sampler2D sign29;uniform vec4 board29[2]; // 車號另外畫一張：上半蓋掉貼圖上的號碼燈箱，下半蓋掉車側的號碼
#endif
varying vec3 face136,where136,at136,pigment136,flag136;varying float shade9;

uniform vec3 sunDir90,sunCol90,hemiSky90,hemiLand90,haze90;uniform float mist90,wet90,rain90,clock90,run90;
varying vec3 look90;
float h90(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float n90(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h90(i),h90(i+vec2(1,0)),f.x),mix(h90(i+vec2(0,1)),h90(i+vec2(1,1)),f.x),f.y);}
// 反射看到的沿線：天空、遠處的樹與房子、地面。固定在地上，車子走過去映像就跟著滑動。
vec3 around90(vec3 r,vec3 at){
 vec2 g=at.xz+r.xz*24.;
 float top=.03+.17*n90(g*.055)+.05*n90(g*.31);
 vec3 sky=mix(haze90,mix(hemiSky90*vec3(.42,.58,.82),haze90*.85,rain90),smoothstep(.02,.75,r.y));
 sky+=sunCol90*(pow(max(0.,dot(r,sunDir90)),260.)*2.6+pow(max(0.,dot(r,sunDir90)),18.)*.12)*(1.-rain90);
 vec3 tree=(hemiSky90*.13+sunCol90*.09)*mix(vec3(.55,.72,.42),vec3(.95,.93,.9),smoothstep(.45,.6,n90(g*.09+7.)))*(.55+.6*n90(g*.9));
 vec3 land=(hemiLand90*.2+sunCol90*.11)*vec3(.72,.7,.62);
 vec3 low=mix(land,tree,smoothstep(-.09,-.01,r.y));
 return mix(low,sky,smoothstep(top-.025,top+.025,r.y));
}
// 雨水：靜止的水珠、往下又往後拖的水痕。xy 為法線偏移，z 為水量
vec3 beads90(vec2 p,float size,float keep){
 vec2 c=floor(p/size),f=fract(p/size)-.5;float r=h90(c);
 vec2 o=vec2(h90(c+3.1),h90(c+7.7))*.5-.25;f-=o;f.y*=.82;
 float R=(.13+.2*r*r)*step(keep,r),d=length(f);
 return vec3(f/max(R,.001),1.)*(1.-smoothstep(R*.72,R,d));
}
vec3 water90(vec2 p){
 float px=max(fwidth(p.x),fwidth(p.y)),near=1.-smoothstep(.007,.024,px);if(near<=0.)return vec3(0.);
 float lean=min(1.9,run90*.07);
 vec3 w=beads90(p,.041,.66)*.75;w+=beads90(p+5.3,.019,.6)*.45*(1.-smoothstep(.002,.006,px));p.x+=p.y*lean;
 for(int i=0;i<2;i++){
  float cell=i==0?.083:.137,c=floor(p.x/cell),r=h90(vec2(c,4.+float(i)*9.)),x=(fract(p.x/cell)-.5)*cell;
  x-=cell*(.32*(r-.5)+.09*sin(p.y*(9.+7.*r)+r*40.));
  float H=1.7+1.1*r,y=fract(p.y/H+clock90*(.13+.34*r*r)+r*7.)*H,tail=exp(-y*3.2)*step(.03,y),head=1.-smoothstep(.006,.012,length(vec2(x,(y-.02)*.6)));
  float q=max(head,(1.-smoothstep(.0025,.0058,abs(x)))*tail*.85);
  w+=vec3(x*150.,-.35*head,1.)*q*step(.42,r);
 }
 return w*near*min(1.,wet90*1.3);
}
// 水平面：雨點打出一圈圈漣漪
vec3 rings90(vec2 p){
 float px=max(fwidth(p.x),fwidth(p.y)),near=1.-smoothstep(.012,.035,px);if(near<=0.)return vec3(0.);
 vec3 w=vec3(0.);
 for(int i=0;i<2;i++){
  vec2 q=p*(i==0?7.:11.)+float(i)*3.7,c=floor(q);float r=h90(c),t=clock90*(2.1+1.5*r)+r*19.,k=fract(t);
  vec2 f=fract(q)-.5-(vec2(h90(c+floor(t)),h90(c-floor(t)))-.5)*.55;float d=length(f),R=.06+.38*k;
  float a=(1.-smoothstep(.0,.07,abs(d-R)))*(1.-k)*(1.-k);
  w+=vec3(f/max(d,.01)*sign(d-R),1.)*a;
 }
 return w*near*rain90;
}
float box90(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
// 停著的車裡面沒有人、沒開燈：照視線算碰到的對側車窗、長椅、天花板與地板
vec3 cabin90(vec3 at,vec3 d,float dark){
 vec3 p=vec3(1.36*sign(at.x),at.y,at.z),day=hemiSky90*.13+sunCol90*.03,view=mix(haze90*.72,vec3(.02,.025,.035),dark);
 float best=2.72/max(1e-4,abs(d.x));vec3 q=p+d*best;
 vec3 col=mix(vec3(.62,.61,.58),vec3(.16,.2,.3),step(1.55,q.y)*step(q.y,2.02))*day;
 col=mix(view*(.75+.5*n90(vec2(q.z*.6,q.y*1.3))),col,smoothstep(-.01,.01,box90(vec2(abs(fract(q.z/1.42)-.5)*1.42-.36,q.y-self29.z),vec2(.52,self29.w),.1)));
 if(d.y>0.){float t=(3.15-p.y)/d.y;if(t<best){best=t;col=vec3(.6)*day;}}
 if(d.y<0.){float t=(1.15-p.y)/d.y;if(t<best){best=t;col=vec3(.06)*day;}}
 return col*(1.-.3*smoothstep(0.,6.,best));
}
// 舊：褪色、煤灰、從接縫往下流的鏽。self29.x 是 0 到 1，剛洗過的車接近 0。鏽與灰的地方不反光
float matte29=0.;
vec3 coat29(vec3 hue,vec3 at,vec3 n,int mode){
 float a=self29.x,y=at.y,u=at.z+at.x*.6+self29.y*17.;
 if(dust29.w>0.){float s=n90(vec2(u*5.3,y*.32+3.))*.6+n90(vec2(u*21.,y*.7))*.4,k=dust29.w*(smoothstep(.36,.72,s)*(.35+.65*smoothstep(1.,3.1,y))+.55*smoothstep(.55,.95,n.y));hue=mix(hue,dust29.rgb,clamp(k,0.,.9));matte29=max(matte29,k);}
 if(a<.02)return hue;
 float iron=mode==2||mode==3||mode==15?1.:0.,gray=dot(hue,vec3(.3,.59,.11)),sun=smoothstep(1.2,3.4,y);
 hue=mix(hue,vec3(gray)*vec3(1.1,1.,.9)+.03*a,(.32+.18*sun)*a);
 float soot=n90(vec2(u*.55,y*.8+4.))*.6+n90(vec2(u*2.3,y*.6))*.4;hue*=mix(1.,.62,smoothstep(.42,.85,soot)*(.55+.45*sun)*min(1.,a*1.4));
 float fine=n90(vec2(u*13.,y*12.)),mid=n90(vec2(u*4.1+9.,y*3.6)),grit=n90(vec2(u*47.,y*43.)),sill=1.-smoothstep(1.25,2.,y+mid*.5),lid=smoothstep(3.,3.5,y),lo=.8-.3*sill-.16*lid+.2*(1.-a);
 float chip=smoothstep(lo,lo+.1,fine*.5+mid*.36+grit*.14),edge=smoothstep(lo-.07,lo,fine*.5+mid*.36+grit*.14)-chip;
 float col=n90(vec2(u*15.,floor(u*2.)*3.1)),from=1.7+1.9*n90(vec2(floor(u*15.)*.37,2.)),drip=smoothstep(.66+.16*(1.-a),.92,col)*smoothstep(from,from-.12,y)*smoothstep(from-1.5,from-.15,y);
 float rust=clamp(chip*.95+drip*.6*a,0.,1.)*mix(1.,.55,iron);
 hue=mix(hue,hue*vec3(.72,.62,.5)+vec3(.02,.01,.004),edge*.6); // 鏽斑外圈的水漬
 hue=mix(hue,mix(vec3(.2,.074,.027),vec3(.07,.03,.018),n90(vec2(u*21.,y*17.))),rust*.88);
 hue=mix(hue,vec3(.2,.17,.135),(.08+.2*(1.-smoothstep(.5,1.7,y)))*a);
 matte29=clamp(max(matte29,rust)+a*.72+soot*.2*a,0.,1.);return hue;
}
// 車身看到的四周。k 是表面多糊：0 是烤漆與玻璃，1 是拉絲不鏽鋼（上下糊開、左右留得住）
vec3 env9(vec3 r,vec3 at,float k){
 vec2 g=at.xz+r.xz*24.;float top=.03+.17*n90(g*.055),w=mix(.022,.36,k);
#ifndef SPARE9
 top+=.05*n90(g*.31)*(1.-k);
#endif
 vec3 sky=mix(haze90,mix(hemiSky90*vec3(.42,.58,.82),haze90*.85,rain90),smoothstep(.02,.75,r.y));
#ifndef PLAIN9
 sky=mix(sky,hemiSky90*.5+sunCol90*.09,smoothstep(.48,.8,n90(r.xz/(abs(r.y)+.3)*1.9))*smoothstep(.04,.34,r.y)*(1.-rain90)*(.5-.3*k));
#endif
 vec3 tree=(hemiSky90*.13+sunCol90*.09)*mix(vec3(.55,.72,.42),vec3(.95,.93,.9),smoothstep(.45,.6,n90(g*.09+7.)))*TREE9,land=(hemiLand90*.2+sunCol90*.11)*vec3(.72,.7,.62);
 return mix(mix(land,tree,smoothstep(-.09-w*.5,-.01+w*.3,r.y)),sky,smoothstep(top-w,top+w,r.y));
}
void main(){
 int mode=int(flag136.y+.5);
#ifdef MAP29
 vec4 ink29=texture2D(map29,uv29);
#ifdef SIGN29
 for(int i=0;i<2;i++){vec2 q=(uv29-board29[i].xy)/board29[i].zw;if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.)ink29=vec4(texture2D(sign29,vec2(q.x,q.y*.5+.5*float(i))).rgb,1.);}
#endif
 if(mode==17&&ink29.a<.5)mode=6;
#endif
bool pane=mode==4||mode==5||mode==6;
 float dark=max(weather.z,weather.x),y=at136.y,px=max(fwidth(at136.y),fwidth(at136.z)*.7);
 vec3 eye=normalize(cameraPosition-where136),n=normalize(face136),lat=normalize(vec3(face136.x,1e-5,face136.z));
 bool hull=mode==17||mode==18||mode==0||mode==1||mode==10||mode==11||mode==12||mode==13;
 // 壓出來的直肋與橫肋：近看有凹凸，遠了只剩平均的明暗
 float rib=0.;
 if(mode==12){float k=1.-smoothstep(.006,.022,px);rib=k;n=normalize(n+vec3(0.,1.,0.)*sin(y*157.)*.34*k);}
 if(mode==13){float w=max(fwidth(at136.x),1e-4),k=1.-smoothstep(.006,.024,w);rib=k;vec3 s=normalize(cross(vec3(0.,0.,1.),vec3(0.,1.,0.)));s=(modelMatrix*vec4(1.,0.,0.,0.)).xyz;n=normalize(n+s*sin(at136.x*126.)*.42*k);}
#ifndef SPARE9
 if(hull&&abs(face136.y)<.7){float a=(mode==0||mode==10)?.012:.03;vec2 q=vec2(at136.z*.9+flag136.x*7.3,y*1.7);n=normalize(n+((n90(q)-.5)*normalize(vec3(lat.z,0.,-lat.x))+(n90(q*1.3+31.)-.5)*vec3(0.,1.4,0.))*a);}
#endif
 if(pane)n=normalize(n+((pigment136.r-.5)*normalize(vec3(lat.z,0.,-lat.x))+(pigment136.g-.5)*vec3(0.,1.,0.))*.03);
 vec3 drop90=vec3(0.);
 if(wet90>.01){
  bool lid=n.y>.8;drop90=lid?rings90(at136.xz):n.y>-.3?water90(vec2(abs(face136.y)>.9?at136.x:abs(at136.x)>1.1?at136.z:at136.x+at136.z,y)):vec3(0.);
  vec3 along=normalize(cross(vec3(0.,1.,0.),lat));n=normalize(n+(lid?vec3(drop90.x,0.,drop90.y)*.34:along*drop90.x*.42+vec3(0.,1.,0.)*drop90.y*.42)*min(1.,drop90.z));
 }
 vec3 ref=reflect(-eye,n);float rim=pow(1.-clamp(abs(dot(eye,n)),0.,1.),5.),range=length(where136-cameraPosition);
 float down=1.-smoothstep(.12,1.25,y),ao=smoothstep(.03,1.2,y),k9=mix(shade9,1.,flag136.z*smoothstep(.002,.009,px)*.85);
 vec3 light=(mix(hemiLand90,hemiSky90,mix(n.y*.5+.5,min(n.y*.5+.5,.4),down))*.318+sunCol90*.318*max(0.,dot(n,sunDir90))*(1.-down*step(.5,n.y)))*mix(.36,1.,ao)*weather.w*mix(.35,1.,k9);
 bool steel=mode==1||mode==12||mode==13;vec3 hue9=pow(pigment136,vec3(2.2));
#ifdef MAP29
 if(mode==17)hue9=pow(ink29.rgb,vec3(2.2));else if(mode==18)hue9=mix(hue9,pow(ink29.rgb,vec3(2.2)),ink29.a);
#endif
 if(!pane&&mode!=7&&mode!=8)hue9=coat29(hue9,at136,n,mode);
float mask=(1.-.72*down)*mix(.4,1.,k9),facing=smoothstep(-.02,.12,dot(n,sunDir90))*(1.-rain90)*mask,lobe=max(0.,dot(ref,sunDir90));
 vec3 incident=env9(ref,where136,steel?1.:0.);
 incident*=mask;
 vec3 pigment=hue9*mix(.6,1.,k9),result;
 // 車側下緣的塵土、雨水乾掉的直痕
 if(hull){float dust=(1.-smoothstep(.95,1.75,y))*(.45+.55*n90(vec2(at136.z*1.7+flag136.x*9.,y*2.6)))*.2+.05*smoothstep(.55,.9,n90(vec2(at136.z*13.+flag136.x*31.,y*.7)))*step(.8,y);pigment=mix(pigment,vec3(.3,.265,.21),dust*(1.-.5*wet90));
#ifndef PLAIN9
  if(face136.y>.55)pigment=mix(pigment,vec3(.17,.155,.135),(.1+.34*smoothstep(.3,.8,n90(at136.xz*vec2(5.,.8)+flag136.x*5.)))*smoothstep(.55,.95,face136.y)*(1.-.4*wet90)); // 車頂的煤灰
#endif
 }else if(!pane&&mode<6&&down>0.){float g=.5;
#ifndef PLAIN9
  g=n90(at136.zy*vec2(3.1,4.7)+at136.x*3.);
#endif
  pigment=mix(pigment,vec3(.105,.078,.056),down*(.2+.45*g)*(1.-.35*wet90)); // 車底的煞車粉與塵土
 }
 pigment*=1.-wet90*(hull?.17:.34);
 if(mode==4||mode==5){
  vec3 g=cabin90(at136,-normalize(look90),dark)*vec3(.46,.53,.52)+incident*(.055+.85*rim);g+=sunCol90*.7*pow(lobe,900.)*facing;if(wet90>0.)g=mix(g,g*.86+incident*.2,min(1.,drop90.z));result=g;
 }else if(mode==6)result=vec3(.006,.012,.016)+incident*(.07+.8*rim);
 else if(steel){
  // 不鏽鋼：順著車長拉絲，陽光拉成一道直立的亮帶；一片一片鋼板明暗差一點點
  float brush=sin(y*348.)*.03*(1.-smoothstep(.001,.011,fwidth(y))),sheet=h90(vec2(floor(at136.z/1.32+.37),flag136.x+3.*step(0.,at136.x)))-.5,grain=dot(normalize((modelMatrix*vec4(0.,0.,1.,0.)).xyz),normalize(eye+sunDir90)),band=pow(max(0.,1.-grain*grain),90.);
  result=pigment*light*(.5+brush+.035*sheet)+incident*pigment*(.78+.07*sheet)+incident*.3*rim+sunCol90*pigment*(.11*band+.1*pow(lobe,24.))*facing;
 }else if(mode==3)result=pigment*light*.6+incident*pigment*(.62+.3*rim)+sunCol90*(.35*pow(lobe,60.)+.05*pow(lobe,9.))*pigment*facing;
 else if(mode==2||mode==15||mode==11||mode==18){result=pigment*light+incident*(.008+.05*rim);if(wet90>0.)result+=incident*wet90*(.05+.4*rim);}
 else if(mode==14)result=pigment*(.55+.9*dark)+pigment*light*.4;
 else if(mode==16)result=pigment*light*.5+incident*.08;
 else if(mode==9)result=vec3(.006)+incident*(.03+.6*rim);
 else if(mode==7||mode==8){
  float r=length(pigment136.rg-.5)*2.;vec3 lens=mode==7?vec3(1.,.952,.8):vec3(1.,.02,.012);if(r>1.)discard;bool lit=false;
  vec3 bowl=mix(vec3(.32,.33,.34),vec3(.8),.5+.5*sin(atan(pigment136.g-.5,pigment136.r-.5)*24.)*smoothstep(.1,.5,r))*light*(mode==7?1.:.0)+(mode==8?vec3(.22,.012,.012)*light*2.:vec3(0.))+incident*(.12+.5*rim);
  result=lit?lens*(.35+1.35*(1.-r*r)+.05*cos(r*32.)*(1.-smoothstep(9.,21.,range)))+incident*.08:bowl;result*=1.-.5*smoothstep(.86,1.,r);
 }else{float f=mode==10?.055+.8*rim:.042+.62*rim;result=mix(pigment*light,incident,clamp(f*(1.-matte29)*(1.+.9*wet90),0.,.85))+sunCol90*(.55*pow(lobe,700.)+.075*pow(lobe,42.))*facing*(1.-matte29);} // 烤漆：外層透明漆的倒影與太陽亮點
 if(pane&&self29.x>.05)result=mix(result,vec3(.21,.185,.145)*light,self29.x*(.3+.45*n90(at136.zy*vec2(2.3,3.1)+self29.y*5.)));
 if(pane)result*=1.-.6*dark;
 if(wet90>0.){float k=min(1.,drop90.z)*(hull||pane?1.:.4);result=mix(result,result*.84+incident*(hull?.17:.24),k);}
 float fog=1.-exp(-mist90*mist90*range*range);result=mix(result,haze90,fog);
 gl_FragColor=vec4(result,1.);
 #include <colorspace_fragment>
}`;
