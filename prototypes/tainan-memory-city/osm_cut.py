# 從全台 OSM 檔切出台南沿線的 way：python3 osm_cut.py <taiwan-latest.osm.pbf> <ways.json>（需要 pyosmium）
import sys,json,time
import osmium as o
src=sys.argv[1]
B=(120.190,22.925,120.258,23.042);t0=time.time();out=[]
KEEP=('building','building:part','building:levels','height','min_height','roof:shape','name','highway','lanes','width','oneway','bridge','tunnel','layer','surface','landuse','natural','leisure','amenity','water','waterway','barrier','man_made','railway','construction','shop','place','covered','footway','service','parking')
f=o.FileProcessor(src,o.osm.NODE|o.osm.WAY).with_locations('flex_mem').with_filter(o.filter.EntityFilter(o.osm.WAY)).with_filter(o.filter.KeyFilter('building','building:part','highway','landuse','natural','leisure','waterway','amenity','railway','barrier','man_made'))
n=0
for w in f:
    n+=1
    try:
        c=[(round(p.lon,7),round(p.lat,7)) for p in w.nodes if p.location.valid()]
    except Exception: continue
    if not c or not any(B[0]<=x<=B[2] and B[1]<=y<=B[3] for x,y in c): continue
    out.append(dict(id=w.id,t={k:v for k,v in dict(w.tags).items() if k in KEEP},c=c))
json.dump(out,open(sys.argv[2],'w'),ensure_ascii=False,separators=(',',':'))
import collections
print(n,len(out),round(time.time()-t0,1),'s')
print(collections.Counter(next((k+('='+w['t'][k] if k in('landuse','natural','leisure','railway','highway') else '') for k in('building','highway','railway','landuse','natural','leisure','waterway','amenity','barrier','man_made') if k in w['t']),'?') for w in out).most_common(45))
