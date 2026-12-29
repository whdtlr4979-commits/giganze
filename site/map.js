// 지도 제공자에 의존하는 코드는 모두 여기에 둔다. (카카오맵으로 바꿀 때 이 파일만 교체)
/* global L */
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const size = (g) => Math.min(72, 38 + Math.sqrt(g.jobs.length) * 2);

// 겹친 지역 원을 서로 조금씩 밀어 숫자가 가려지지 않게 한다
function spread(map, groups) {
  const spots = groups.map((g) => ({ g, r: size(g) / 2, p: map.latLngToLayerPoint([g.lat, g.lng]) }));
  for (let turn = 0; turn < 20; turn++) {
    for (const [i, a] of spots.entries()) for (const b of spots.slice(i + 1)) {
      const d = b.p.subtract(a.p);
      const gap = Math.hypot(d.x, d.y) || 0.1;
      const push = (a.r + b.r - gap) / 2;
      if (push <= 0) continue;
      const step = d.multiplyBy(push / gap);
      a.p = a.p.subtract(step);
      b.p = b.p.add(step);
    }
  }
  return new Map(spots.map(({ g, p }) => [g, map.layerPointToLatLng(p)]));
}

export function createMap(el, { onMove, onPick }) {
  const map = L.map(el, { zoomControl: false, minZoom: 6, maxZoom: 18 }).setView([36.4, 127.8], 7);
  L.control.zoom({ position: 'topright', zoomInTitle: '확대', zoomOutTitle: '축소' }).addTo(map);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> 기여자 · 학교 위치 <a href="https://overturemaps.org">Overture Maps</a>',
  }).addTo(map);
  const layer = L.layerGroup().addTo(map);
  let me;
  map.on('moveend', () => onMove());

  // 확대 애니메이션 중에는 getZoom()이 이전 값을 돌려주어 핀 선택이 풀리므로 이동은 즉시 한다
  return {
    zoom: () => map.getZoom(),
    contains: (lat, lng) => map.getBounds().contains([lat, lng]),
    resize: () => map.invalidateSize(),
    focus: (lat, lng, zoom) => map.setView([lat, lng], Math.max(zoom, map.getZoom()), { animate: false }),
    fit: (points) => points.length && map.fitBounds(points, { padding: [40, 40], maxZoom: 14, animate: false }),
    showMe(lat, lng) {
      me?.remove();
      me = L.circleMarker([lat, lng], { radius: 8, color: '#fff', weight: 3, fillColor: '#1f6feb', fillOpacity: 1 }).addTo(map);
      map.setView([lat, lng], 13);
    },
    draw(groups, selectedKey) {
      layer.clearLayers();
      const spots = spread(map, groups.filter((g) => g.type === 'region'));
      for (const g of groups) {
        const picked = g.key === selectedKey ? ' picked' : '';
        const html = g.type === 'region'
          ? `<div class="bubble" style="--s:${size(g)}px"><b>${esc(g.jobs.length)}</b><span>${esc(g.label.length > 3 ? g.label.replace(/[시군구]$/, '') : g.label)}</span></div>`
          : `<div class="pin${picked}${g.soon ? ' soon' : ''}${g.approx ? ' approx' : ''}">${esc(g.text)}</div>`;
        L.marker(spots.get(g) ?? [g.lat, g.lng], {
          icon: L.divIcon({ html, className: 'mark', iconSize: [0, 0] }),
          title: `${g.label} 공고 ${g.jobs.length}건`,
          zIndexOffset: picked ? 1000 : g.soon ? 100 : 0,
        }).on('click', () => onPick(g)).addTo(layer);
      }
    },
  };
}
