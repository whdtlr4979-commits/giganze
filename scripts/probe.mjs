// 아직 연결하지 못한 교육청이 국내 PC에서 열리는지 확인하고 결과를 '확인결과.txt' 한 파일로 저장한다.
// robots.txt를 먼저 읽고, 허용한 곳만 연다. 접속을 거절하면 그대로 멈춘다. 전화번호와 이메일은 지우고 저장한다.
//   node probe.mjs
import { writeFile } from 'node:fs/promises';

const AGENT = 'GIGANZE/1.0 (job notice map)';
const SITES = {
  울산: ['https://use.go.kr/job/user/jobpost/BD_selectJobPostList.do'],
  세종: ['https://www.sje.go.kr/sje/na/ntt/selectNttList.do?mi=52132&bbsId=108'],
  충북: ['https://www.cbe.go.kr/mpool/na/ntt/selectNttList.do?mi=12127&bbsId=1091'],
  충남: ['https://www.cne.go.kr/'],
  전남: ['https://www.jge.go.kr/main/na/ntt/selectNttList.do?mi=265&bbsId=114', 'https://www.jne.go.kr/main/na/ntt/selectNttList.do?mi=265&bbsId=114'],
  대구: ['https://www.dge.go.kr/main/main.do'],
};
const MAX_LINKS = 4; // 첫 화면에서 찾아 더 열어 볼 채용 게시판 수
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const clean = (s) => s.replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '(이메일)').replace(/(?<!\d)0\d{1,2}[-.)\s]?\d{3,4}[-.\s]?\d{4}(?!\d)/g, '(전화)');
const slim = (html) => clean(html.replace(/<(script|style|svg|noscript)[\s\S]*?<\/\1>/gi, '').replace(/<!--[\s\S]*?-->/g, '').replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n'));

const jar = new Map(); // 사이트마다 받은 쿠키. 첫 화면이 스스로 옮겨 가는 주소를 따라갈 때 필요하다
async function open(url) {
  for (let hop = 0; hop < 8; hop++) {
    const { host } = new URL(url);
    const cookies = jar.get(host) ?? new Map();
    const res = await fetch(url, {
      redirect: 'manual', signal: AbortSignal.timeout(20000),
      headers: { 'user-agent': AGENT, ...(cookies.size && { cookie: [...cookies].map(([k, v]) => `${k}=${v}`).join('; ') }) },
    });
    for (const line of res.headers.getSetCookie()) {
      const [, k, v] = line.match(/^([^=;]+)=([^;]*)/) ?? [];
      if (k) cookies.set(k, v);
    }
    jar.set(host, cookies);
    const body = await res.text();
    // 대구 첫 화면은 짧은 스크립트로 다음 주소를 알려 준다
    const next = res.headers.get('location') ?? (body.length < 500 ? body.match(/location\.href\s*=\s*["']([^"']+)["']/)?.[1] : null);
    if (!next || res.status >= 400) return { status: res.status, url, body };
    url = new URL(next, url).href;
  }
  throw new Error('주소 이동이 너무 많음');
}

// 가장 길게 맞는 규칙을 따르고, 길이가 같으면 허용을 따른다 (RFC 9309)
export function allowed(robots, url) {
  const { pathname, search } = new URL(url);
  const groups = [];
  let last = '';
  for (const raw of robots.split(/\r?\n/)) {
    const [, key, value] = raw.replace(/#.*/, '').match(/^\s*([\w-]+)\s*:\s*(.*?)\s*$/) ?? [];
    if (!key) continue;
    const k = key.toLowerCase();
    if (k === 'user-agent') {
      if (last !== 'user-agent') groups.push({ agents: [], rules: [] });
      groups.at(-1).agents.push(value.toLowerCase());
    } else if ((k === 'allow' || k === 'disallow') && groups.length && value) groups.at(-1).rules.push([k, value]);
    last = k;
  }
  const mine = groups.filter((g) => g.agents.includes('giganze'));
  const rules = (mine.length ? mine : groups.filter((g) => g.agents.includes('*'))).flatMap((g) => g.rules);
  const hits = rules.filter(([, path]) => new RegExp(`^${path.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\?\$$/, '$')}`).test(pathname + search));
  hits.sort((a, b) => b[1].length - a[1].length || (a[0] === 'allow' ? -1 : 1));
  return hits[0]?.[0] !== 'disallow';
}

async function check(name, urls, out) {
  const say = (line) => { console.log(`${name}: ${line}`); out.push(`## ${name}: ${line}`); };
  for (const first of urls) {
    const { origin } = new URL(first);
    let robots;
    try {
      robots = await open(`${origin}/robots.txt`);
    } catch (error) { say(`${origin} 접속 안 됨 (${error.cause?.code ?? error.message})`); continue; }
    const found = robots.status === 200 && /user-agent/i.test(robots.body);
    out.push(`### robots.txt ${robots.status}`, robots.body.slice(0, 3000));
    if (!found && robots.status !== 404) { say(`${origin} 규칙 파일 응답 ${robots.status}, 열지 않음`); continue; }
    const rules = found ? robots.body : '';
    const queue = [first];
    const seen = new Set();
    while (queue.length && seen.size <= MAX_LINKS) {
      const url = queue.shift();
      if (seen.has(url)) continue;
      seen.add(url);
      if (!allowed(rules, url)) { say(`자동 수집 금지 ${url}`); continue; }
      await wait(1000);
      try {
        const page = await open(url);
        const html = slim(page.body);
        say(`${page.status} ${html.length}자 ${url}`);
        if (page.url !== url) out.push(`옮겨 간 주소 ${page.url}`);
        out.push(html.slice(0, 250000));
        if (seen.size > 1) continue;
        for (const [, href, label] of html.matchAll(/<a\b[^>]*href="([^"#][^"]*)"[^>]*>([\s\S]*?)<\/a>/gi)) {
          if (!/기간제|계약제|시간강사|구인|채용/.test(label.replace(/<[^>]+>/g, '')) || /^(javascript|mailto)/i.test(href)) continue;
          const link = new URL(href.replace(/&amp;/g, '&'), page.url);
          if (link.origin === origin) queue.push(link.href);
        }
        queue.sort((a, b) => /ntt|board|bbs|list/i.test(b) - /ntt|board|bbs|list/i.test(a));
      } catch (error) { say(`열지 못함 (${error.cause?.code ?? error.message}) ${url}`); }
    }
  }
}

if (process.argv[1]?.endsWith('probe.mjs')) {
  const parts = await Promise.all(Object.entries(SITES).map(async ([name, urls]) => { const out = []; await check(name, urls, out); return out.join('\n'); }));
  await writeFile('확인결과.txt', `${new Date().toISOString()}\n${parts.join('\n\n')}\n`);
  console.log("\n끝났습니다. 이 폴더의 '확인결과.txt'를 대화창에 올려 주세요.");
}
