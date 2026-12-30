// 국내 PC에서 모으는 교육청. 전북은 해외 접속을 받지 않고, 인천·경북은 GitHub 서버에서 막힐 때가 있다.
import { collect as jbe } from './jbe.mjs';
import { collector as ntt } from './ntt.mjs';

export const PC_SITES = { jbe, ice: ntt('ice'), gbe: ntt('gbe') };
