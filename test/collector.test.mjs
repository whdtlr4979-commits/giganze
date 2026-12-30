import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseList, collect } from '../collector/goe.mjs';
import * as gwe from '../collector/gwe.mjs';
import * as gne from '../collector/gne.mjs';
import { SITES, parseList as parseNtt, collector, boardOf, schoolIn } from '../collector/ntt.mjs';
import { collect as jbe, parseList as parseJbe, boardOf as jbeBoard } from '../collector/jbe.mjs';
import { collectAll, fromPc, orPc } from '../collector/pc.mjs';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { collect as sen, parseList as parseSen, boardOf as senBoard } from '../collector/sen.mjs';
import { collect as gen, parseList as parseGen } from '../collector/gen.mjs';
import { collect as use, parseList as parseUse } from '../collector/use.mjs';
import { allowed } from '../scripts/probe.mjs';
import { makeLocator } from '../collector/locate.mjs';
import { update } from '../collector/run.mjs';

const page = readFileSync(new URL('./fixtures/goe-list.html', import.meta.url), 'utf8');

test('parseList: 실제 목록에서 필드를 읽는다', () => {
  const { total, items } = parseList(page);
  assert.equal(total, 250);
  assert.deepEqual(items[0], {
    id: '70359', org: '송산고등학교', title: '2027학년도 송산고등학교 기간제교사 채용', city: '화성시', count: 9,
    field: '영어(2), 일반사회(1), 윤리(1), 화학(1), 일본어(1), 미술(1), 사서(1), 특수(1)',
    posted: '2026-12-29', applyFrom: '2026-12-29', applyTo: '2027-01-05', from: '2027-03-01', to: '2028-02-29',
  });
  assert.equal(items[1].city, '');
  assert.equal(items[1].title, '기간제 교원 채용 공고(파주 지산고)_화학');
});
test('parseList: 전화번호와 이메일은 남기지 않는다', () => {
  const dirty = page.replace('2027학년도 송산고등학교 기간제교사 채용', '채용 문의 010-1234-5678 a.b@korea.kr');
  assert.equal(parseList(dirty).items[0].title, '채용 문의');
  assert.doesNotMatch(JSON.stringify(parseList(page)), /031-000/);
});
test('parseList: HTML 문자를 풀어 일반 글자로 만든다', () => {
  const p = page.replace('2027학년도 송산고등학교 기간제교사 채용', '국어 &lt;긴급&gt; &amp; 수학');
  assert.equal(parseList(p).items[0].title, '국어 <긴급> & 수학');
});
test('collect: 읽은 건수가 게시판 건수와 크게 다르면 실패한다', async () => {
  await assert.rejects(collect(async () => page, 0), /250건 중 2건/);
  await assert.rejects(collect(async () => '<html>점검 중</html>', 0), /건수를 찾지 못/);
});
test('collect: 두 게시판을 모두 읽는다', async () => {
  const rows = await collect(async () => page.replace('>250<', '>2<'), 0);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].url, 'https://www.goe.go.kr/recruit/ad/func/pb/hnfpPbancInfoView.do?mi=10502&pbancSn=70359');
});

