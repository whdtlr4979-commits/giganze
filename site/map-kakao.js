// 카카오맵. 화면(app.js)은 확대 단계를 6~18(클수록 가까움)로 쓰므로 카카오 레벨(1~14, 작을수록 가까움)과 바꿔 준다.
/* global kakao */
import { loadScript, markHtml, spread } from './map-common.js';

const flip = (n) => 20 - n;

async function load(key) {
  await loadScript(`https://dapi.kakao.com/v2/maps/sdk.js?appkey=${key}&autoload=false`);
  await new Promise((resolve, reject) => {
    setTimeout(() => reject(new Error('카카오맵 시간 초과')), 8000);
    kakao.maps.load(resolve);
  });
}

export async function createKakaoMap(el, { onMove, onPick }, key) {
  await load(key);
  const { maps } = kakao;
  const at = (lat, lng) => new maps.LatLng(lat, lng);
  const map = new maps.Map(el, { center: at(36.4, 127.8), level: flip(7) });
  // 카카오 기본 확대 막대는 길어서 '내 주변' 버튼과 겹치므로 작은 버튼을 쓴다
  const zoomer = Object.assign(document.createElement('div'), { className: 'zoomer' });
  for (const [text, label, step] of [['+', '확대', -1], ['−', '축소', 1]]) {
    const button = Object.assign(document.createElement('button'), { type: 'button', textContent: text, title: label, ariaLabel: label });
    button.addEventListener('click', () => map.setLevel(map.getLevel() + step, { animate: true }));
    zoomer.append(button);
  }
  el.after(zoomer);
  let marks = [];
  let me;
  maps.event.addListener(map, 'idle', () => onMove());

  return {
    zoom: () => flip(map.getLevel()),
    contains: (lat, lng) => map.getBounds().contain(at(lat, lng)),
    resize() {
      const center = map.getCenter();
      map.relayout();
      map.setCenter(center);
      onMove();
    },
    focus(lat, lng, zoom) {
      map.setLevel(Math.min(flip(zoom), map.getLevel()));
      map.setCenter(at(lat, lng));
    },
    fit(points) {
      if (!points.length) return;
      const bounds = new maps.LatLngBounds();
      for (const [lat, lng] of points) bounds.extend(at(lat, lng));
      map.setBounds(bounds, 40, 40, 40, 40);
      if (map.getLevel() < flip(14)) map.setLevel(flip(14));
    },
    showMe(lat, lng) {
      me?.setMap(null);
      const dot = Object.assign(document.createElement('div'), { className: 'me', title: '현재 위치' });
      me = new maps.CustomOverlay({ map, position: at(lat, lng), content: dot, xAnchor: 0.5, yAnchor: 0.5, zIndex: 1 });
      map.setLevel(flip(13));
      map.setCenter(at(lat, lng));
    },
    draw(groups, selectedKey) {
      const focused = document.activeElement?.closest?.('.mark')?.dataset.key;
      for (const m of marks) m.setMap(null);
      const px = map.getProjection();
      const spots = spread(groups, (lat, lng) => px.containerPointFromCoords(at(lat, lng)), (x, y) => px.coordsFromContainerPoint(new maps.Point(x, y)));
      marks = groups.map((g) => {
        const mark = Object.assign(document.createElement('div'), { className: 'mark', tabIndex: 0, title: `${g.label} 공고 ${g.jobs.length}건`, innerHTML: markHtml(g, selectedKey) });
        mark.setAttribute('role', 'button');
        mark.dataset.key = g.key;
        mark.addEventListener('click', () => onPick(g));
        mark.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(g); } });
        const overlay = new maps.CustomOverlay({ map, position: spots.get(g) ?? at(g.lat, g.lng), content: mark, xAnchor: 0, yAnchor: 0, zIndex: g.key === selectedKey ? 4 : g.soon ? 3 : 2, clickable: true });
        if (g.key === focused) mark.focus();
        return overlay;
      });
    },
  };
}
