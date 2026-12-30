// 예비 지도(OpenStreetMap). 카카오맵 키가 없거나 카카오맵이 열리지 않을 때 쓴다.
/* global L */
import { loadScript, markHtml, spread } from './map-common.js';

const load = async () => {
  const style = new Promise((resolve) => {
    document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'vendor/leaflet/leaflet.css', onload: resolve, onerror: resolve }));
  });
  await Promise.all([style, loadScript('vendor/leaflet/leaflet.js')]);
};

export async function createOsmMap(el, { onMove, onPick }) {
  await load();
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
      me = L.circleMarker([lat, lng], { radius: 8, color: '#fff', weight: 3, fillColor: '#1b211f', fillOpacity: 1 }).addTo(map);
      map.setView([lat, lng], 13);
    },
    draw(groups, selectedKey) {
      layer.clearLayers();
      const spots = spread(groups, (lat, lng) => map.latLngToLayerPoint([lat, lng]), (x, y) => map.layerPointToLatLng([x, y]));
      for (const g of groups) {
        L.marker(spots.get(g) ?? [g.lat, g.lng], {
          icon: L.divIcon({ html: markHtml(g, selectedKey), className: 'mark', iconSize: [0, 0] }),
          title: `${g.label} 공고 ${g.jobs.length}건`,
          zIndexOffset: g.key === selectedKey ? 1000 : g.soon ? 100 : 0,
        }).on('click', () => onPick(g)).addTo(layer);
      }
    },
  };
}