const gwePage = readFileSync(new URL('./fixtures/gwe-list.html', import.meta.url), 'utf8');
test('강원: 목록을 읽고 마감일을 해석한다', () => {
  const { total, items } = gwe.parseList(gwePage);
  assert.equal(total, 4);
  assert.deepEqual(items.map((i) => [i.org, i.applyTo, i.dueText]), [
    ['상지대관령고등학교', '2027-01-04', undefined], ['민족사관고등학교', '2027-01-27', '채용 시 마감'],
    ['반곡중학교', '2026-12-18', undefined], ['강릉명륜고등학교', '2026-11-13', undefined]]);
  assert.equal(items[0].title, '2027 상지대관령고등학교 기간제 교원 채용 공고(물리&체육)');
  assert.equal(items[3].title, '2026학년도 강릉명륜고등학교 전일제 강사 교원<수학> 채용 모집');
});
test('강원: 오래된 글이 나오면 멈추고, 빈 화면이면 실패한다', async () => {
  let calls = 0;
  const items = await gwe.collect(async () => { calls += 1; return gwePage.replace('>4<', '>900<'); }, 0, '2027-01-10');
  assert.equal(calls, 5);
  assert.equal(items.length, 15);
  await assert.rejects(gwe.collect(async () => '<html></html>', 0), /읽지 못했습니다/);
});
const gnePage = readFileSync(new URL('./fixtures/gne-list.html', import.meta.url), 'utf8');
test('경남: 교원·강사 공고만 담는다', async () => {
  const { total, items } = gne.parseList(gnePage);
  assert.equal(total, 2);
  assert.deepEqual([items[0].city, items[0].org, items[0].board, items[0].applyFrom, items[0].applyTo], ['거제', '연초고', 'A', '2026-12-30', '2027-01-04']);
  assert.equal(items[1].board, undefined);
  assert.deepEqual((await gne.collect(async () => gnePage, 0)).map((i) => i.id), [items[0].id]);
  await assert.rejects(gne.collect(async () => gnePage.replace('>2<', '>62<'), 0), /62건 중 2건/);
});

const nttPage = (id) => readFileSync(new URL(`./fixtures/${id}-list.html`, import.meta.url), 'utf8');
const brief = (i) => [i.org, i.city, i.board, i.posted, i.applyTo];
test('부산·인천·경북: 목록을 읽는다', () => {
  const [pen] = parseNtt(nttPage('pen'), SITES.pen).items;
  assert.deepEqual(brief(pen), ['부산국제고등학교', '', 'B', '2026-12-29', '2027-01-04']);
  const [ice] = parseNtt(nttPage('ice'), SITES.ice).items;
  assert.deepEqual([ice.org, ice.board, ice.from], ['인천세원고등학교', 'A', '2027-03-01']);
  const [gbe] = parseNtt(nttPage('gbe'), SITES.gbe).items;
  assert.deepEqual(brief(gbe), ['상지미래경영고등학교', '상주', 'A', '2026-12-29', '2027-01-08']); // 원문은 2026/01/08
});
test('경북: 작성자 칸의 개인 이름은 저장하지 않는다', () => {
  const [, item] = parseNtt(nttPage('gbe'), SITES.gbe).items;
  assert.equal(item.org, '한일여중');
  assert.doesNotMatch(JSON.stringify(item), /홍길동/);
});
test('ntt: 지킴이·정규 채용을 빼고, 빈 화면이면 실패한다', async () => {
  const items = await collector('pen')(async () => nttPage('pen'), 0, '2026-12-29');
  assert.equal(items.length, 1);
  await assert.rejects(collector('pen')(async () => '<html></html>', 0), /읽지 못했습니다/);
});
test('ntt: 오래된 쪽이 나오면 멈춘다', async () => {
  let calls = 0;
  await collector('gbe')(async () => { calls += 1; return nttPage('gbe').replace('>2<', '>900<'); }, 0, '2027-06-01');
  assert.equal(calls, 1);
});
test('boardOf, schoolIn: 제목으로 직종과 학교를 가린다', () => {
  assert.equal(boardOf('2027학년도 관교여자중학교(영어) 계약제교원 채용 공고'), 'A');
  assert.equal(boardOf('[청량중] 특수교사 기간제 채용 공고'), 'A');
  assert.equal(boardOf('기간제교사 최종 합격자 공고'), undefined);
  assert.equal(boardOf('교육공무직(조리실무사) 기간제 채용'), undefined);
  assert.equal(boardOf('사립 중등교사 임용후보자 선정경쟁시험'), undefined);
  assert.equal(schoolIn('[청량중] 특수교사 기간제 채용'), '청량중');
  assert.equal(schoolIn('2027학년도 방과후학교 강사(하남중학교)'), '하남중학교');
  assert.equal(schoolIn('2027학년도 방과후학교 강사 모집'), '');
  assert.equal(schoolIn('2027학년도 이사벨중.고등학교 계약제교원'), '이사벨중.고등학교');
  assert.equal(schoolIn('사립 고등학교 기간제교사 채용'), '');
  assert.equal(schoolIn('이반성초등학교 기간제교사'), '이반성초등학교');
});

