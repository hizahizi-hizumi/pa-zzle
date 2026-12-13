'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');
const { analyze, stripSource, scope } = require('./comment-cleanup.cjs');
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
const plan = stripSource(ts, sourcePath, original);
assert.equal(plan.removed, 5);
assert.equal(plan.kept.length, 4);
const shader = 'const source = /* glsl */ `void main() {}`;';
assert.equal(stripSource(ts, 'frontend/src/shader.ts', shader).output, shader);
assert.equal(analyze(ts, sourcePath, original).fingerprint, analyze(ts, sourcePath, plan.output).fingerprint);
assert.ok(plan.output.includes('"//文字列 /* 文字列 */"'));
assert.ok(plan.output.includes('// JSX文字列 /* 文字列 */'));
assert.ok(plan.output.includes('/*#__PURE__*/'));
assert.ok(plan.output.includes('// @ts-expect-error 説明'));
assert.equal(plan.output.split('\n').length, original.split('\n').length);
assert.throws(() => stripSource(ts, 'bad.ts', 'const = ;'));
assert.equal(scope('frontend/src/example.test.tsx'), true);
for (const name of ['frontend/src/router.ts', 'frontend/src/components/ui/button.tsx', 'frontend/src/vite-env.d.ts', 'frontend/src/config.ts', 'frontend/vite.config.ts', 'frontend/scripts/a.ts', 'docs/パズル/導入調査/a.ts', 'frontend/src/index.css']) assert.equal(scope(name), false, name);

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
  write('frontend/src/router.ts', '// 生成物\nexport const route = 1;\n');
  write('frontend/src/config.ts', '// 設定\nexport const config = 1;\n');
  write('frontend/src/generated-example.ts', '// @generated\n// 説明\nexport const generated = 1;\n');
  git('add', '.');
  git('-c', 'user.name=Cleanup test', '-c', 'user.email=test@example.invalid', 'commit', '-qm', 'baseline');
  const base = git('rev-parse', 'HEAD');
  function run(mode, ...args) {
    return spawnSync(process.execPath, [path.join(__dirname, 'comment-cleanup.cjs'), mode, '--base', base, '--root', root, '--typescript', tsPath, ...args], { encoding: 'utf8' });
  }
  function succeeds(result) { assert.equal(result.status, 0, result.stderr); }
  function fails(result, expected) { assert.notEqual(result.status, 0); assert.match(result.stderr, expected); }
  succeeds(run('strip'));
  assert.equal(git('status', '--porcelain'), '');
  fails(run('verify'), /削除漏れ/);
  succeeds(run('strip', '--apply'));
  succeeds(run('verify'));
  const actual = fs.readFileSync(path.join(root, sourcePath), 'utf8');
  assert.equal(actual, plan.output);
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
