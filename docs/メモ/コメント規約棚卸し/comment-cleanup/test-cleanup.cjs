'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');
const { analyze, stripSource, scope } = require('./comment-cleanup.cjs');
const { ledgerDirectory } = require('./ledger.cjs');
const tsPath = path.resolve(process.argv[2] ?? '');
const ts = require(tsPath);
assert.equal(ts.version, '5.8.3');

const original = [
  '/*! Copyright Example */',
  '',
  '/** @param n 値 */',
  'export function f(n: number) {',
  '  // 説明',
  '  return /* 改行を保持',
  '  */ n;',
  '}',
  'const literal = "//文字列 /* 文字列 */";',
  'const regexp = /https?:\\/\\//;',
  'const template = `/* 文字列 */ ${1 /* 説明 */ + 2}`;',
  'const node = <div> // JSX文字列 /* 文字列 */ {/* 説明 */} </div>;',
  '',
  '// @ts-expect-error 説明',
  'const bad: number = "a";',
  'const pure = /*#__PURE__*/ f(1);',
  '// セキュリティ上の注意',
  'export const safe = true;',
  '',
].join('\n');
const sourcePath = 'frontend/src/example.tsx';
const deletion = '仕様文書へ移す。名前と型で表現する。';
const asRecord = (relative, c, verdict = '違反', reason = deletion) => ({ record_type: 'comment', path: relative, line: String(c.line), column: String(c.column), candidate_id: '', verdict, reason_and_action: reason });
const records = analyze(ts, sourcePath, original).comments.map(c => asRecord(sourcePath, c));
const plan = stripSource(ts, sourcePath, original, records, true);
assert.equal(plan.removed, 5);
assert.equal(plan.kept.length, 4);
const shader = 'const source = /* glsl */ `void main() {}`;';
assert.equal(stripSource(ts, 'frontend/src/shader.ts', shader, [], true).output, shader);
assert.equal(analyze(ts, sourcePath, original).fingerprint, analyze(ts, sourcePath, plan.output).fingerprint);
assert.ok(plan.output.includes('"//文字列 /* 文字列 */"'));
assert.ok(plan.output.includes('// JSX文字列 /* 文字列 */'));
assert.ok(plan.output.includes('/*#__PURE__*/'));
assert.ok(plan.output.includes('// @ts-expect-error 説明'));
assert.equal(plan.output.split('\n').length, original.split('\n').length);
assert.throws(() => stripSource(ts, 'bad.ts', 'const = ;', [], true));
const directivePath = 'frontend/src/directive.ts';
const directiveSource = '// `@theme` の説明\n/** `@container` の説明 */\n// @ts-expect-error intentional\nconst invalid: number = \"a\";\n';
const directiveComments = analyze(ts, directivePath, directiveSource).comments;
const directivePlan = stripSource(ts, directivePath, directiveSource, directiveComments.map(c => asRecord(directivePath, c)), true);
assert.equal(directivePlan.removed, 2);
assert.equal(directivePlan.output, '\n\n// @ts-expect-error intentional\nconst invalid: number = \"a\";\n');
assert.equal(scope('frontend/src/example.test.tsx'), true);
for (const name of ['frontend/src/router.ts', 'frontend/src/components/ui/button.tsx', 'frontend/src/vite-env.d.ts', 'frontend/src/config.ts', 'frontend/vite.config.ts', 'frontend/scripts/a.ts', 'docs/パズル/導入調査/a.ts', 'frontend/src/index.css']) assert.equal(scope(name), false, name);

