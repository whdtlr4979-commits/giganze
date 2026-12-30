// 서울교육일자리포털 채용공고 (https://work.sen.go.kr). robots.txt는 /work/ 아래에서 /work/search/recInfo/ 만 허용한다.
import { text, noContact, dates, number, getHtml, wait } from './html.mjs';

const HOST = 'https://work.sen.go.kr';
const LIST = `${HOST}/work/search/recInfo/BD_selectSrchRecInfo.do`;
const PAGE_SIZE = 100;
const MAX_PAGES = 30;

// 직무분야로 가른다. 한 공고에 여러 분야가 있으면 교원을 먼저 본다. 정규교원과 교육공무직은 담지 않는다.
export function boardOf(job) {
  if (/계약제교원 > (?!시간강사)/.test(job)) return 'A';
  if (/계약제교원 > 시간강사/.test(job)) return 'B';
  if (/방과후학교 강사|에듀케어강사/.test(job)) return 'C';
  return undefined;
}

export function parseList(html) {
  const total = number(html.match(/검색건수\s*<span>\s*([\d,]+)/)?.[1]);
  const items = html.split('<li class="flex_cont">').slice(1).map((row) => {
    const field = (label) => text(row.match(new RegExp(`tag_title">\\s*${label}\\s*</p>\\s*<span[^>]*>([\\s\\S]*?)</span>`))?.[1]);
    const head = text(row.match(/class="s_title">([\s\S]*?)<\/span>/)?.[1]); // 학교 | 전화 | 등록일
    const [applyFrom = '', applyTo = ''] = dates(field('접수기간'));
    const [from = '', to = ''] = dates(field('채용기간'));
    const id = row.match(/q_rcrtSn=(\d+)/)?.[1];
    return {
      id, org: head.split('|')[0].trim(), city: field('모집정보'), board: boardOf(field('직무분야')),
      title: noContact(text(row.match(/class="list_title">([\s\S]*?)<\/h4>/)?.[1])), field: noContact(field('과목\\(담당업무\\)')),
      count: Number(field('채용인원')) || 0, posted: dates(head.match(/등록일 : [\d-]+/)?.[0] ?? '')[0] ?? '',
      applyFrom, applyTo, from, to, url: `${HOST}/work/search/recInfo/BD_selectRecDetail.do?q_rcrtSn=${id}`,
    };
  }).filter((i) => i.id);
  return { total, items };
}

export async function collect(getPage = (page) => getHtml(`${LIST}?q_rowPerPage=${PAGE_SIZE}&q_currPage=${page}`), pause = 1000) {
  const all = new Map();
  const seen = new Set();
  let total = 0;
  for (let page = 1; page <= MAX_PAGES && (page === 1 || (page - 1) * PAGE_SIZE < total); page++) {
    if (page > 1 && pause) await wait(pause);
    const list = parseList(await getPage(page));
    if (!list.total) throw new Error('게시판에서 건수를 찾지 못했습니다. 화면 구조가 바뀌었을 수 있습니다.');
    total = list.total;
    for (const item of list.items) {
      if (!item.org || !item.title || !item.applyTo) continue;
      seen.add(item.id);
      if (item.board) all.set(item.id, item);
    }
  }
  if (seen.size < total * 0.9) throw new Error(`${total}건 중 ${seen.size}건만 읽었습니다.`);
  return [...all.values()];
}
