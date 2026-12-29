// 강원특별자치도교육청 학교인력채용 (https://www.gwe.go.kr)
import { text, noContact, number, rows, getHtml, wait } from './html.mjs';
import { parseDue, addDays, today } from '../site/core.js';

const KEY = 'bTIzMDcyMTA1ODU2MzM%3D';
const BASE = 'https://www.gwe.go.kr/main/bbs/';
// 기간제교사, 방과후교사, 특기적성교사, 영어회화강사, 자유학년제강사
const BOARDS = { 25: 'A', 26: 'C', 27: 'C', 32: 'B', 34: 'B' };
const RECENT_DAYS = 60; // 이보다 오래전에 쓴 글은 마감된 것으로 보고 읽지 않는다
const OPEN_DAYS = 30; // 마감일이 없는 글은 작성 후 이 기간까지만 보여준다

export function parseList(html) {
  const total = number(text(html).match(/검색건수 ([\d,]+) 건/)?.[1]);
  const items = [];
  for (const row of rows(html)) {
    const id = row.match(/goView\('(\d+)'/)?.[1];
    // 제목 속성에 '>'가 들어간 글이 있어 속성을 먼저 지운다
    const cells = [...row.replace(/title="[^"]*"/g, '').matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => text(m[1]));
    if (!id || cells.length < 6) continue;
    const [, title, posted, status, org, due] = cells;
    const applyTo = parseDue(due, posted);
    items.push({
      id, org, city: '', posted, status, count: 0, field: '',
      title: noContact(title.replace(/^(NEW\s*)?\[[^\]]*\]\s*/, '')),
      applyFrom: posted, applyTo: applyTo || addDays(posted, OPEN_DAYS),
      ...(applyTo ? {} : { dueText: /채용\s?시/.test(due) ? '채용 시 마감' : '마감일 원문 확인' }),
      from: '', to: '', url: `${BASE}view.do?key=${KEY}&bbsSn=${id}`,
    });
  }
  return { total, items };
}

const fetchPage = (board, page) =>
  getHtml(`${BASE}list.do?key=${KEY}&bbsCtgrySn=${board}`, { pageIndex: page, sc_bbsEtc1: '채용중', sc: '', sw: '' });

export async function collect(getPage = fetchPage, pause = 1000, now = today()) {
  const oldest = addDays(now, -RECENT_DAYS);
  const all = [];
  for (const [code, board] of Object.entries(BOARDS)) {
    let more = true;
    for (let page = 1, read = 0; more; page++) {
      if (pause) await wait(pause);
      const { total, items } = parseList(await getPage(code, page));
      if (total == null || (total > read && !items.length)) throw new Error(`게시판 ${code}을 읽지 못했습니다. 화면 구조가 바뀌었을 수 있습니다.`);
      read += items.length;
      for (const { status, ...item } of items) {
        if (item.org && item.title && status === '채용중' && item.posted >= oldest) all.push({ ...item, board });
      }
      more = read < total && items.at(-1).posted >= oldest;
    }
  }
  return all;
}
