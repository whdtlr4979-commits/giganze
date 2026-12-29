// 경상남도교육청 구인·구직포털 (https://www.gne.go.kr/works)
import { text, noContact, dates, number, rows, getHtml, wait } from './html.mjs';

const BASE = 'https://www.gne.go.kr/works/user/recruitment/';
const PAGE_SIZE = 100;
const OPEN = ['1001', '1002']; // 접수중, 접수전
const BOARD = { '기간제교원': 'A', '한국어강사': 'B', '결원대체강사': 'B', '기타각종강사': 'B', '방과후학교강사': 'C' };

export function parseList(html) {
  const total = number(text(html).match(/전체 ([\d,]+) 건 \(/)?.[1]);
  const all = rows(html).filter((r) => r.includes('openDetail('));
  const items = [];
  for (const row of all) {
    const cate = [...row.matchAll(/<span class="cate[^"]*">([\s\S]*?)<\/span>/g)].map((m) => text(m[1]));
    const [city, job = ''] = cate[0].split('｜').map((s) => s.trim());
    const id = row.match(/openDetail\('(\d+)'\)/)[1];
    const [applyFrom, applyTo] = dates(text(row.match(/접수기간<\/span>([\s\S]*?)<\/td>/)?.[1]));
    items.push({
      id, city, board: BOARD[job.split(/[ (]/)[0]],
      org: text(row.match(/모집기관<\/span>([\s\S]*?)<\/td>/)?.[1]),
      title: noContact(text(row.match(/class="tit">([\s\S]*?)<\/a>/)?.[1])),
      // '중등기간제교사' 같은 세부 분류. 과목은 제목에서 찾는다.
      field: '', count: 0, posted: applyFrom ?? '', applyFrom, applyTo, from: '', to: '',
      url: `${BASE}BD_recruitmentDetail.do?regSn=${id}`,
    });
  }
  return { total, items };
}

const fetchPage = (status, page) =>
  getHtml(`${BASE}BD_recruitmentList.do?q_rowPerPage=${PAGE_SIZE}&q_currPage=${page}&q_searchStatus=${status}`);

export async function collect(getPage = fetchPage, pause = 1000) {
  const all = new Map();
  for (const status of OPEN) {
    let total = 0;
    const seen = new Set();
    for (let page = 1; page === 1 || (page - 1) * PAGE_SIZE < total; page++) {
      if (pause) await wait(pause);
      const list = parseList(await getPage(status, page));
      if (list.total == null) throw new Error('게시판에서 건수를 찾지 못했습니다. 화면 구조가 바뀌었을 수 있습니다.');
      total = list.total;
      for (const item of list.items) {
        if (!item.org || !item.title || !item.applyTo) continue;
        seen.add(item.id);
        if (item.board) all.set(item.id, item); // 교육공무직, 자원봉사 등은 담지 않는다
      }
    }
    if (seen.size < total * 0.9) throw new Error(`상태 ${status}: ${total}건 중 ${seen.size}건만 읽었습니다.`);
  }
  return [...all.values()];
}
