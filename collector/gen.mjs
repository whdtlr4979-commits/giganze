// 전남광주통합특별시교육청(광주) 기간제교사 인력풀의 학교 채용공고. 주로 중·고등학교 공고가 올라온다.
import { text, noContact, dates, getHtml, wait } from './html.mjs';

// 상세 화면은 목록에서 눌러야 내용이 나오므로 원문 링크도 이 목록으로 둔다
export const LIST = 'https://giganje.gen.go.kr/site/period/index.php?siteNo=01&m_code=pd010101&m_sub=pd010101&s_SD_LICEGUBUN=0&s_SD_STATUS=0';
const PAGE_SIZE = 20;
const MAX_PAGES = 30;

export function parseList(html) {
  if (!/면접일시\s*<\/th>/.test(html)) throw new Error('공고 표를 찾지 못했습니다. 화면 구조가 바뀌었을 수 있습니다.');
  return [...html.matchAll(/fnButtonClick\('상세보기','(\d+)'\);"\s*>([\s\S]*?)<\/tr>/g)].map(([, id, row]) => {
    const [no, , field = '', type = '', org = '', period = ''] = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => text(m[1]));
    const [applyFrom = '', applyTo = ''] = dates(period);
    const hourly = /시간\s?강사/.test(type);
    return {
      id, no: Number(no), org: noContact(org), city: '', board: hourly ? 'B' : 'A', field: noContact(field), count: 0,
      title: noContact(`${field} ${hourly ? '시간강사 채용' : `기간제교사 채용 (${type})`}`), // 게시판에 제목 칸이 없다
      posted: applyFrom, applyFrom, applyTo, from: '', to: '', url: LIST,
    };
  });
}

export async function collect(getPage = (page) => getHtml(`${LIST}&start=${(page - 1) * PAGE_SIZE}`), pause = 1000) {
  const all = new Map();
  let total = 0;
  for (let page = 1; page <= MAX_PAGES; page++) {
    if (page > 1 && pause) await wait(pause);
    const items = parseList(await getPage(page));
    if (page === 1) total = items[0]?.no ?? 0; // 번호가 큰 것부터 나온다. 접수 중인 공고가 없으면 0건이다
    for (const { no, ...item } of items) if (item.org && item.applyTo) all.set(item.id, item);
    if (page * PAGE_SIZE >= total) break;
  }
  if (all.size < total * 0.9) throw new Error(`${total}건 중 ${all.size}건만 읽었습니다.`);
  return [...all.values()];
}
