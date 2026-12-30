import { SUBJECTS, LEVELS, KINDS, TERMS, dday, today, isUpcoming, filterJobs, groupJobs, termOf } from './core.js';
import { createMap } from './map.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const PAGE = 60;
const GROUPS = [
  ['kinds', '구분', KINDS],
  ['levels', '학교급', LEVELS],
  ['subjects', '과목', [...SUBJECTS.map(([n]) => n), '기타']],
  ['terms', '채용 기간', TERMS],
];
const TERM_TEXT = { 단기: '2개월 이하', '한 학기': '3~6개월', '1년': '7개월 이상' };
const since = (j) => j.posted || j.applyFrom; // 등록일이 없는 게시판은 접수 시작일
const defaults = () => ({ q: '', region: '', kinds: ['기간제교사', '시간강사'], levels: [], subjects: [], terms: [], soon: false, upcoming: false, onlySaved: false });

let data = { jobs: [], sources: [] };
let filter = defaults();
let picked = null; // 지도에서 고른 핀
let shown = PAGE;
let map;

const saved = {
  ids: (() => { try { return JSON.parse(localStorage.getItem('giganze.saved')) ?? []; } catch { return []; } })(),
  toggle(id) {
    this.ids = this.ids.includes(id) ? this.ids.filter((x) => x !== id) : [...this.ids, id];
    try { localStorage.setItem('giganze.saved', JSON.stringify(this.ids)); } catch { toast('이 브라우저에서는 관심 공고가 저장되지 않아요.'); }
  },
};

const matched = () => filterJobs(data.jobs, { ...filter, saved: filter.onlySaved ? saved.ids : null }, today());

function toast(message) {
  $('toast').textContent = message;
  $('toast').hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { $('toast').hidden = true; }, 4000);
}

const shortDate = (d) => d ? `${d.slice(2, 4)}.${+d.slice(5, 7)}.${+d.slice(8)}` : '';

const isBefore = (j) => isUpcoming(j, today());
const isSoon = (j) => !j.dueText && !isBefore(j) && dday(j.applyTo, today()) <= 3;

function card(j) {
  const left = dday(j.applyTo, today());
  const on = saved.ids.includes(j.id);
  return `<article class="card" data-id="${esc(j.id)}">
    <div class="card-top">
      <button class="school" type="button" data-act="focus"${j.lat == null ? ' disabled' : ''}>${esc(j.school)}</button>
      <span class="dday${isSoon(j) ? ' soon' : isBefore(j) ? ' before' : ''}">${isBefore(j) ? `${+j.applyFrom.slice(5, 7)}/${+j.applyFrom.slice(8)} 접수 시작` : j.dueText ? '수시' : left === 0 ? '오늘 마감' : `D-${left}`}</span>
    </div>
    <p class="where">${esc(j.sido)} ${esc(j.city)} · ${esc(j.kind)}${j.lat == null ? ' · 위치 미확인' : j.approx ? ' · 대략 위치' : ''}</p>
    <p class="title">${esc(j.title)}</p>
    <dl>
      ${j.field ? `<div><dt>과목</dt><dd>${esc(j.field)}</dd></div>` : ''}
      ${j.count ? `<div><dt>인원</dt><dd>${j.count}명</dd></div>` : ''}
      ${j.from ? `<div><dt>채용</dt><dd>${shortDate(j.from)} ~ ${shortDate(j.to)}${termOf(j.from, j.to) ? '' : ' (공고문 확인)'}</dd></div>` : ''}
      <div><dt>접수</dt><dd>${j.dueText ? esc(j.dueText) : `${shortDate(j.applyFrom)} ~ ${shortDate(j.applyTo)}`}</dd></div>
    </dl>
    <div class="card-foot">
      <a class="btn" href="${esc(j.url)}" target="_blank" rel="noopener">원문 공고 보기</a>
      <button class="btn save${on ? ' on' : ''}" type="button" data-act="save">${on ? '관심 공고 해제' : '관심 공고 저장'}</button>
    </div>
  </article>`;
}

function pinText(g) {
  const subjects = [...new Set(g.jobs.flatMap((j) => j.subjects))];
  const first = subjects.find((s) => s !== '기타') ?? '공고';
  return subjects.length > 1 ? `${first} 외 ${subjects.length - 1}` : first;
}

