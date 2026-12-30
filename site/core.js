// 화면과 수집기가 함께 쓰는 순수 함수 모음

export const SUBJECTS = [
  ['국어', /(?<![중외한])국어|문학/],
  ['영어', /영어/],
  ['수학', /(?<!특)수학(?!여행)/],
  ['사회·도덕', /사회|역사|지리|윤리|도덕|한국사|세계사|경제|정치|법과/],
  ['과학', /과학|물리(?!치료)|화학|생물|생명/],
  ['체육', /체육|축구|배구|농구|야구|수영|태권도|배드민턴|스포츠|무용/],
  ['음악', /음악|국악|합창|피아노|오케스트라|바이올린/],
  ['미술', /미술|디자인|도예/],
  ['기술·가정', /기술|가정(?!통신)/],
  ['정보', /정보|컴퓨터|코딩|프로그래밍|소프트웨어|AI/i],
  ['한문', /한문/],
  ['제2외국어', /일본어|중국어|독일어|프랑스어|스페인어|러시아어|베트남어|아랍어|일어/],
  ['보건', /보건/],
  ['영양', /영양/],
  ['사서', /사서/],
  ['상담', /상담/],
  ['특수', /특수/],
  ['초등', /초등|담임|전담/],
  ['유아', /유아|유치원/],
  ['진로', /진로/],
  ['전문교과', /전기|전자|기계|건축|토목|조리|미용|상업|회계|농업|간호|관광|식품|자동차|화공|통신/],
];
export const LEVELS = ['유치원', '초등학교', '중학교', '고등학교', '특수·기타'];
export const KINDS = ['기간제교사', '시간강사', '방과후강사'];
export const TERMS = ['단기', '한 학기', '1년'];

const match = (text) => SUBJECTS.filter(([, re]) => re.test(text)).map(([name]) => name);

export function subjectsOf(field, title) {
  let found = match(field);
  if (!found.length) {
    // 학교 이름(체육고등학교, 외국어고 등)과 '채용정보' 같은 말은 과목이 아니다
    found = match(title.replace(/\S*(학교|유치원|교육지원청)|\S+[초중고](?=\s|$)|(채용|모집|구인|근무)\s?정보/g, ' '));
  }
  return found.length ? found : ['기타'];
}

export function levelOf(school) {
  if (/유치원/.test(school)) return '유치원';
  if (/초등학교|초$/.test(school)) return '초등학교';
  if (/고등학교|고$/.test(school)) return '고등학교';
  if (/중학교|중$/.test(school)) return '중학교';
  return '특수·기타';
}

const AFTER_SCHOOL = /방과\s?후|특성화\s?프로그램|맞춤형|돌봄|늘봄|위탁|동아리|외부\s?강사|특기적성|스포츠\s?(클럽|강사)|운영\s?인력/;
export const outOfScope = (title, field) => /자원봉사|운동부\s?지도자|교장\s?(공개|공모|채용)/.test(`${title} ${field}`);
// 게시판 분류: A 기간제, B 강사, C 방과후·특기적성
export function kindOf(board, title, field) {
  if (board === 'C' || AFTER_SCHOOL.test(`${title} ${field}`)) return '방과후강사';
  // 기간제교사 게시판에도 시간강사 공고가 섞여 있다. 둘 다 뽑는 공고는 기간제교사로 둔다.
  const hourly = board === 'B' || (/시간\s?강사/.test(title) && !/기간제|계약제/.test(title));
  return hourly ? '시간강사' : '기간제교사';
}

const DAY = 86400000;
const iso = (y, m, d) => {
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : '';
};
// 직접 입력한 마감일("2027. 1. 5.", "12월18일", "20260331")을 날짜로 바꾼다. 알 수 없으면 ''.
export function parseDue(text, posted) {
  const packed = text.match(/(?<!\d)(20\d\d)(\d\d)(\d\d)(?!\d)/);
  if (packed) return iso(+packed[1], +packed[2], +packed[3]);
  const m = text.match(/(?:(?<!\d)(\d{2,5})\s*[-.년/]\s*)?(?<!\d)(\d{1,2})\s*[-.월/]\s*(\d{1,2})(?!\d)/);
  if (!m) return '';
  if (/^20\d\d$/.test(m[1] ?? '')) return iso(+m[1], +m[2], +m[3]);
  // 연도가 없거나 잘못 적혔으면 작성일 이후 가장 가까운 날로 본다
  const year = +posted.slice(0, 4);
  const near = iso(year, +m[2], +m[3]);
  return near && near < posted ? iso(year + 1, +m[2], +m[3]) : near;
}
export const addDays = (date, n) => new Date(Date.parse(date) + n * DAY).toISOString().slice(0, 10);
export const today = (now = new Date()) => new Date(now.getTime() + 9 * 3600000).toISOString().slice(0, 10);
export const dday = (date, base) => Math.round((Date.parse(date) - Date.parse(base)) / DAY);

export function termOf(from, to) {
  const days = from && to ? dday(to, from) : -1;
  if (!(days >= 0)) return '';
  if (days <= 62) return '단기';
  return days <= 200 ? '한 학기' : '1년';
}

// 아직 접수가 시작되지 않은 공고
export const isUpcoming = (j, base) => !j.dueText && !!j.applyFrom && j.applyFrom > base;

const any = (wanted, values) => !wanted?.length || values.some((v) => wanted.includes(v));

export function filterJobs(jobs, f, base) {
  const words = (f.q ?? '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  return jobs.filter((j) => {
    const left = dday(j.applyTo, base);
    if (left < 0 || (f.soon && (left > 3 || j.dueText))) return false;
    if (f.upcoming && !isUpcoming(j, base)) return false;
    if (f.saved && !f.saved.includes(j.id)) return false;
    if (f.region && f.region !== j.sido && f.region !== `${j.sido} ${j.city}`) return false;
    if (!any(f.kinds, [j.kind]) || !any(f.levels, [j.level]) || !any(f.subjects, j.subjects)) return false;
    if (!any(f.terms, [termOf(j.from, j.to)])) return false;
    const text = `${j.sido} ${j.city} ${j.school} ${j.title} ${j.field} ${j.subjects.join(' ')}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });
}

export function groupJobs(jobs, zoom) {
  const groups = new Map();
  for (const j of jobs) {
    if (j.lat == null) continue;
    let key, label, type = 'region';
    if (zoom < 9) key = label = j.sido;
    else if (zoom < 12 && j.city) { key = `${j.sido} ${j.city}`; label = j.city; }
    else {
      type = 'school';
      key = `${j.lat},${j.lng},${j.approx ? '' : j.school}`;
      label = j.approx ? `${j.city || j.sido} 대략 위치` : j.school;
    }
    if (!groups.has(key)) groups.set(key, { key, label, type, approx: !!j.approx, jobs: [] });
    groups.get(key).jobs.push(j);
  }
  return [...groups.values()].map((g) => ({
    ...g,
    lat: g.jobs.reduce((s, j) => s + j.lat, 0) / g.jobs.length,
    lng: g.jobs.reduce((s, j) => s + j.lng, 0) / g.jobs.length,
  }));
}
