import test from 'node:test';
import assert from 'node:assert/strict';
import { subjectsOf, levelOf, kindOf, outOfScope, parseDue, dday, termOf, filterJobs, groupJobs, isUpcoming, today } from '../site/core.js';

test('subjectsOf: 세부 과목을 묶음으로 분류한다', () => {
  assert.deepEqual(subjectsOf('영어(2), 일반사회(1), 윤리(1), 화학(1), 일본어(1), 미술(1), 사서(1), 특수(1)', ''),
    ['영어', '사회·도덕', '과학', '미술', '제2외국어', '사서', '특수']);
  assert.deepEqual(subjectsOf('정보컴퓨터, 전문상담', ''), ['정보', '상담']);
});
test('subjectsOf: 중국어·한국어는 국어가 아니다', () => {
  assert.deepEqual(subjectsOf('화학, 중국어, 영양', ''), ['과학', '제2외국어', '영양']);
  assert.deepEqual(subjectsOf('한국어 강사', ''), ['기타']);
});
test('subjectsOf: 직무분야로 알 수 없을 때만 제목을 보고, 학교 이름은 무시한다', () => {
  assert.deepEqual(subjectsOf('기간제교원', '경기체육고등학교 수학 기간제교사 채용정보'), ['수학']);
  assert.deepEqual(subjectsOf('', '과천외국어고등학교 기간제교사 채용'), ['기타']);
  assert.deepEqual(subjectsOf('국어', '수학 기간제'), ['국어']);
});
test('levelOf', () => {
  assert.equal(levelOf('단남초등학교병설유치원'), '유치원');
  assert.equal(levelOf('송산고등학교'), '고등학교');
  assert.equal(levelOf('한사랑학교'), '특수·기타');
  assert.equal(levelOf('경기도용인교육지원청'), '특수·기타');
});
test('kindOf: 시간강사 게시판의 방과후·특성화 강사를 나눈다', () => {
  assert.equal(kindOf('A', '기간제교사 채용', '수학'), '기간제교사');
  assert.equal(kindOf('B', '여강고등학교 강사 채용공고', '전기·전자'), '시간강사');
  assert.equal(kindOf('B', '초1~2 맞춤형 프로그램 강사', '미술놀이'), '방과후강사');
  assert.equal(kindOf('A', '예술중점학급 방과후학교 개인위탁 공모', ''), '방과후강사');
});
test('outOfScope: 자원봉사·교장 공고는 담지 않는다', () => {
  assert.equal(outOfScope('교육자원봉사자 위촉 공고', ''), true);
  assert.equal(outOfScope('기간제 계약직 교장 공개 채용 계획', ''), true);
  assert.equal(outOfScope('기간제교사 채용', '수학'), false);
  assert.equal(kindOf('A', '학년말 방학중 특수종일반 운영인력 채용', ''), '방과후강사');
});
test('dday: 마감 당일은 0, 다음 날은 음수', () => {
  assert.equal(dday('2026-12-31', '2026-12-29'), 2);
  assert.equal(dday('2027-01-01', '2027-01-01'), 0);
  assert.equal(dday('2026-12-31', '2027-01-01'), -1);
});
test('today: 한국 시간 기준', () => {
  assert.equal(today(new Date('2026-12-29T15:00:00Z')), '2026-12-30');
  assert.equal(today(new Date('2026-12-29T14:59:00Z')), '2026-12-29');
});
test('termOf', () => {
  assert.equal(termOf('2027-03-01', '2028-02-29'), '1년');
  assert.equal(termOf('2027-03-02', '2027-08-31'), '한 학기');
  assert.equal(termOf('2027-03-02', '2027-03-20'), '단기');
  assert.equal(termOf('2027-03-02', '2027-02-26'), '');
  assert.equal(termOf('', ''), '');
});

const job = (o) => ({ id: '1', sido: '경기', city: '수원시', school: '가초등학교', level: '초등학교', kind: '기간제교사',
  title: '제목', field: '수학', subjects: ['수학'], applyTo: '2026-12-31', from: '2027-03-01', to: '2028-02-29', lat: 37, lng: 127, ...o });
const jobs = [job({}), job({ id: '2', city: '화성시', school: '나중학교', level: '중학교', subjects: ['영어'], field: '영어', applyTo: '2027-01-20', lat: 37.2 }),
  job({ id: '3', applyTo: '2026-12-28' }), job({ id: '4', kind: '방과후강사' })];
