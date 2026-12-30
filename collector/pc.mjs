// 해외 서버에서 열리지 않는 교육청을 국내 PC에서 모아 저장소에 올린다. 올리면 GitHub가 지도에 반영한다.
//   node collector/pc.mjs           한 번 수집해서 올리기
//   node collector/pc.mjs shortcut  바탕화면에 '지금 수집' 아이콘 만들기 (윈도우)
//   node collector/pc.mjs install   하루 4번 자동 실행 등록 (윈도우)
//   node collector/pc.mjs remove    자동 실행 해제
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const FOLDER = new URL('../data/pc/', import.meta.url);
const MAX_AGE_DAYS = 3;
const TASK = 'GIGANZE';

export async function collectAll(collectors, folder = FOLDER, now = new Date()) {
  const done = [];
  await mkdir(folder, { recursive: true });
  for (const [id, collect] of Object.entries(collectors)) {
    try {
      const rows = await collect();
      const lines = rows.map((r) => JSON.stringify(r)).join(',\n');
      await writeFile(new URL(`${id}.json`, folder), `{"collectedAt":"${now.toISOString()}",\n"rows":[\n${lines}\n]}\n`);
      console.log(`${id} ${rows.length}건`);
      done.push(id);
    } catch (error) {
      console.log(`${id} 수집 실패: ${error.message}`); // 직전 파일을 그대로 둔다
    }
  }
  return done;
}

// GitHub 쪽 수집기가 PC가 올린 파일을 읽는다. 아직 올린 적이 없으면 null(준비 중).
export const fromPc = (id, folder = FOLDER) => async (now = new Date()) => {
  let file;
  try {
    file = await readFile(new URL(`${id}.json`, folder), 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
  const { collectedAt, rows } = JSON.parse(file);
  if (now - Date.parse(collectedAt) > MAX_AGE_DAYS * 86400000) throw new Error(`PC 수집이 ${MAX_AGE_DAYS}일 넘게 멈췄습니다`);
  return Object.assign(rows, { collectedAt });
};

// 직접 읽어 보고, 막히면 PC가 올린 파일을 쓴다. 그것도 없거나 오래됐으면 처음 실패를 그대로 알린다.
export const orPc = (collect, id, folder = FOLDER) => async (now) => {
  try {
    return await collect();
  } catch (error) {
    const rows = await fromPc(id, folder)(now).catch(() => null);
    if (!rows) throw error;
    console.log(`${id} 직접 수집 실패(${error.message}), PC 자료 사용`);
    return rows;
  }
};

const git = (...args) => execFileSync('git', args, { cwd: ROOT, stdio: 'inherit' });

async function run(auto) {
  if (auto) process.env.GCM_INTERACTIVE = 'never'; // 자동 실행 중에는 로그인 창을 띄우지 않는다
  git('pull', '--quiet', '--rebase');
  // 방금 받은 최신 수집기를 쓴다
  const done = await collectAll((await import('./pc-sites.mjs')).PC_SITES);
  if (!done.length) { process.exitCode = 1; return; }
  git('add', ...done.map((id) => `data/pc/${id}.json`));
  // 공개 저장소에 PC 사용자 이름이나 이메일이 남지 않게 한다
  git('-c', 'user.name=GIGANZE PC', '-c', 'user.email=giganze-pc@users.noreply.github.com', 'commit', '--quiet', '-m', 'PC 수집 공고 갱신');
  try { git('push', '--quiet'); } catch {
    git('-c', 'user.name=GIGANZE PC', '-c', 'user.email=giganze-pc@users.noreply.github.com', 'pull', '--quiet', '--rebase');
    git('push', '--quiet');
  }
  console.log('GitHub에 올렸습니다. 몇 분 뒤 사이트에 반영됩니다.');
}

const powershell = (script, env) => execFileSync('powershell.exe', ['-NoProfile', '-Command', script], { stdio: 'inherit', env: { ...process.env, ...env } });

function install() {
  powershell(`
    $ErrorActionPreference = 'Stop'
    $action = New-ScheduledTaskAction -Execute $env:G_NODE -Argument 'collector/pc.mjs auto' -WorkingDirectory $env:G_ROOT
    $times = '07:05', '11:05', '15:05', '19:05' | ForEach-Object { New-ScheduledTaskTrigger -Daily -At $_ }
    $settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 10)
    Register-ScheduledTask -TaskName ${TASK} -Action $action -Trigger $times -Settings $settings -Force | Out-Null
  `, { G_NODE: process.execPath, G_ROOT: ROOT });
  console.log('자동 실행을 등록했습니다: 매일 07:05, 11:05, 15:05, 19:05 (PC가 꺼져 있었으면 켜진 뒤 실행)');
}

function shortcut() {
  powershell(`
    $ErrorActionPreference = 'Stop'
    $file = Join-Path ([Environment]::GetFolderPath('Desktop')) 'GIGANZE 지금 수집.lnk'
    $link = (New-Object -ComObject WScript.Shell).CreateShortcut($file)
    $link.TargetPath = $env:G_NODE
    $link.Arguments = 'collector/pc.mjs now'
    $link.WorkingDirectory = $env:G_ROOT
    $link.Save()
  `, { G_NODE: process.execPath, G_ROOT: ROOT });
  console.log("바탕화면에 'GIGANZE 지금 수집' 아이콘을 만들었습니다.");
}

// 아이콘으로 실행: 결과를 읽을 수 있게 창을 열어 둔다
async function now() {
  console.log('공고를 모으는 중입니다. 1분쯤 걸립니다.');
  try { await run(false); } catch (error) { console.log(`실패했습니다: ${error.message}`); process.exitCode = 1; }
  console.log('\nEnter를 누르면 창이 닫힙니다.');
  await new Promise((resolve) => { process.stdin.once('data', resolve); process.stdin.once('end', resolve); });
  process.stdin.unref?.();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const command = process.argv[2];
  if (command === 'install') install();
  else if (command === 'shortcut') shortcut();
  else if (command === 'now') await now();
  else if (command === 'remove') powershell(`Unregister-ScheduledTask -TaskName ${TASK} -Confirm:$false`);
  else await run(command === 'auto');
}
