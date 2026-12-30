// 여러 교육청이 함께 쓰는 게시판 프로그램(selectNttList.do) 수집기: 부산, 인천, 경북, 세종, 충북
import { text, noContact, dates, number, getHtml, wait } from './html.mjs';
import { addDays, today } from '../site/core.js';

const PAGE_SIZE = 50;
const RECENT_DAYS = 30; // 등록한 지 이보다 오래된 글은 읽지 않는다

const cells = (row) => [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)]
  .map((m) => text(m[1].replace(/<em class="(mTit|hid)">[\s\S]*?<\/em>|<span class="hid">[\s\S]*?<\/span>/g, '').replace(/<span class="new"[\s\S]*?<\/span>/g, '')));

// 직종 칸이 없는 게시판은 제목으로 가른다. 정규 채용이나 공무직은 undefined 가 되어 빠진다.
export function boardOf(title) {
  if (/합격자/.test(title)) return undefined;
  if (/기간제\s?\(?(교사|교원)|계약제\s?교(원|사)|기간제.{0,20}교(사|원)|교(사|원)\s?기간제/.test(title)) return 'A';
  if (/공무직|실무사|실무원|지킴이|안전요원|정규|임용후보자/.test(title)) return undefined;
  return /강사/.test(title) ? 'B' : undefined;
}
// 부산은 작성자가 가려져 있어 제목에서 학교를 찾는다.
const SCHOOL = /[가-힣A-Za-z0-9]+중(?:학교)?\s?[.·ㆍ‧,]\s?고등학교|[가-힣A-Za-z0-9]*[가-힣](?:초등학교|중학교|(?<!^|[^가-힣A-Za-z0-9])고등학교|(?<!고등|초등)학교|유치원)(?:\s?병설유치원)?|[가-힣]{2,}(?:초|중|여고|고)(?=[\s,)\]]|$)/;
export const schoolIn = (title) => title.replace(/\d{4}\s?학년도/g, ' ').replace(/학교법인\s*\S+/g, ' ').replace(/방과후\s?학교|늘봄\s?학교/g, ' ').match(SCHOOL)?.[0] ?? '';

// 작성자 칸에 담당자 이름이 들어온 글이 있다. 기관 이름이 아니면 저장하지 않고 제목에서 학교를 찾는다.
const orgIn = (writer, title) => (/(학교|유치원|교육(지원)?청|교육원|분교장?)$/.test(writer) ? writer : schoolIn(title));

const JOBS = [[/기간제교사/, 'A'], [/시간강사|외국어전문강사|보결강사|교과보충/, 'B'], [/방과후강사|예체능강사/, 'C']];

export const SITES = {
  pen: {
    base: 'https://www.pen.go.kr/main/na/ntt/', query: 'mi=30367&bbsId=2364',
    read: ([, title, apply, , posted]) => ({ title, posted, apply: dates(apply), org: schoolIn(title), board: boardOf(title) }),
  },
  ice: {
    base: 'https://www.ice.go.kr/ice/na/ntt/', query: 'mi=10997&bbsId=1981',
    read: ([posted, status, writer, job, title, due, from, to]) => ({
      title, posted, apply: [dates(posted)[0], dates(due)[0]], org: orgIn(writer.replace(/\s*\((공립|사립|국립)\)$/, ''), title), from: dates(from)[0], to: dates(to)[0],
      board: status === '모집종료' ? undefined : JOBS.find(([re]) => re.test(job))?.[1],
    }),
  },
  gbe: {
    base: 'https://www.gbe.kr/main/na/ntt/', query: 'mi=3626&bbsId=1887',
    read: ([, title, city, , writer, posted, due]) => ({ title, posted, city, org: orgIn(writer, title), apply: [dates(posted)[0], dates(due)[0]], board: boardOf(title) }),
  },
  // 세종과 충북은 해외 서버의 접속을 받지 않아 국내 PC에서만 읽는다. 세종의 작성자 칸(담당자 이름)은 읽지 않는다.
  sje: {
    base: 'https://www.sje.go.kr/sje/na/ntt/', query: 'mi=52132&bbsId=108',
    read: ([, school, field, title, status, due, , posted]) => ({
      title, posted, field: field === '기타' ? '' : field, org: school.replace(/병설유$/, '병설유치원'), apply: [dates(posted)[0], dates(due)[0]],
      board: status === '모집종료' ? undefined : boardOf(title) ?? (/(담임|대체)\s?교사/.test(title) ? 'A' : undefined),
    }),
  },
  cbe: { // 접수 마감일 칸이 없다
    base: 'https://www.cbe.go.kr/mpool/na/ntt/', query: 'mi=12127&bbsId=1091',
    read: ([, city, field, title, writer, posted]) => ({ title, posted, city, field: field === '중등' ? '' : field, org: orgIn(writer, title), apply: [], board: boardOf(title) }),
  },
};

