# python3 osm_roads.py <普查資料夾>：從本機整份開放街圖抽出隧道／涵洞／橋的道路，轉 TWD97，寫 osm_tb.json
import sys,json,math,time
P=sys.argv[1].rstrip('/')+'/';sys.path.insert(0,P+'lib')
import osmium as o,numpy as np
t=time.time();src=P+'sources/taiwan-latest.osm.pbf';W=[];ids=set()
for w in o.FileProcessor(src,o.osm.WAY).with_filter(o.filter.KeyFilter('highway')):
    g=w.tags;tu=g.get('tunnel');co=g.get('covered');br=g.get('bridge')
    if g['highway'] in('proposed','construction'):k='P'
    elif tu and tu!='no':k='T'
    elif co and co!='no':k='C'
    elif br and br!='no':k='B'
    else:continue
    n=[x.ref for x in w.nodes];ids.update(n);W.append([k,g['highway'],g.get('name',g.get('ref','')),g.get('layer',''),n])
print(len(W),len(ids),round(time.time()-t));A=np.fromiter(ids,dtype=np.int64);A.sort();LO=np.zeros(len(A));LA=np.zeros(len(A))
for n in o.FileProcessor(src,o.osm.NODE).with_filter(o.filter.IdFilter(ids)):
    i=np.searchsorted(A,n.id);LO[i]=n.location.lon;LA[i]=n.location.lat
a=6378137.0;f=1/298.257222101;e2=f*(2-f);ep=e2/(1-e2);k0=.9999;p=np.radians(LA);l=np.radians(LO-121)
N=a/np.sqrt(1-e2*np.sin(p)**2);T=np.tan(p)**2;C=ep*np.cos(p)**2;X=l*np.cos(p)
M=a*((1-e2/4-3*e2**2/64-5*e2**3/256)*p-(3*e2/8+3*e2**2/32+45*e2**3/1024)*np.sin(2*p)+(15*e2**2/256+45*e2**3/1024)*np.sin(4*p)-35*e2**3/3072*np.sin(6*p))
E=250000+k0*N*(X+(1-T+C)*X**3/6+(5-18*T+T*T+72*C-58*ep)*X**5/120);Y=k0*(M+N*np.tan(p)*(X*X/2+(5-T+9*C+4*C*C)*X**4/24+(61-58*T+T*T+600*C-330*ep)*X**6/720))
out=[]
for k,h,nm,ly,n in W:
    i=np.searchsorted(A,n);out.append([k,h,nm,ly,[round(float(v),1) for q in i for v in(E[q],Y[q])]])
json.dump(out,open('osm_tb.json','w'),ensure_ascii=False,separators=(',',':'));print(len(out),round(time.time()-t),'秒')
