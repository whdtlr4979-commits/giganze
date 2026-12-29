"""Overture Maps 공개 데이터로 data/schools.json 을 만든다. (가끔 직접 실행)

pip install pyarrow shapely && python scripts/build_schools.py 2026-12-16.0
"""
import json
import pathlib
import re
import sys

import pyarrow.compute as pc
import pyarrow.dataset as ds
import pyarrow.fs as fs
import shapely
from shapely.strtree import STRtree

RELEASE = sys.argv[1]
ROOT = f"overturemaps-us-west-2/release/{RELEASE}/"
S3 = fs.S3FileSystem(anonymous=True, region="us-west-2")
SHORT = {
    "서울특별시": "서울", "부산광역시": "부산", "대구광역시": "대구", "인천광역시": "인천",
    "대전광역시": "대전", "울산광역시": "울산", "세종특별자치시": "세종", "경기도": "경기",
    "강원특별자치도": "강원", "충청북도": "충북", "충청남도": "충남", "전북특별자치도": "전북",
    "전남광주통합특별시": "전남광주", "경상북도": "경북", "경상남도": "경남", "제주특별자치도": "제주",
}
SCHOOL = re.compile(r"^[가-힣0-9A-Za-z·.\- ]+(초등학교|중학교|고등학교|학교|유치원)( ?[가-힣]+분교장?)?$")
NOT_SCHOOL = re.compile(r"대학교|운전|학원|동문|정문|후문|운동장|체육관|주차|급식|정류|총동창|병원")


def load(path, columns, extra=None):
    f = lambda k: pc.field("bbox", k)
    where = (f("xmin") > 124.5) & (f("xmax") < 132) & (f("ymin") > 33) & (f("ymax") < 38.7)
    if extra is not None:
        where = where & extra
    return ds.dataset(ROOT + path, filesystem=S3, format="parquet").to_table(columns=columns, filter=where)


areas = load("theme=divisions/type=division_area/", ["names", "subtype", "geometry"],
             (pc.field("country") == "KR") & (pc.field("class") == "land")).to_pylist()
sidos = [(SHORT[a["names"]["primary"]], shapely.from_wkb(a["geometry"])) for a in areas if a["subtype"] == "region"]
cities = [(a["names"]["primary"], shapely.from_wkb(a["geometry"])) for a in areas if a["subtype"] == "county"]


def finder(items):
    tree = STRtree([g for _, g in items])

    def find(point):
        hit = tree.query(point, predicate="within")
        if not len(hit):  # 해안선 단순화로 살짝 벗어난 지점 (약 2km 이내)
            hit = tree.query_nearest(point, max_distance=0.02)
        return items[hit[0]][0] if len(hit) else ""
    return find


sido_of, city_of = finder(sidos), finder(cities)
regions = []
for name, geom in cities:
    p = geom.representative_point()
    regions.append([sido_of(p), name, round(p.y, 5), round(p.x, 5)])
if not any(r[0] == "세종" for r in regions):
    p = next(g for n, g in sidos if n == "세종").representative_point()
    regions.append(["세종", "", round(p.y, 5), round(p.x, 5)])

seen, schools = {}, []
# OSM 부지 중심이 상호 위치보다 정확하므로 먼저 넣는다.
for path in ("theme=base/type=land_use/", "theme=places/type=place/"):
    table = load(path, ["names", "bbox"])
    names = pc.struct_field(table["names"], "primary")
    table = table.filter(pc.fill_null(pc.match_substring_regex(names, "학교|유치원"), False))
    for row in table.to_pylist():
        name = re.sub(r"\s+", " ", row["names"]["primary"]).strip()
        if not SCHOOL.match(name) or NOT_SCHOOL.search(name):
            continue
        b = row["bbox"]
        lat, lng = (b["ymin"] + b["ymax"]) / 2, (b["xmin"] + b["xmax"]) / 2
        point = shapely.Point(lng, lat)
        sido = sido_of(point)
        if not sido:
            continue
        key = (name.replace(" ", ""), sido, city_of(point))
        if key not in seen:
            seen[key] = True
            schools.append([key[0], round(lat, 5), round(lng, 5), key[1], key[2]])

schools.sort()
regions.sort()
out = pathlib.Path(__file__).parent.parent / "data" / "schools.json"
rows = lambda items: "[\n" + ",\n".join(json.dumps(i, ensure_ascii=False, separators=(",", ":")) for i in items) + "\n]"
out.write_text(f'{{"release":"{RELEASE}","regions":{rows(regions)},"schools":{rows(schools)}}}\n')
print(len(regions), "regions", len(schools), "schools")
