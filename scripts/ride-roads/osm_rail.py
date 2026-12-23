# 軌道的上下層：從既有的 OSM.json 抽出 橋／隧道／layer，轉 TWD97 → osm_rail.json
import json,math,sys
P=sys.argv[1].rstrip('/')+'/';sys.path.insert(0,P+'lib');import numpy as np
W=json.load(open(P+'sources/OSM.json'))['ways'];out=[]
def tm(lo,la):
    a=6378137.0;f=1/298.257222101;e2=f*(2-f);ep=e2/(1-e2);k0=.9999;p=np.radians(la);l=np.radians(lo-121);N=a/np.sqrt(1-e2*np.sin(p)**2);T=np.tan(p)**2;C=ep*np.cos(p)**2;X=l*np.cos(p)
    M=a*((1-e2/4-3*e2**2/64-5*e2**3/256)*p-(3*e2/8+3*e2**2/32+45*e2**3/1024)*np.sin(2*p)+(15*e2**2/256+45*e2**3/1024)*np.sin(4*p)-35*e2**3/3072*np.sin(6*p))
    return 250000+k0*N*(X+(1-T+C)*X**3/6+(5-18*T+T*T+72*C-58*ep)*X**5/120),k0*(M+N*np.tan(p)*(X*X/2+(5-T+9*C+4*C*C)*X**4/24+(61-58*T+T*T+600*C-330*ep)*X**6/720))
for w in W:
    g=w['tags']
    if g.get('railway') not in('rail','narrow_gauge','light_rail','subway','tram','monorail','construction'):continue
    c=np.array(w['coordinates']);E,N=tm(c[:,0],c[:,1]);br=g.get('bridge','no')!='no';tu=g.get('tunnel','no')!='no' or g.get('covered','no')!='no'
    try:ly=int(g['layer'])
    except Exception:ly=1 if br else -1 if tu else 0
    out.append(['B' if br else 'T' if tu else 'G',ly,[round(float(v),1) for q in zip(E,N) for v in q]])
json.dump(out,open('osm_rail.json','w'),separators=(',',':'));print(len(out))
