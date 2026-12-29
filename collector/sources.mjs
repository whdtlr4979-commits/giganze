import { collect as goe } from './goe.mjs';
import { collect as gne } from './gne.mjs';
import { collect as gwe } from './gwe.mjs';

// collect 가 없는 곳은 화면에 "준비 중"으로 나온다.
export const SOURCES = [
  { id: 'goe', sido: '경기', name: '경기도교육청', home: 'https://www.goe.go.kr/recruit/', collect: goe },
  { id: 'sen', sido: '서울', name: '서울특별시교육청', home: 'https://work.sen.go.kr/' },
  { id: 'pen', sido: '부산', name: '부산광역시교육청', home: 'https://www.pen.go.kr/' },
  { id: 'dge', sido: '대구', name: '대구광역시교육청', home: 'https://www.dge.go.kr/' },
  { id: 'ice', sido: '인천', name: '인천광역시교육청', home: 'https://www.ice.go.kr/' },
  { id: 'dje', sido: '대전', name: '대전광역시교육청', home: 'https://www.dje.go.kr/' },
  { id: 'use', sido: '울산', name: '울산광역시교육청', home: 'https://use.go.kr/' },
  { id: 'sje', sido: '세종', name: '세종특별자치시교육청', home: 'https://www.sje.go.kr/' },
  { id: 'gwe', sido: '강원', name: '강원특별자치도교육청', home: 'https://www.gwe.go.kr/main/bbs/list.do?key=bTIzMDcyMTA1ODU2MzM%3D', collect: gwe },
  { id: 'cbe', sido: '충북', name: '충청북도교육청', home: 'https://www.cbe.go.kr/' },
  { id: 'cne', sido: '충남', name: '충청남도교육청', home: 'https://www.cne.go.kr/' },
  { id: 'jbe', sido: '전북', name: '전북특별자치도교육청', home: 'https://www.jbe.go.kr/' },
  { id: 'jne', sido: '전남광주', name: '전남광주통합특별시교육청', home: 'https://www.jne.go.kr/' },
  { id: 'gbe', sido: '경북', name: '경상북도교육청', home: 'https://www.gbe.kr/' },
  { id: 'gne', sido: '경남', name: '경상남도교육청', home: 'https://www.gne.go.kr/works/user/recruitment/BD_recruitmentList.do', collect: gne },
  { id: 'jje', sido: '제주', name: '제주특별자치도교육청', home: 'https://www.jje.go.kr/' },
];