function render() {
  if (!map) return; // 지도를 불러오는 중
  const jobs = matched();
  const groups = groupJobs(jobs, map.zoom()).map((g) => ({
    ...g, text: g.approx ? `${g.label} ${g.jobs.length}` : pinText(g), soon: g.jobs.some(isSoon), before: g.jobs.every(isBefore),
  }));
  if (picked && !groups.some((g) => g.key === picked)) picked = null;
  map.draw(groups, picked);

  const group = groups.find((g) => g.key === picked);
  // 좌표를 모르는 공고는 넓게 볼 때만 목록에 넣는다
  const list = group ? [...group.jobs] : jobs.filter((j) => (j.lat == null ? map.zoom() < 10 : map.contains(j.lat, j.lng)));
  list.sort($('sort').value === 'new'
    ? (a, b) => since(b).localeCompare(since(a)) || a.applyTo.localeCompare(b.applyTo)
    : (a, b) => a.applyTo.localeCompare(b.applyTo) || since(b).localeCompare(since(a)));

  $('count').innerHTML = group
    ? `<b>${esc(group.label)}</b> ${list.length}건 <button type="button" class="plain" data-act="unpick">지도 전체 보기</button>`
    : `지도 안 공고 <b>${list.length}</b>건`;
  $('list').innerHTML = list.slice(0, shown).map(card).join('')
    + (list.length > shown ? '<button type="button" class="more" data-act="more">더 보기</button>' : '')
    + (list.length ? '' : empty(jobs.length));
  chips(jobs.length);
}

function empty(total) {
  if (total) return `<div class="empty"><p>지금 보이는 지도에는 공고가 없어요.</p><button type="button" class="primary" data-act="fit">공고 ${total}건이 있는 곳으로</button></div>`;
  if (filter.onlySaved && !saved.ids.length) return '<div class="empty"><p>아직 관심 공고가 없어요. 마음에 드는 공고를 저장해 보세요.</p></div>';
  return '<div class="empty"><p>조건에 맞는 공고가 없어요.</p><button type="button" class="primary" data-act="reset">필터 초기화</button></div>';
}

function chips(total) {
  const items = [...KINDS.map((k) => [`kind:${k}`, k, filter.kinds.includes(k)]), ['soon', '3일 내 마감', filter.soon], ['upcoming', '접수 예정', filter.upcoming], ['saved', '관심 공고', filter.onlySaved]];
  $('quick').innerHTML = items.map(([id, label, on]) => `<button type="button" class="chip" data-quick="${id}" aria-pressed="${on}">${label}</button>`).join('');
  const n = filter.levels.length + filter.subjects.length + filter.terms.length + (filter.region ? 1 : 0);
  $('open-filter').textContent = n ? `필터 ${n}` : '필터';
  $('open-filter').ariaPressed = n > 0;
  $('apply').textContent = `공고 ${total}건 보기`;
}

function fields() {
  const places = [...new Set(data.jobs.flatMap((j) => [j.sido, ...(j.city ? [`${j.sido} ${j.city}`] : [])]))].sort((a, b) => a.localeCompare(b, 'ko'));
  $('fields').innerHTML = `<label class="region">지역
      <select id="region"><option value="">전체</option>${places.map((p) => `<option${p === filter.region ? ' selected' : ''}>${esc(p)}</option>`).join('')}</select>
    </label>` + GROUPS.map(([key, name, values]) => `<fieldset><legend>${name}</legend>${values.map((v) =>
    `<label class="check"><input type="checkbox" name="${key}" value="${v}"${filter[key].includes(v) ? ' checked' : ''}><span>${v}${TERM_TEXT[v] ? ` (${TERM_TEXT[v]})` : ''}</span></label>`).join('')}</fieldset>`).join('');
}

const fit = () => map?.fit(matched().filter((j) => j.lat != null).map((j) => [j.lat, j.lng]));
function change(patch, move) {
  filter = { ...filter, ...patch };
  picked = null;
  shown = PAGE;
  render();
  if (move) fit();
}
const reset = () => { $('q').value = ''; change(defaults(), true); };

const sheet = (() => {
  const steps = ['peek', 'half', 'full'];
  const panel = $('panel');
  const set = (s) => { panel.dataset.sheet = s; panel.style.height = ''; };
  set('half');
  let start = null;
  $('grip').addEventListener('pointerdown', (e) => {
    start = { y: e.clientY, h: panel.offsetHeight, moved: false };
    $('grip').setPointerCapture(e.pointerId);
  });
  $('grip').addEventListener('pointermove', (e) => {
    if (!start) return;
    const dy = start.y - e.clientY;
    if (Math.abs(dy) > 6) start.moved = true;
    if (start.moved) panel.style.height = `${Math.max(90, start.h + dy)}px`;
  });
  const end = () => {
    if (start?.moved) {
      const r = panel.offsetHeight / panel.parentElement.offsetHeight;
      set(r < 0.28 ? 'peek' : r < 0.7 ? 'half' : 'full');
      $('grip').dataset.dragged = '1';
    }
    start = null;
  };
  $('grip').addEventListener('pointerup', end);
  $('grip').addEventListener('pointercancel', end);
  $('grip').addEventListener('click', () => {
    if ($('grip').dataset.dragged) { delete $('grip').dataset.dragged; return; }
    set(steps[(steps.indexOf(panel.dataset.sheet) + 1) % steps.length]);
  });
  return { set };
})();

