// 경기도교육청 구인정보 (https://www.goe.go.kr/recruit)
const LIST = 'https://www.goe.go.kr/recruit/ad/func/pb/hnfpPbancList.do';
const VIEW = 'https://www.goe.go.kr/recruit/ad/func/pb/hnfpPbancInfoView.do?mi=10502&pbancSn=';
const PAGE_SIZE = 50;
const BOARDS = ['A', 'B']; // A 기간제/사립교원, B 초중등시간강사

const ENTITIES = { lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', amp: '&' };
const text = (html = '') => html
  .replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (m, d, h, n) =>
    d ? String.fromCodePoint(+d) : h ? String.fromCodePoint(parseInt(h, 16)) : ENTITIES[n.toLowerCase()] ?? m)
  .replace(/\s+/g, ' ').trim();
const noContact = (s) => s
  .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, ' ')
  .replace(/(?<!\d)0\d{1,2}[-.)\s]?\d{3,4}[-.\s]?\d{4}(?!\d)/g, ' ')
  .replace(/\s+/g, ' ').trim();
const dates = (s) => (s.match(/\d{4}\/\d{2}\/\d{2}/g) ?? []).map((d) => d.replaceAll('/', '-'));

export function parseList(html) {
  const total = html.match(/검색건수\s*<strong[^>]*>\s*([\d,]+)/);
  const items = [];
  for (const [, id, body] of html.matchAll(/data-pbanclist-pbancsn="(\d+)"([\s\S]*?)<\/li>/g)) {
    const field = (label) => text(body.match(new RegExp(`btm_tit">\\s*${label}\\s*</em>([\\s\\S]*?)</p>`))?.[1]);
    const [applyFrom = '', applyTo = ''] = dates(field('접수기간'));
    const [from = '', to = ''] = dates(field('채용기간'));
    const title = (body.match(/class="cont_tit">([\s\S]*?)<\/p>/)?.[1] ?? '').replace(/<span class="krds-badge[\s\S]*?<\/span>/g, '');
    items.push({
      id,
      org: text(body.match(/class="cont_top">\s*<span>([\s\S]*?)<\/span>/)?.[1]),
      title: noContact(text(title)),
      city: field('모집정보').split('|')[1]?.trim() ?? '',
      count: Number(field('채용인원')) || 0,
      field: noContact(field('직무분야')),
      posted: dates(body.match(/등록일\s*:\s*[\d/]+/)?.[0] ?? '')[0] ?? '',
      applyFrom, applyTo, from, to,
    });
  }
  return { total: total ? Number(total[1].replace(/,/g, '')) : null, items };
}

async function fetchPage(board, page) {
  const res = await fetch(LIST, {
    method: 'POST',
    headers: { 'user-agent': 'GIGANZE/1.0 (job notice map)' },
    body: new URLSearchParams({ mi: '10502', currPage: page, pageIndex: PAGE_SIZE, srchEcptDl: 'Y', srchOcptCd: board }),
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`경기 게시판 응답 ${res.status}`);
  return res.text();
}

export async function collect(getPage = fetchPage, pause = 1000) {
  const all = new Map();
  for (const board of BOARDS) {
    const seen = new Set();
    let total = 0;
    for (let page = 1; page === 1 || (page - 1) * PAGE_SIZE < total; page++) {
      if (pause) await new Promise((r) => setTimeout(r, pause));
      const list = parseList(await getPage(board, page));
      if (list.total == null) throw new Error('게시판에서 건수를 찾지 못했습니다. 화면 구조가 바뀌었을 수 있습니다.');
      total = list.total;
      for (const item of list.items) {
        // 필수 값이 비면 구조가 바뀐 것으로 보고 읽지 못한 건으로 센다
        if (!item.org || !item.title || !item.applyTo) continue;
        seen.add(item.id);
        if (!all.has(item.id)) all.set(item.id, { ...item, board, url: VIEW + item.id });
      }
    }
    // 수집 도중 새 글이 올라오거나 필수 값이 빈 글이 있을 수 있어 조금의 차이는 허용한다
    if (seen.size < total * 0.9) throw new Error(`게시판 ${board}: ${total}건 중 ${seen.size}건만 읽었습니다.`);
  }
  return [...all.values()];
}