const mixedPath = 'frontend/src/mixed.ts';
const mixed = '// redundant\nconst n = 1; // redundant\n// keep\nconst m = n;\n// manual\nconst k = m;\n// unrecorded\n';
const mixedComments = analyze(ts, mixedPath, mixed).comments;
const mixedRecords = mixedComments.slice(0, 4).map((c, i) => asRecord(mixedPath, c, ['違反', '違反', '適合', '一部違反'][i]));
const mixedPlan = stripSource(ts, mixedPath, mixed, mixedRecords, true);
assert.equal(mixedPlan.output, 'const n = 1;\n// keep\nconst m = n;\n// manual\nconst k = m;\n// unrecorded\n');
assert.deepEqual(mixedPlan.decisions.map(c => c.currentLine), [undefined, undefined, 2, 4, 6]);
assert.equal(stripSource(ts, mixedPath, mixed, mixedRecords, false).output, mixed);
assert.equal(stripSource(ts, mixedPath, mixed, [], true).output, mixed);
const changedPath = 'frontend/src/changed.ts';
const changedSource = '// redundant\nconst value = 1;\n';
const changedRecords = analyze(ts, changedPath, changedSource).comments.map(c => asRecord(changedPath, c));

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'comment-cleanup-test-'));
function write(relative, text) {
  const absolute = path.join(root, relative);
  fs.mkdirSync(path.dirname(absolute), { recursive: true });
  fs.writeFileSync(absolute, text);
}
function git(...args) { return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim(); }
try {
  git('init', '-q');
  write(sourcePath, original);
  write(mixedPath, mixed);
  write(changedPath, changedSource);
  write('frontend/src/router.ts', '// 生成物\nexport const route = 1;\n');
  write('frontend/src/config.ts', '// 設定\nexport const config = 1;\n');
  write('frontend/src/generated-example.ts', '// @generated\n// 説明\nexport const generated = 1;\n');
  git('add', '.');
  git('-c', 'user.name=Cleanup test', '-c', 'user.email=test@example.invalid', 'commit', '-qm', 'baseline');
  const auditBase = git('rev-parse', 'HEAD');
  write(changedPath, changedSource.replace('value = 1', 'value = 2'));
  const header = 'record_type,path,line,column,candidate_id,verdict,reason_and_action';
  const csv = [header, ...[...records, ...mixedRecords, ...changedRecords].map(r => header.split(',').map(key => r[key]).join(','))].join('\n') + '\n';
  write(ledgerDirectory + '台帳.csv', 'work_id,group,first_file,last_file,file_count,initial_candidate_count,status,notes\n01-01,src,1,3,3,10,完了,\n');
  write(ledgerDirectory + '01-01.csv', csv);
  git('add', '.');
  git('-c', 'user.name=Cleanup test', '-c', 'user.email=test@example.invalid', 'commit', '-qm', 'ledger');
  const base = git('rev-parse', 'HEAD');
  function run(mode, ...args) {
    return spawnSync(process.execPath, [path.join(__dirname, 'comment-cleanup.cjs'), mode, '--base', base, '--audit-base', auditBase, '--root', root, '--typescript', tsPath, ...args], { encoding: 'utf8' });
  }
  function succeeds(result) { assert.equal(result.status, 0, result.stderr); }
  function fails(result, expected) { assert.notEqual(result.status, 0); assert.match(result.stderr, expected); }
  const dryRun = run('strip', '--json');
  succeeds(dryRun);
  const report = JSON.parse(dryRun.stdout);
  assert.equal(report.removed, 7);
  assert.equal(report.files.find(f => f.path === changedPath).decisions[0].reason, 'audit-base-mismatch');
  assert.equal(git('status', '--porcelain'), '');
  fails(run('verify'), /削除漏れ/);
  succeeds(run('strip', '--apply'));
  succeeds(run('verify'));
  const actual = fs.readFileSync(path.join(root, sourcePath), 'utf8');
  assert.equal(actual, plan.output);
  assert.equal(fs.readFileSync(path.join(root, mixedPath), 'utf8'), mixedPlan.output);
  assert.equal(fs.readFileSync(path.join(root, changedPath), 'utf8'), changedSource.replace('value = 1', 'value = 2'));
  const verifyReport = run('verify', '--json');
  succeeds(verifyReport);
  assert.deepEqual(JSON.parse(verifyReport.stdout).files, report.files);
  write(mixedPath, mixedPlan.output.replace('// keep\n', ''));
  fails(run('verify'), /削除以外の変更/);
  write(mixedPath, mixedPlan.output);
  write(sourcePath, actual.replace('export const safe = true', 'export const safe = false'));
  fails(run('verify'), /構文木・トークン不一致/);
  write(sourcePath, actual.replace('// @ts-expect-error 説明', ''));
  fails(run('verify'), /削除以外の変更/);
  write(sourcePath, actual);
  write('frontend/src/router.ts', '// extra change\n');
  fails(run('verify'), /変更ファイル集合/);
  git('restore', 'frontend/src/router.ts');
  write('untracked.txt', 'untracked');
  fails(run('verify'), /未追跡/);
  fs.unlinkSync(path.join(root, 'untracked.txt'));
  fails(run('strip', '--apply'), /クリーン/);
  git('add', '.');
  git('-c', 'user.name=Cleanup test', '-c', 'user.email=test@example.invalid', 'commit', '-qm', 'deletion');
  succeeds(run('verify'));
  fails(run('strip'), /削除直前のHEAD/);
  console.log('PASS: 構文解析・保護・除外・dry-run・削除・独立検証・異常拒否・コミット後検証');
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}