test('전북: 목록을 읽는다', () => {
  const { total, items } = parseJbe(nttPage('jbe'));
  assert.deepEqual([total, items.length], [39709, 10]);
  const { org, board, title, applyFrom, applyTo, url } = items[0];
  assert.deepEqual([org, board, title, applyFrom, applyTo], ['나포중학교', 'A', '체육과 기간제 교사 1명(6개월)', '2026-12-30', '2027-01-02']);
  assert.match(url, /^https:\/\/www\.jbe\.go\.kr\/board\/view\.jbe\?.*&dataSid=1234040$/);
  assert.doesNotMatch(url, /&amp;/);
});
test('전북: 과목 글로 직종을 가린다', () => {
  for (const f of ['정보', '국어 2명, 조리 2명', '기간제 교사(담임)']) assert.equal(jbeBoard(f), 'A', f);
  assert.equal(jbeBoard('음악 시간강사'), 'B');
  for (const f of ['행정', '교육복지조정자 기간제인력(교육복지)', '조리원', '영양사', '기간제교사 합격자 공고']) assert.equal(jbeBoard(f), undefined, f);
});
test('전북: 마감 글을 빼고, 마감된 쪽에서 멈추고, 빈 화면이면 실패한다', async () => {
  let calls = 0;
  const page = async () => { calls += 1; return nttPage('jbe'); };
  assert.equal((await jbe(page, 0, '2027-01-03')).some((i) => i.org === '나포중학교'), false);
  calls = 0;
  assert.deepEqual([await jbe(page, 0, '2028-01-01'), calls], [[], 1]);
  await assert.rejects(jbe(async () => '<html></html>', 0), /읽지 못했습니다/);
});
test('PC 수집: 저장한 것을 읽고, 실패하면 직전 파일을 두고, 오래되면 실패로 본다', async () => {
  const folder = pathToFileURL(`${mkdtempSync(`${tmpdir()}/giganze-`)}/`);
  const at = new Date('2026-12-29T00:00:00Z');
  assert.equal(await fromPc('jbe', folder)(at), null);
  await collectAll({ jbe: async () => [{ id: '1' }] }, folder, at);
  assert.deepEqual(await collectAll({ jbe: async () => { throw new Error('접속 실패'); } }, folder, new Date()), []);
  const rows = await fromPc('jbe', folder)(at);
  assert.deepEqual([rows.length, rows.collectedAt], [1, at.toISOString()]);
  await assert.rejects(fromPc('jbe', folder)(new Date('2027-01-02T00:00:00Z')), /멈췄습니다/);
});

test('orPc: 직접 읽기에 실패할 때만 PC 자료를 쓴다', async () => {
  const folder = pathToFileURL(`${mkdtempSync(`${tmpdir()}/giganze-`)}/`);
  const now = new Date('2026-12-30T00:00:00Z');
  const fail = async () => { throw new Error('차단'); };
  await assert.rejects(orPc(fail, 'ice', folder)(now), /차단/);
  await collectAll({ ice: async () => [{ id: 'pc' }] }, folder, now);
  assert.equal((await orPc(fail, 'ice', folder)(now))[0].id, 'pc');
  assert.equal((await orPc(async () => [{ id: 'direct' }], 'ice', folder)(now))[0].id, 'direct');
  await assert.rejects(orPc(fail, 'ice', folder)(new Date('2027-01-05T00:00:00Z')), /차단/);
});

