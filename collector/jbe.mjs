// 전북특별자치도교육청 기간제 구인 게시판. 해외 서버의 접속을 받지 않아 국내 PC에서 실행한다(pc.mjs).
import { text, noContact, dates, number, rows, getHtml, wait } from './html.mjs';
import { subjectsOf, today } from '../site/core.js';

const HOST = 'https://www.jbe.go.kr';
const PAGE_SIZE = 50;
const MAX_PAGES = 20;

// 직종 칸이 없어 과목/분야 글로 가른다. 학교 글은 과목만 적은 경우가 많다("정보", "국어 2명").
export function boardOf(field) {
  if (/합격자/.test(field)) return undefined;
  if (/기간제\s?교|계약제\s?교|교사|교원/.test(field)) return 'A';
  if (/강사/.test(field)) return 'B';
  if (/공무직|실무|지킴이|안전|행정|복지|보조|지도사|상담사|영양사|조리(사|원|종사)|시설|당직|미화|운전/.test(field)) return undefined;
  return subjectsOf(field, '')[0] === '기타' ? undefined : 'A';
}

export function parseList(html) {
  const total = number(html.match(/class="bbs_total">\s*총\s*<strong>([\d,]+)/)?.[1]);
  const items = rows(html).map((row) => {
    const [, , org = '', field = '', period = ''] = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => text(m[1]));
    const href = row.match(/href="(\/board\/view\.jbe\?[^"]+)"/)?.[1].replace(/&amp;/g, '&') ?? '';
    const [applyFrom = '', applyTo = ''] = dates(period);
    return {
      id: href.match(/dataSid=(\d+)/)?.[1], org: noContact(org), city: '', board: boardOf(field), title: noContact(field), field: '',
      count: 0, posted: '', applyFrom, applyTo, from: '', to: '', url: HOST + href,
    };
  }).filter((i) => i.id);
  return { total, items };
}

export async function collect(getPage, pause = 1000, now = today()) {
  const fetchPage = getPage ?? ((page) => getHtml(`${HOST}/pool/board/list.jbe?boardId=BBS_0000130&listRow=${PAGE_SIZE}&listCel=1&menuCd=DOM_000001601002000000&paging=ok&searchOperation=AND&startPage=${page}`));
  const all = new Map();
  let read = 0;
  for (let page = 1; page <= MAX_PAGES; page++) {
    if (page > 1 && pause) await wait(pause);
    const { total, items } = parseList(await fetchPage(page));
    if (!total || !items.length || items.filter((i) => i.org && i.applyTo).length < items.length * 0.9) {
      throw new Error(`${page}쪽을 읽지 못했습니다. 화면 구조가 바뀌었을 수 있습니다.`);
    }
    read += items.length;
    for (const item of items) if (item.board && item.applyTo >= now) all.set(item.id, item);
    // 등록일이 없는 게시판이라, 접수 중인 글이 하나도 없는 쪽이 나오면 멈춘다
    if (read >= total || items.every((i) => i.applyTo < now)) break;
  }
  return [...all.values()];
}
