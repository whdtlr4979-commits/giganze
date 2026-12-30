import { collect as gen, LIST as GEN } from './gen.mjs';
import { collect as goe } from './goe.mjs';
import { collect as gne } from './gne.mjs';
import { collect as gwe } from './gwe.mjs';
import { fromPc, orPc } from './pc.mjs';
import { collector as ntt } from './ntt.mjs';
import { collect as sen } from './sen.mjs';

// collect 가 없는 곳은 화면에 "준비 중"으로 나온다.
export const SOURCES = [
  { id: 'goe', sido: '경기', name: '경기도교육청', home: 'https://www.goe.go.kr/recruit/', collect: goe },
  { id: 'sen', sido: '서울', name: '서울특별시교육청', home: 'https://work.sen.go.kr/work/search/recInfo/BD_selectSrchRecInfo.do', collect: orPc(sen, 'sen') },
  { id: 'pen', sido: '부산', name: '부산광역시교육청', home: 'https://www.pen.go.kr/main/na/ntt/selectNttList.do?mi=30367&bbsId=2364', collect: ntt('pen') },
  { id: 'dge', sido: '대구', name: '대구광역시교육청', home: 'https://www.dge.go.kr/' },
  { id: 'ice', sido: '인천', name: '인천광역시교육청', home: 'https://www.ice.go.kr/ice/na/ntt/selectNttList.do?mi=10997&bbsId=1981', collect: orPc(ntt('ice'), 'ice') },
  { id: 'dje', sido: '대전', name: '대전광역시교육청', home: 'https://www.dje.go.kr/' },
  { id: 'use', sido: '울산', name: '울산광역시교육청', home: 'https://use.go.kr/job/user/jobpost/BD_selectJobPostList.do', collect: fromPc('use') },
  { id: 'sje', sido: '세종', name: '세종특별자치시교육청', home: 'https://www.sje.go.kr/sje/na/ntt/selectNttList.do?mi=52132&bbsId=108', collect: fromPc('sje') },
  { id: 'gwe', sido: '강원', name: '강원특별자치도교육청', home: 'https://www.gwe.go.kr/main/bbs/list.do?key=bTIzMDcyMTA1ODU2MzM%3D', collect: gwe },
  { id: 'cbe', sido: '충북', name: '충청북도교육청', home: 'https://www.cbe.go.kr/mpool/na/ntt/selectNttList.do?mi=12127&bbsId=1091', collect: fromPc('cbe') },
  { id: 'cne', sido: '충남', name: '충청남도교육청', home: 'https://www.cne.go.kr/' },
  { id: 'jbe', sido: '전북', name: '전북특별자치도교육청', home: 'https://www.jbe.go.kr/pool/board/list.jbe?boardId=BBS_0000130&menuCd=DOM_000001601002000000&contentsSid=85&cpath=%2Fpool', collect: fromPc('jbe') },
  { id: 'gen', sido: '전남광주', name: '전남광주통합특별시교육청 (광주)', home: GEN, center: { lat: 35.1601, lng: 126.8514 }, collect: orPc(gen, 'gen') },
  { id: 'jne', sido: '전남광주', name: '전남광주통합특별시교육청 (전남)', home: 'https://www.jge.go.kr/' },
  { id: 'gbe', sido: '경북', name: '경상북도교육청', home: 'https://www.gbe.kr/main/na/ntt/selectNttList.do?mi=3626&bbsId=1887', collect: orPc(ntt('gbe'), 'gbe') },
  { id: 'gne', sido: '경남', name: '경상남도교육청', home: 'https://www.gne.go.kr/works/user/recruitment/BD_recruitmentList.do', collect: gne },
  { id: 'jje', sido: '제주', name: '제주특별자치도교육청', home: 'https://www.jje.go.kr/' },
];