export function parseList(html, site) {
  // 화면 다른 곳에도 '전체 n건'이 있어 가장 큰 수를 쓴다
  const total = Math.max(0, ...[...html.matchAll(/전체\s*(?:<[^>]+>\s*)*([\d,]+)\s*(?:<[^>]+>\s*)*건/g)].map((m) => number(m[1])));
  const items = [];
  for (const row of html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)) {
    const id = row[1].match(/data-id="(\d+)"[^>]*class="nttInfoBtn"/)?.[1];
    if (!id) continue;
    const r = site.read(cells(row[1]));
    const posted = dates(r.posted)[0];
    let [applyFrom = posted, applyTo] = r.apply;
    // 해가 바뀔 때 마감 연도를 작년으로 잘못 적는 일이 잦다: 등록일보다 여섯 달 넘게 앞서면 1년을 더한다
    if (applyTo && posted && applyTo < addDays(posted, -180)) applyTo = `${+applyTo.slice(0, 4) + 1}${applyTo.slice(4)}`;
    items.push({
      id, org: r.org, city: r.city ?? '', board: r.board, title: noContact(r.title), field: r.field ?? '', count: 0, posted, applyFrom,
      applyTo: applyTo ?? (posted && addDays(posted, 14)), ...(applyTo ? {} : { dueText: '마감일 원문 확인' }),
      from: r.from ?? '', to: r.to ?? '', url: `${site.base}selectNttInfo.do?${site.query}&nttSn=${id}`,
    });
  }
  return { total, items };
}

export const collector = (id) => async (getPage, pause = 1000, now = today()) => {
  const site = SITES[id];
  const fetchPage = getPage ?? ((page) => getHtml(`${site.base}selectNttList.do?${site.query}&listCo=${PAGE_SIZE}&currPage=${page}`));
  const oldest = addDays(now, -RECENT_DAYS);
  const all = new Map();
  const seen = new Set();
  let read = 0;
  for (let page = 1; ; page++) {
    if (pause) await wait(pause);
    const html = await fetchPage(page);
    const { total, items } = parseList(html, site);
    if (!total || !items.length || items.filter((i) => i.posted && i.title).length < items.length * 0.9) {
      throw new Error(`${page}쪽을 읽지 못했습니다. 화면 구조가 바뀌었거나 접속이 막혔습니다: ${text(html.replace(/<(script|style)[\s\S]*?<\/\1>/g, '')).slice(0, 80)}`);
    }
    if (items.every((i) => seen.has(i.id))) throw new Error(`${page}쪽이 앞쪽과 같습니다. 쪽 넘김 방식이 바뀌었습니다.`);
    for (const item of items) seen.add(item.id);
    read += items.length;
    for (const item of items) if (item.board && item.org && item.posted >= oldest) all.set(item.id, item);
    // 고정글 때문에 일찍 멈추지 않도록 쪽 전체가 오래됐을 때만 멈춘다
    if (read >= total || items.every((i) => i.posted < oldest)) return [...all.values()];
  }
};