const locate = makeLocator({
  regions: [['경기', '수원시', 37.26, 127.01], ['경기', '화성시', 37.2, 126.83], ['경기', '용인시', 37.2, 127.2], ['서울', '중구', 37.56, 126.99]],
  schools: [['중앙초등학교', 1, 1, '경기', '수원시'], ['중앙초등학교', 2, 2, '경기', '화성시'], ['중앙초등학교', 3, 3, '서울', '중구'],
    ['한일여자중학교', 7, 7, '경기', '화성시'], ['신곡초등학교', 4, 4, '경기', '수원시'], ['솔빛초등학교', 5, 5, '경기', '용인시'], ['송산고등학교', 6, 6, '경기', '화성시']],
});
const at = (r) => r && [r.school, r.city, r.lat, r.approx];
test('locate: 동명 학교는 시군구로 고른다', () => {
  assert.deepEqual(at(locate('중앙초등학교', '경기', '화성시', '')), ['중앙초등학교', '화성시', 2, false]);
  assert.equal(locate('중앙초등학교', '경기', '', '채용 공고').lat, null);
});
test('locate: 시군구가 비어도 이름이 하나뿐이면 찾는다', () =>
  assert.deepEqual(at(locate('송산고등학교', '경기', '', '')), ['송산고등학교', '화성시', 6, false]));
test('locate: 병설유치원과 지역명이 붙은 이름', () => {
  assert.deepEqual(at(locate('중앙초등학교병설유치원', '경기', '수원시', '')), ['중앙초등학교병설유치원', '수원시', 1, false]);
  assert.deepEqual(at(locate('수원신곡초등학교', '경기', '수원시', '')), ['수원신곡초등학교', '수원시', 4, false]);
});
test('locate: 교육지원청이 올린 공고는 제목의 학교를 찾는다', () =>
  assert.deepEqual(at(locate('경기도용인교육지원청', '경기', '', '2027학년도 용인솔빛초 초1~2 맞춤형 강사')), ['솔빛초등학교', '용인시', 5, false]));
test('locate: 줄인 학교 이름, 줄인 지역 이름, 괄호를 맞춘다', () => {
  assert.deepEqual(at(locate('송산고', '경기', '화성', '')), ['송산고등학교', '화성시', 6, false]);
  assert.deepEqual(at(locate('한일여중', '경기', '', '')), ['한일여자중학교', '화성시', 7, false]);
  assert.deepEqual(at(locate('화성 중앙초등학교', '경기', '', '')), ['화성 중앙초등학교', '화성시', 2, false]);
  assert.deepEqual(at(locate('송산고등학교(화성시)', '경기', '', '')), ['송산고등학교', '화성시', 6, false]);
});
test('locate: 시도 이름이 붙은 학교, 중·고등학교, 광역시 대략 위치', () => {
  assert.deepEqual(at(locate('경기송산고등학교', '경기', '', '')), ['경기송산고등학교', '화성시', 6, false]);
  assert.deepEqual(at(locate('송산중.고등학교', '경기', '', '')), ['송산중.고등학교', '화성시', 6, false]);
  assert.deepEqual(at(locate('없는중학교', '서울', '', '')), ['없는중학교', '', 37.5663, true]);
});
test('locate: 부서 이름으로 올린 공고도 제목의 학교를 찾는다', () =>
  assert.deepEqual(at(locate('교육지원과', '경기', '용인', '2027. 솔빛초 외부강사 모집')), ['솔빛초등학교', '용인시', 5, false]));
test('locate: 못 찾으면 시군구 중심에 대략 위치로 둔다', () => {
  assert.deepEqual(at(locate('없는중학교', '경기', '수원시', '')), ['없는중학교', '수원시', 37.26, true]);
});

const raw = { id: '7', org: '송산고등학교', title: '기간제교사 채용', city: '화성시', count: 1, field: '수학', posted: '2026-12-29',
  applyFrom: '2026-12-29', applyTo: '2027-01-05', from: '2027-03-01', to: '2028-02-29', board: 'A', url: 'https://x' };
