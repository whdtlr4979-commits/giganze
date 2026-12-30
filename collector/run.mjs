// 모든 교육청 공고를 모아 site/data/jobs.json 을 만든다.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { SOURCES } from './sources.mjs';
import { makeLocator } from './locate.mjs';
import { subjectsOf, levelOf, kindOf, outOfScope, today } from '../site/core.js';

const OUT = new URL('../site/data/jobs.json', import.meta.url);
const SCHOOLS = new URL('../data/schools.json', import.meta.url);

export async function update(sources, previous, locate, now = new Date()) {
  const base = today(now);
  const jobs = [];
  const status = [];
  // 서로 다른 서버이므로 동시에 읽는다
  const results = await Promise.allSettled(sources.map(async (s) => s.collect?.()));
  for (const [i, { id, sido, name, home, center, collect }] of sources.entries()) {
    const old = previous?.sources.find((s) => s.id === id);
    let rows = [];
    let state = { status: 'soon', updatedAt: null };
    if (collect && results[i].value !== null) {
      try {
        if (results[i].status === 'rejected') throw results[i].reason;
        rows = results[i].value.filter((r) => !outOfScope(r.title, r.field)).map(({ org, board, city, ...r }) => ({
          ...r, id: `${id}-${r.id}`, source: id, sido, ...locate(org, sido, city, r.title),
          kind: kindOf(board, r.title, r.field), subjects: subjectsOf(r.field, r.title),
        })).map((j) => ({ ...j, ...(j.lat == null && center), level: levelOf(j.school) }));
        state = { status: 'ok', updatedAt: results[i].value.collectedAt ?? now.toISOString() };
      } catch (error) {
        console.log(`::warning title=${name} 수집 실패::${error.message}`);
        rows = previous?.jobs.filter((j) => j.source === id) ?? [];
        state = { status: 'error', updatedAt: old?.updatedAt ?? null };
      }
    }
    rows = rows.filter((j) => j.applyTo >= base);
    jobs.push(...rows);
    status.push({ id, sido, name, home, ...state, count: rows.length });
  }
  return { sources: status, jobs };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const read = async (url) => JSON.parse(await readFile(url, 'utf8'));
  const previous = await read(OUT).catch((e) => { if (e.code === 'ENOENT') return null; throw e; });
  const out = await update(SOURCES, previous, makeLocator(await read(SCHOOLS)));
  const lines = out.jobs.map((j) => JSON.stringify(j)).join(',\n');
  await writeFile(OUT, `{"sources":${JSON.stringify(out.sources)},\n"jobs":[\n${lines}\n]}\n`);
  for (const s of out.sources.filter((x) => x.status !== 'soon')) console.log(s.name, s.status, `${s.count}건`);
  console.log('정확한 위치', out.jobs.filter((j) => !j.approx).length, '/ 대략', out.jobs.filter((j) => j.approx && j.lat).length, '/ 미확인', out.jobs.filter((j) => !j.lat).length);
}