document.addEventListener('click', (e) => {
  const act = e.target.closest('[data-act]')?.dataset.act;
  const job = data.jobs.find((j) => j.id === e.target.closest('.card')?.dataset.id);
  if (act === 'save') {
    saved.toggle(job.id);
    render();
    document.querySelector(`[data-id="${CSS.escape(job.id)}"] .save`)?.focus();
  } else if (act === 'focus') {
    sheet.set('half');
    map.focus(job.lat, job.lng, 14);
    picked = groupJobs([job], 14)[0].key;
    render();
  } else if (act === 'unpick') { picked = null; render(); }
  else if (act === 'more') { shown += PAGE; render(); }
  else if (act === 'fit') fit();
  else if (act === 'reset') reset();

  const quick = e.target.closest('[data-quick]')?.dataset.quick;
  if (quick) {
    if (quick === 'soon') change({ soon: !filter.soon, upcoming: false });
    else if (quick === 'upcoming') change({ upcoming: !filter.upcoming, soon: false }, !filter.upcoming);
    else if (quick === 'saved') change({ onlySaved: !filter.onlySaved }, !filter.onlySaved && saved.ids.length);
    else {
      const k = quick.slice(5);
      change({ kinds: filter.kinds.includes(k) ? filter.kinds.filter((x) => x !== k) : [...filter.kinds, k] });
    }
    document.querySelector(`[data-quick="${quick}"]`).focus();
  }
});

$('search').addEventListener('submit', (e) => { e.preventDefault(); $('q').blur(); change({ q: $('q').value }, true); });
$('q').addEventListener('input', () => { clearTimeout($('q').timer); $('q').timer = setTimeout(() => change({ q: $('q').value }, true), 300); });
$('sort').addEventListener('change', render);
$('open-filter').addEventListener('click', () => { fields(); $('filter').showModal(); });
$('fields').addEventListener('change', () => {
  const picks = Object.fromEntries(GROUPS.map(([key]) => [key, [...document.querySelectorAll(`input[name=${key}]:checked`)].map((i) => i.value)]));
  change({ ...picks, region: $('region').value });
});
$('filter').addEventListener('close', () => { if (filter.region) fit(); });
$('reset').addEventListener('click', () => { reset(); fields(); });
$('status').addEventListener('click', () => {
  const when = (t) => new Date(t).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  $('source-list').innerHTML = data.sources.map((s) => `<li class="${s.status}"><a href="${esc(s.home)}" target="_blank" rel="noopener">${esc(s.name)}</a><span>${
    s.status === 'soon' ? '준비 중' : `${s.count}건 · ${s.updatedAt ? when(s.updatedAt) : '기록 없음'}${s.status === 'error' ? ' · 최근 수집 실패' : ''}`}</span></li>`).join('');
  $('sources').showModal();
});
$('locate').addEventListener('click', () => {
  if (!navigator.geolocation) { toast('이 브라우저에서는 현재 위치를 쓸 수 없어요.'); return; }
  $('locate').disabled = true;
  navigator.geolocation.getCurrentPosition(
    (p) => { $('locate').disabled = false; picked = null; map?.showMe(p.coords.latitude, p.coords.longitude); },
    () => { $('locate').disabled = false; toast('현재 위치를 확인하지 못했어요. 브라우저의 위치 권한을 확인해 주세요.'); },
    { timeout: 10000, maximumAge: 60000 },
  );
});

map = await createMap($('map'), {
  onMove: () => { shown = PAGE; render(); },
  onPick: (g) => {
    if (g.type === 'region') { map.fit(g.jobs.map((j) => [j.lat, j.lng])); if (map.zoom() < 9) map.focus(g.lat, g.lng, 9); return; }
    picked = g.key;
    render();
    $('list').scrollTop = 0;
    if ($('panel').dataset.sheet === 'peek') sheet.set('half');
  },
});
new ResizeObserver(() => map.resize()).observe($('map'));

try {
  const res = await fetch('data/jobs.json', { cache: 'no-cache' });
  if (!res.ok) throw new Error(res.status);
  data = await res.json();
  render();
  fit();
} catch {
  $('count').textContent = '공고를 불러오지 못했어요.';
  $('list').innerHTML = '<div class="empty"><p>잠시 뒤 새로고침해 주세요.</p></div>';
}