const src = (collect) => [{ id: 'goe', sido: '경기', name: '경기도교육청', home: 'https://h', collect }, { id: 'sen', sido: '서울', name: '서울', home: 'https://s' }];
const now = new Date('2026-12-29T00:00:00Z');
test('update: 공고를 화면용으로 만들고 연결 전 교육청은 준비 중', async () => {
  const out = await update(src(async () => [raw]), null, locate, now);
  assert.equal(out.jobs[0].id, 'goe-7');
  assert.deepEqual([out.jobs[0].kind, out.jobs[0].level, out.jobs[0].lat], ['기간제교사', '고등학교', 6]);
  assert.deepEqual(out.sources.map((s) => [s.status, s.count]), [['ok', 1], ['soon', 0]]);
});
test('update: PC 수집은 PC가 모은 시각을 쓰고, 올린 적이 없으면 준비 중이다', async () => {
  const pc = await update(src(async () => Object.assign([raw], { collectedAt: '2026-12-28T00:00:00.000Z' })), null, locate, now);
  assert.deepEqual([pc.sources[0].status, pc.sources[0].updatedAt], ['ok', '2026-12-28T00:00:00.000Z']);
  assert.equal((await update(src(async () => null), null, locate, now)).sources[0].status, 'soon');
});
test('update: 실패하면 직전 공고와 갱신 시각을 유지한다', async () => {
  const before = await update(src(async () => [raw]), null, locate, now);
  const out = await update(src(async () => { throw new Error('접속 실패'); }), before, locate, new Date('2026-12-30T00:00:00Z'));
  assert.equal(out.jobs.length, 1);
  assert.deepEqual([out.sources[0].status, out.sources[0].updatedAt], ['error', now.toISOString()]);
});

