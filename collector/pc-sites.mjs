// 국내 PC에서 모으는 교육청. 전북은 해외 접속을 받지 않고, 나머지는 GitHub 서버에서 막힐 때 대신 쓴다.
import { collect as gen } from './gen.mjs';
import { collect as jbe } from './jbe.mjs';
import { collector as ntt } from './ntt.mjs';
import { collect as sen } from './sen.mjs';

export const PC_SITES = { jbe, ice: ntt('ice'), gbe: ntt('gbe'), sen, gen };
