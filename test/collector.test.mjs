import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseList, collect } from '../collector/goe.mjs';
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

const locate = makeLocator({
  regions: [['경기', '수원시', 37.26, 127.01], ['경기', '화성시', 37.2, 126.83], ['경기', '용인시', 37.2, 127.2], ['서울', '중구', 37.56, 126.99]],
  schools: [['중앙초등학교', 1, 1, '경기', '수원시'], ['중앙초등학교', 2, 2, '경기', '화성시'], ['중앙초등학교', 3, 3, '서울', '중구'],
    ['신곡초등학교', 4, 4, '경기', '수원시'], ['솔빛초등학교', 5, 5, '경기', '용인시'], ['송산고등학교', 6, 6, '경기', '화성시']],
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
test('update: 실패하면 직전 공고와 갱신 시각을 유지한다', async () => {
  const before = await update(src(async () => [raw]), null, locate, now);
  const out = await update(src(async () => { throw new Error('접속 실패'); }), before, locate, new Date('2026-12-30T00:00:00Z'));
  assert.equal(out.jobs.length, 1);
  assert.deepEqual([out.sources[0].status, out.sources[0].updatedAt], ['error', now.toISOString()]);
});
