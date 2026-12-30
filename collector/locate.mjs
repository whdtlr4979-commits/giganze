// 학교 이름과 지역으로 좌표를 찾는다. 확실하지 않으면 시군구 중심(approx)으로 둔다.
const FULL = { 초: '초등학교', 중: '중학교', 고: '고등학교' };
// 넓지 않은 광역시는 구를 몰라도 시 중심(시청)에 대략 위치로 표시한다
const METRO = {
  서울: [37.5663, 126.9779], 부산: [35.1798, 129.0750], 대구: [35.8714, 128.6014], 인천: [37.4563, 126.7052],
  대전: [36.3504, 127.3845], 울산: [35.5384, 129.3114], 세종: [36.4800, 127.2890],
};
const short = (city) => city.replace(/[시군구]$/, '');

export function makeLocator({ schools, regions }) {
  const byName = new Map();
  for (const [name, lat, lng, sido, city] of schools) {
    // '고명중고등학교'처럼 한곳에 있는 학교는 중학교와 고등학교 이름으로도 찾는다
    const both = name.match(/^(.+)중(?:학교)?[·.]?고등학교$/)?.[1];
    for (const n of both ? [name, `${both}중학교`, `${both}고등학교`] : [name]) {
      const key = `${sido} ${n}`;
      if (!byName.has(key)) byName.set(key, []);
      byName.get(key).push({ name: n, lat, lng, city });
    }
  }

  const find = (name, sido, city) => {
    const cityShort = city && short(city);
    const names = [name];
    if (cityShort) names.push(name.startsWith(cityShort) ? name.slice(cityShort.length) : cityShort + name);
    // 같은 학교를 '인천상정고'와 '상정고'로 섞어 쓴다
    const prefix = sido === '전남광주' ? '광주' : sido;
    names.push(name.startsWith(prefix) ? name.slice(prefix.length) : prefix + name);
    for (const n of names) {
      const hits = (byName.get(`${sido} ${n}`) ?? []).filter((h) => !city || h.city === city);
      if (new Set(hits.map((h) => h.city)).size === 1) return hits[0];
    }
    return null;
  };

  return (org, sido, givenCity, title) => {
    const area = regions.filter((r) => r[0] === sido && r[1]);
    const mentioned = (s) => area.filter((r) => short(r[1]).length > 1 && s.includes(short(r[1])));
    const given = givenCity && area.find((r) => r[1] === givenCity || short(r[1]) === givenCity)?.[1];
    let city = given || '';
    for (const s of [title, org]) {
      const hit = city ? [] : mentioned(s);
      if (hit.length === 1) city = hit[0][1];
    }

    // '철원 묘장초등학교', '해밀학교(홍천군)', '연초고'를 모두 정식 이름으로 맞춘다
    org = org.replace(/\(.*?\)|\[.*?\]|^학력인정 /g, '').trim().replace(/(?<=[가-힣])([초중고])(?=$|\s?병설)/, (k) => FULL[k]);
    org = org.replace(/여(?=(중학교|고등학교)$)/, (m, k, i) => (org[i + 1] === '자' ? m : '여자'));
    const name = org.replace(/\s/g, '');
    if (!/(학교|유치원|분교장?)$/.test(name)) { // 교육지원청이나 부서가 대신 올린 공고
      for (const [, base, kind] of title.matchAll(/([가-힣]{2,}?)(초등학교|중학교|고등학교|초|중|고)(?![가-힣\d])/g)) {
        const hit = find(base + (FULL[kind] ?? kind), sido, city);
        if (hit) return { school: hit.name, city: hit.city, lat: hit.lat, lng: hit.lng, approx: false };
      }
      const self = find(name, sido, city);
      if (self) return { school: org, city: self.city, lat: self.lat, lng: self.lng, approx: false };
    } else {
      const parent = name.replace(/병설유치원$/, '').replace(/중(학교)?[.·ㆍ‧,]?고등학교$/, '고등학교');
      // 본문 제목에서 짐작한 지역이 틀릴 수 있으니, 주어진 지역이 없으면 이름만으로도 찾아본다
      const hit = find(name, sido, city) ?? find(parent, sido, city) ?? (given ? null : find(parent, sido, ''));
      if (hit) return { school: org, city: hit.city, lat: hit.lat, lng: hit.lng, approx: false };
    }
    const center = area.find((r) => r[1] === city);
    return { school: org, city: city || '', lat: center?.[2] ?? METRO[sido]?.[0] ?? null, lng: center?.[3] ?? METRO[sido]?.[1] ?? null, approx: true };
  };
}
