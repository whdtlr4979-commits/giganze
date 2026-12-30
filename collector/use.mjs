// 울산광역시교육청 온라인채용공고. 해외 서버의 접속을 받지 않아 국내 PC에서 실행한다(pc.mjs).
import { text, noContact, dates, number, rows, getHtml, wait } from './html.mjs';
import { addDays, today } from '../site/core.js';

const BASE = 'https://use.go.kr/job/user/jobpost/';
const PAGE_SIZE = 100;
const RECENT_DAYS = 30; // 등록한 지 이보다 오래된 글은 읽지 않는다
const BOARD = { 기간제교사: 'A', 강사: 'B' }; // 나머지 직종(공무직, 행정보조 등)은 담지 않는다

export function parseList(html) {
  const total = number(text(html).match(/전체 ([\d,]+) 건 \(/)?.[1]);
  const items = rows(html).map((row) => {
    const cell = (name) => text(row.match(new RegExp(`data-name="${name}">([\\s\\S]*?)</td>`))?.[1]);
    const id = row.match(/q_jobPostSn=(\d+)/)?.[1];
    const [posted = ''] = dates(cell('등록일'));
    const [applyTo = ''] = dates(cell('마감일'));
    return {
      id, org: noContact(cell('학교명')), city: cell('지역명'), board: BOARD[cell('직종')], title: noContact(cell('제목')), field: '',
      count: 0, posted, applyFrom: posted, applyTo, from: '', to: '', url: `${BASE}BD_selectJobPost.do?q_jobPostSn=${id}`,
    };
  }).filter((i) => i.id);
  return { total, items };
}

export async function collect(getPage, pause = 1000, now = today()) {
  const fetchPage = getPage ?? ((page) => getHtml(`${BASE}BD_selectJobPostList.do?q_rowPerPage=${PAGE_SIZE}&q_currPage=${page}`));
  const oldest = addDays(now, -RECENT_DAYS);
  const all = new Map();
  const seen = new Set();
  let read = 0;
  for (let page = 1; ; page++) {
    if (page > 1 && pause) await wait(pause);
    const { total, items } = parseList(await fetchPage(page));
    if (!total || !items.length || items.filter((i) => i.org && i.posted && i.applyTo).length < items.length * 0.9) {
      throw new Error(`${page}쪽을 읽지 못했습니다. 화면 구조가 바뀌었거나 접속이 막혔습니다.`);
    }
    if (items.every((i) => seen.has(i.id))) throw new Error(`${page}쪽이 앞쪽과 같습니다. 쪽 넘김 방식이 바뀌었습니다.`);
    for (const item of items) seen.add(item.id);
    read += items.length;
    for (const item of items) if (item.board && item.applyTo && item.posted >= oldest) all.set(item.id, item);
    if (read >= total || items.every((i) => i.posted < oldest)) return [...all.values()];
  }
}
