// 지도 고르기: 카카오맵을 쓰고, 키가 없거나 열리지 않으면(한도 초과, 도메인 미등록 등) 예비 지도를 쓴다.
import { createKakaoMap } from './map-kakao.js';
import { createOsmMap } from './map-osm.js';

// 카카오 JavaScript 키. 웹에 공개되는 키이며 카카오에 등록한 도메인에서만 작동한다. REST·어드민 키는 넣지 않는다.
const KAKAO_KEY = '5d3b3167bd28c27cf6f4808b57760e7f';

export async function createMap(el, handlers) {
  if (KAKAO_KEY) {
    try {
      return await createKakaoMap(el, handlers, KAKAO_KEY);
    } catch (error) {
      console.warn('카카오맵 대신 예비 지도를 씁니다.', error);
      el.replaceChildren();
    }
  }
  return createOsmMap(el, handlers);
}
