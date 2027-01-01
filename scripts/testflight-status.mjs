// 公開ログには状態だけを出す。API の応答、エラー本文、署名に使った情報は出さない。
import { sign } from 'node:crypto';
import { appendFileSync, readFileSync } from 'node:fs';

const { expo } = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8'));
const { BUILD_NUMBER, ASC_KEY_P8, ASC_KEY_ID, ASC_ISSUER_ID, GITHUB_STEP_SUMMARY } = process.env;

function report(message) {
  console.log(message);
  if (GITHUB_STEP_SUMMARY) appendFileSync(GITHUB_STEP_SUMMARY, message + '\n');
}

function token(url) {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const header = encode({ alg: 'ES256', kid: ASC_KEY_ID, typ: 'JWT' });
  const now = Math.floor(Date.now() / 1000);
  const body = encode({
    iss: ASC_ISSUER_ID, aud: 'appstoreconnect-v1', iat: now, exp: now + 120,
    // Apple はフィルターや取得項目も照合する。この1回の GET だけを許可する。
    scope: ['GET ' + url.pathname + decodeURIComponent(url.search)],
  });
  const data = header + '.' + body;
  const signature = sign('sha256', Buffer.from(data), { key: ASC_KEY_P8, dsaEncoding: 'ieee-p1363' });
  return data + '.' + signature.toString('base64url');
}

async function get(resource, params) {
  const url = new URL('https://api.appstoreconnect.apple.com/v1/' + resource);
  url.search = new URLSearchParams(params).toString();
  const response = await fetch(url, {
    headers: { Authorization: 'Bearer ' + token(url) }, redirect: 'error', signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) {
    report('照会に失敗しました（' + resource + ' HTTP ' + response.status + '）');
    process.exitCode = 1;
    return;
  }
  return response.json();
}

async function check() {
  // 新しい整数の番号に加え、送信済みの「実行番号.試行回数」も照会できるようにする。
  if (!/^[1-9]\d*(?:\.[1-9]\d*)?$/.test(BUILD_NUMBER)) throw new Error();
  const apps = await get('apps', { 'filter[bundleId]': expo.ios.bundleIdentifier, 'fields[apps]': 'bundleId' });
  if (!apps) return;
  if (apps.data.length !== 1) return report('対象アプリを確認できません');
  const builds = await get('builds', {
    'filter[app]': apps.data[0].id, 'filter[preReleaseVersion.version]': expo.version, 'filter[version]': BUILD_NUMBER,
    include: 'buildBetaDetail,betaGroups', 'fields[buildBetaDetails]': 'internalBuildState', 'fields[betaGroups]': 'isInternalGroup',
    'fields[builds]': 'processingState,expired,buildBetaDetail,betaGroups',
  });
  if (!builds) return;
  if (!builds.data.length) return report('対象ビルドはまだ一覧にありません');
  if (builds.data.length !== 1) throw new Error();
  const { processingState, expired } = builds.data[0].attributes;
  const included = builds.included ?? [];
  const internal = included.find((item) => item.type === 'buildBetaDetails')?.attributes?.internalBuildState;
  const assigned = included.some((item) => item.type === 'betaGroups' && item.attributes?.isInternalGroup);
  const known = ['VALID', 'INVALID', 'FAILED', 'PROCESSING', 'PROCESSING_EXCEPTION', 'MISSING_EXPORT_COMPLIANCE',
    'IN_EXPORT_COMPLIANCE_REVIEW', 'READY_FOR_BETA_TESTING', 'IN_BETA_TESTING', 'EXPIRED', 'NOT_AVAILABLE'];
  const state = (value) => known.includes(value) ? value : '未確認';
  report('Apple の処理 ' + state(processingState));
  report('内部テスト ' + (expired ? 'EXPIRED' : state(internal)));
  report(assigned ? '内部グループへの割り当てあり' : '内部グループへの割り当てを確認できません');
}

await check().catch(() => {
  report('ビルドの照会を完了できませんでした');
  process.exitCode = 1;
});
