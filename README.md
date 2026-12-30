# GIGANZE

시도교육청에 올라오는 **기간제교사·시간강사 공고**를 지도에서 한눈에 보는 사이트입니다.

## 지금 되는 것
- 경기·서울·부산·인천·광주·강원·경북·경남교육청 공고 자동 수집 (하루 4회). 전북·울산·세종·충북은 아래 'PC 수집'으로 모읍니다. 다른 교육청은 화면에 "준비 중"으로 표시됩니다.
- 지역, 학교급, 과목, 채용 기간, 마감 임박 필터와 내 주변, 관심 공고 저장

## 공개하기 (처음 한 번)
1. 이 코드를 `main` 브랜치에 합칩니다.
2. 저장소 **Settings → Pages → Source**를 **GitHub Actions**로 바꿉니다.
3. **Actions → 공고 수집과 배포 → Run workflow**를 누릅니다.

## 내 컴퓨터에서 보기
Node 22 이상이 필요합니다.

    npm test          # 테스트
    npm run collect   # 공고 수집
    npm start         # http://localhost:8000

프록시를 거치는 환경에서는 수집할 때 `NODE_USE_ENV_PROXY=1`이 필요합니다.

## PC 수집 (전북·울산·세종·충북, 다른 곳 보조)
전북·울산·세종·충북교육청은 해외 서버의 접속을 받지 않아 국내 윈도우 PC에서 모읍니다. 네 곳 모두 robots.txt로 이 수집을 막지 않습니다(2026-12-30 확인, 울산은 robots.txt가 없음).
인천·경북·서울·광주는 GitHub 서버에서 막히면 PC가 모은 자료를 씁니다. 대상은 `collector/pc-sites.mjs`에 있습니다.
Git과 Node 22 이상을 설치하고 저장소를 내려받은 폴더에서 실행합니다.

    node collector/pc.mjs           # 한 번 수집해서 올리기
    node collector/pc.mjs shortcut  # 바탕화면에 '지금 수집' 아이콘 만들기
    node collector/pc.mjs install   # 하루 4번 자동 실행 등록
    node collector/pc.mjs remove    # 자동 실행 해제

결과는 `data/pc/`에 저장되고, 3일 넘게 갱신되지 않으면 수집 현황에 실패로 표시됩니다.

## 지금 바로 갱신하기
- 전체: PC의 'GIGANZE 지금 수집' 아이콘. 올린 뒤 GitHub가 나머지 교육청도 다시 모읍니다.
- PC로 모으는 곳 제외: GitHub **Actions → 공고 수집과 배포 → Run workflow**

## 구조
- `collector/`: 공고 수집. 교육청 목록은 `sources.mjs`, 교육청별 수집 코드는 `goe.mjs`처럼 한 파일씩 둡니다. 부산·인천·경북·세종·충북은 같은 게시판 프로그램이라 `ntt.mjs`를 함께 씁니다.
- `data/schools.json`: 학교 좌표. `scripts/build_schools.py`로 다시 만듭니다.
- `site/`: 화면. 지도는 `map.js`가 고릅니다. 카카오맵(`map-kakao.js`)을 쓰고, 열리지 않으면 예비 지도(`map-osm.js`)를 씁니다.

연결하지 못한 곳 (2026-12-30 국내 PC에서 `node scripts/probe.mjs`로 확인, 우회하지 않음)
- robots.txt가 자동 수집을 금지: 대전, 충남, 제주
- 보안 장비가 수집기의 접속을 차단: 전남
- 로그인 연동(SSO) 서버와 주소 이동만 되풀이하고 열리지 않음: 대구

교육청을 추가하려면 `goe.mjs`의 `collect()`와 같은 모양의 목록을 돌려주는 파일을 만들고 `sources.mjs`에 연결합니다.
수집 전에 그 사이트의 robots.txt를 확인하세요. 서울(work.sen.go.kr)은 `/work/` 아래에서 `/work/search/recInfo/`만 허용합니다.

## 데이터 출처
- 공고: 각 교육청 채용 게시판. 연락처는 저장하지 않으며, 지원 전에는 원문을 확인해야 합니다.
- 학교 위치: [Overture Maps](https://overturemaps.org), © [OpenStreetMap](https://www.openstreetmap.org/copyright) 기여자 (ODbL)
- 지도: 카카오맵. 예비 지도는 © OpenStreetMap 기여자, [Leaflet](https://leafletjs.com)

## 화면 규칙
- 색: 대표색 초록 `#0b6b50`과 그 연한 색, 마감 임박 강조색 `#c2410c`, 나머지는 회색. 값은 `site/style.css` 맨 위에 모여 있습니다.
- 곡률 8px, 누르는 요소 높이 40px, 간격 4·8·12·16·24px
- 글꼴: Pretendard 1.3.9 (`site/vendor/pretendard`, SIL OFL 1.1). 화면에 나온 글자에 필요한 조각만 내려받습니다.