const ids = (f) => filterJobs(jobs, { kinds: ['기간제교사', '시간강사'], ...f }, '2026-12-29').map((j) => j.id);

test('filterJobs: 마감과 선택하지 않은 구분을 뺀다', () => assert.deepEqual(ids({}), ['1', '2']));
test('filterJobs: 조건', () => {
  assert.deepEqual(ids({ subjects: ['영어', '국어'] }), ['2']);
  assert.deepEqual(ids({ levels: ['초등학교'] }), ['1']);
  assert.deepEqual(ids({ soon: true }), ['1']);
  assert.deepEqual(ids({ q: '화성 영어' }), ['2']);
  assert.deepEqual(ids({ region: '경기 수원시' }), ['1']);
  assert.deepEqual(ids({ region: '경기' }), ['1', '2']);
  assert.deepEqual(ids({ terms: ['단기'] }), []);
  assert.deepEqual(ids({ saved: ['2'] }), ['2']);
});
test('groupJobs: 확대 정도에 따라 시도, 시군구, 학교로 묶는다', () => {
  const two = jobs.slice(0, 2);
  assert.deepEqual(groupJobs(two, 7).map((g) => [g.type, g.label, g.jobs.length]), [['region', '경기', 2]]);
  assert.deepEqual(groupJobs(two, 10).map((g) => g.label), ['수원시', '화성시']);
  const near = groupJobs([jobs[0], job({ id: '9', approx: true })], 13);
  assert.deepEqual(near.map((g) => [g.type, g.label]), [['school', '가초등학교'], ['school', '수원시 대략 위치']]);
});

test('parseDue: 직접 입력한 마감일을 읽는다', () => {
  const on = (t, posted = '2026-12-10') => parseDue(t, posted);
  assert.equal(on('2027. 1. 5.'), '2027-01-05');
  assert.equal(on('2026.12.24(목) 15:00'), '2026-12-24');
  assert.equal(on('2027-1-6'), '2027-01-06');
  assert.equal(on('2026년 12월 11일(금) 16시까지'), '2026-12-11');
  assert.equal(on('20260331', '2026-03-25'), '2026-03-31');
  assert.equal(on('12월18일'), '2026-12-18');
  assert.equal(on('1월 4일'), '2027-01-04');
  assert.equal(on('20267.1.4(월) 12시까지', '2026-12-29'), '2027-01-04');
  assert.equal(on('2026. 8. 12. 12:00', '2026-08-10'), '2026-08-12');
  assert.equal(on('채용 시 마감'), '');
  assert.equal(on('2026.13.40'), '');
});
test('kindOf: 기간제 게시판에 섞인 시간강사', () => {
  assert.equal(kindOf('A', '영어 시간강사 채용 공고', ''), '시간강사');
  assert.equal(kindOf('A', '기간제교사(한국사) 및 시간강사(물리) 초빙', ''), '기간제교사');
  assert.equal(kindOf('C', '산학겸임교사 채용', ''), '방과후강사');
});
test('filterJobs: 마감일이 정해지지 않은 공고는 마감 임박에 넣지 않는다', () => {
  const open = [job({ id: '5', applyTo: '2026-12-30', dueText: '채용 시 마감' })];
  assert.equal(filterJobs(open, {}, '2026-12-29').length, 1);
  assert.equal(filterJobs(open, { soon: true }, '2026-12-29').length, 0);
});
test('접수 전 공고도 보여 주고, 접수 예정만 고를 수 있다', () => {
  const list = [job({ id: '6', applyFrom: '2026-12-30', applyTo: '2027-01-05' }), job({ id: '7', applyFrom: '2026-12-29', applyTo: '2027-01-05' })];
  const pick = (f, base) => filterJobs(list, f, base).map((j) => j.id);
  assert.deepEqual(pick({}, '2026-12-29'), ['6', '7']);
  assert.deepEqual(pick({ upcoming: true }, '2026-12-29'), ['6']);
  assert.deepEqual(pick({ upcoming: true }, '2026-12-30'), []); // 접수 첫날부터는 접수 중
  assert.equal(isUpcoming({ applyFrom: '2027-01-01', dueText: '채용 시 마감' }, '2026-12-29'), false);
});
test('subjectsOf: 특수학교를 수학으로 보지 않는다', () => assert.deepEqual(subjectsOf('특수학교(초등)', ''), ['특수', '초등']));
