// 게시판 HTML을 다루는 공통 도구
const ENTITIES = { lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', amp: '&' };
export const text = (html = '') => html
  .replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (m, d, h, n) =>
    d ? String.fromCodePoint(+d) : h ? String.fromCodePoint(parseInt(h, 16)) : ENTITIES[n.toLowerCase()] ?? m)
  .replace(/\s+/g, ' ').trim();

export const noContact = (s) => s
  .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, ' ')
  .replace(/(?<!\d)0\d{1,2}[-.)\s]?\d{3,4}[-.\s]?\d{4}(?!\d)/g, ' ')
  .replace(/\s+/g, ' ').trim();

export const dates = (s) => (s.match(/\d{4}[/.-]\d{2}[/.-]\d{2}/g) ?? []).map((d) => d.replace(/[/.]/g, '-'));
export const number = (s) => (s == null ? null : Number(s.replace(/,/g, '')));
export const rows = (html) => [...html.slice(Math.max(0, html.indexOf('<tbody'))).matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((m) => m[1]);
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// 교육청 서버가 가끔 응답하지 않아 두 번까지 다시 시도한다. 거절(4xx)은 다시 시도하지 않는다.
export async function getHtml(url, form) {
  for (let left = 2; ; left--) {
    let refused = false;
    try {
      const res = await fetch(url, {
        method: form ? 'POST' : 'GET',
        headers: { 'user-agent': 'GIGANZE/1.0 (job notice map)' },
        body: form && new URLSearchParams(form),
        signal: AbortSignal.timeout(30000),
      });
      refused = res.status >= 400 && res.status < 500;
      if (!res.ok) throw new Error(`응답 ${res.status}`);
      return await res.text();
    } catch (error) {
      if (refused || !left) throw new Error(`${new URL(url).host} ${error.cause?.code ?? error.message}`);
      await wait(3000);
    }
  }
}
