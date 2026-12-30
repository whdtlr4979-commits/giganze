// 카카오맵과 예비 지도가 함께 쓰는 부분
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const size = (g) => Math.min(72, Math.max(g.label.length > 3 ? 60 : 0, 38 + Math.sqrt(g.jobs.length) * 2));

export const loadScript = (src, timeout = 8000) => new Promise((resolve, reject) => {
  const script = Object.assign(document.createElement('script'), { src, onload: resolve, onerror: () => reject(new Error(`${src} 불러오기 실패`)) });
  setTimeout(() => reject(new Error(`${src} 시간 초과`)), timeout);
  document.head.append(script);
});

export function markHtml(g, selectedKey) {
  const picked = g.key === selectedKey ? ' picked' : '';
  return g.type === 'region'
    ? `<div class="bubble" style="--s:${size(g)}px"><b>${esc(g.jobs.length)}</b><span>${esc(g.label.length > 3 ? g.label.replace(/[시군구]$/, '') : g.label)}</span></div>`
    : `<div class="pin${picked}${g.soon ? ' soon' : ''}${g.before ? ' before' : ''}${g.approx ? ' approx' : ''}">${esc(g.text)}</div>`;
}

// 겹친 지역 원을 서로 조금씩 밀어 숫자가 가려지지 않게 한다. 돌려주는 값: 묶음 → 지도 좌표
export function spread(groups, toPixel, toLatLng) {
  const spots = groups.filter((g) => g.type === 'region').map((g) => {
    const { x, y } = toPixel(g.lat, g.lng);
    return { g, r: size(g) / 2, x, y };
  });
  for (let turn = 0; turn < 20; turn++) {
    for (const [i, a] of spots.entries()) for (const b of spots.slice(i + 1)) {
      const gap = Math.hypot(b.x - a.x, b.y - a.y) || 0.1;
      const push = (a.r + b.r - gap) / 2;
      if (push <= 0) continue;
      const dx = ((b.x - a.x) * push) / gap;
      const dy = ((b.y - a.y) * push) / gap;
      a.x -= dx; a.y -= dy; b.x += dx; b.y += dy;
    }
  }
  return new Map(spots.map(({ g, x, y }) => [g, toLatLng(x, y)]));
}