test('서울: 목록을 읽고 직무분야로 가른다', async () => {
  const { total, items } = parseSen(nttPage('sen'));
  assert.equal(total, 506);
  const { url, ...first } = items[0];
  assert.deepEqual(first, {
    id: '117478', org: '서울금융고등학교', city: '양천구', board: 'A', title: '[진로전담교사/진로진학상담] 서울금융고등학교 기간제교원 채용 공고',
    field: '진로전담교사(진로진학상담)', count: 1, posted: '2026-12-30', applyFrom: '2026-12-30', applyTo: '2027-01-13', from: '2027-03-01', to: '2027-08-31',
  });
  assert.match(url, /^https:\/\/work\.sen\.go\.kr\/work\/search\/recInfo\//); // robots.txt가 허용한 경로
  assert.deepEqual(items.map((i) => i.board), ['A', undefined, 'B', 'C']);
  assert.doesNotMatch(JSON.stringify(items), /02-000-0000/);
  assert.equal(senBoard('정규교원 > 보통교과 > 수학과'), undefined);
  await assert.rejects(sen(async () => nttPage('sen'), 0), /506건 중 4건/);
  await assert.rejects(sen(async () => '<html></html>', 0), /건수를 찾지 못했습니다/);
});

test('광주: 목록을 읽고, 공고가 없는 날은 빈 목록, 화면이 바뀌면 실패한다', async () => {
  const html = nttPage('gen');
  const [first, second] = parseGen(html);
  assert.deepEqual([first.org, first.board, first.applyFrom, first.applyTo], ['살레시오고등학교', 'A', '2026-12-29', '2027-01-05']);
  assert.match(first.title, /^국어, 일반사회.* 기간제교사 채용 \(학교장전형\)$/);
  assert.deepEqual([second.board, second.title], ['B', '수학, 과학 시간강사 채용']);
  await assert.rejects(gen(async () => html, 0), /3건만 읽었습니다/);
  assert.deepEqual(await gen(async () => html.replace(/<tr OnMouseOver[\s\S]*?<\/tr>/g, ''), 0), []);
  await assert.rejects(gen(async () => '<html></html>', 0), /공고 표를 찾지 못했습니다/);
});

test('locate: 중·고등학교가 함께 있는 곳, 학력인정, 광주가 붙은 이름', () => {
  const find = makeLocator({ regions: [], schools: [['고명중고등학교', 1, 2, '서울', '성북구'], ['한림고등학교', 3, 4, '서울', '송파구'], ['광주살레시오고등학교', 5, 6, '전남광주', '북구']] });
  assert.equal(find('고명중학교', '서울', '', '').lat, 1);
  assert.equal(find('학력인정 한림고등학교', '서울', '', '').lat, 3);
  assert.equal(find('살레시오고등학교', '전남광주', '', '').lat, 5);
});

test('robots 규칙: 가장 길게 맞는 규칙을 따른다', () => {
  const at = (robots, path) => allowed(robots, `https://a.kr${path}`);
  const sen = 'User-agent: *\r\nAllow: /\r\nAllow: /work/search/recInfo/\r\nDisallow: /work/\r\n';
  assert.deepEqual([at(sen, '/work/search/recInfo/x.do'), at(sen, '/work/intro.do'), at(sen, '/')], [true, false, true]);
  const dje = 'User-agent: * \nDisallow: /\nAllow: /main.do';
  assert.deepEqual([at(dje, '/boardCnts/list.do'), at(dje, '/main.do')], [false, true]);
  const other = 'User-agent: Googlebot\nDisallow: /\n\nUser-agent: *\nDisallow: /*/lo/login/\nDisallow: /*.pdf$';
  assert.deepEqual([at(other, '/main/na/ntt'), at(other, '/main/lo/login/a'), at(other, '/a.pdf'), at('', '/x')], [true, false, false, true]);
});

test('울산: 기간제교사와 강사만 담고, 오래된 쪽에서 멈춘다', async () => {
  const { total, items } = parseUse(nttPage('use'));
  assert.deepEqual([total, items.length], [2777, 10]);
  const { url, ...first } = items[0];
  assert.deepEqual(first, {
    id: '2882', org: '남목중학교', city: '동구', board: 'A', title: '2027학년도 남목중학교 기간제교사 1차 채용 계획', field: '', count: 0,
    posted: '2026-12-30', applyFrom: '2026-12-30', applyTo: '2027-01-04', from: '', to: '',
  });
  assert.equal(url, 'https://use.go.kr/job/user/jobpost/BD_selectJobPost.do?q_jobPostSn=2882');
  let calls = 0;
  const page = async () => { calls += 1; return nttPage('use').replaceAll(calls > 1 ? '2026-12' : '없음', '2026-10').replaceAll('q_jobPostSn=', `q_jobPostSn=${calls > 1 ? 9 : ''}`); };
  assert.deepEqual([(await use(page, 0, '2026-12-30')).map((i) => i.id), calls], [['2882', '2881'], 2]);
  await assert.rejects(use(async () => nttPage('use'), 0, '2026-12-30'), /앞쪽과 같습니다/);
  await assert.rejects(use(async () => '<html></html>', 0), /읽지 못했습니다/);
});

test('세종·충북: 목록을 읽고, 담당자 이름은 저장하지 않는다', () => {
  const sje = parseNtt(nttPage('sje'), SITES.sje);
  assert.deepEqual([sje.total, sje.items.length], [18323, 10]);
  const { org, title, posted, applyTo, board } = sje.items[0];
  assert.deepEqual([org, title, posted, applyTo, board], ['세종예술고등학교', '2027학년도 1학기 기간제교원 채용 공고 (연극영화)', '2026-12-30', '2027-01-06', 'A']);
  assert.doesNotMatch(JSON.stringify(sje.items), /담당자이름/);
  assert.ok(sje.items.some((i) => i.org === '금남초병설유치원'));
  assert.equal(sje.items.find((i) => /담임교사/.test(i.title)).board, undefined); // 모집종료
  const cbe = parseNtt(nttPage('cbe'), SITES.cbe);
  assert.deepEqual([cbe.total, cbe.items.length], [16364, 10]);
  const c = cbe.items[0];
  assert.deepEqual([c.org, c.city, c.board, c.title, c.applyTo, c.dueText], ['의림여자중학교', '제천', 'A', '2027학년도 의림여자중학교 기간제 교원(일본어, 미술) 채용 공고', '2027-01-13', '마감일 원문 확인']);
  assert.equal(cbe.items.find((i) => /전담사/.test(i.title)).board, undefined);
});
