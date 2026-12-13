'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { createHash, randomUUID } = require('node:crypto');
const { readLedger, selectComments } = require('./ledger.cjs');

const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
const usage = 'node comment-cleanup.cjs <strip|verify> --base <40桁のコミットSHA> --audit-base <棚卸し基準SHA> [--apply] [--json] [--root <path>] --typescript <TypeScript 5.8.3 package path>';

function options(argv) {
  const [mode, ...rest] = argv;
  if (!['strip', 'verify'].includes(mode)) throw new Error(usage);
  const result = { mode, root: process.cwd(), apply: false, json: false };
  const seen = new Set();
  for (let i = 0; i < rest.length; i++) {
    const arg = rest[i];
    if (seen.has(arg)) throw new Error(`重複した引数: ${arg}`);
    seen.add(arg);
    if (arg === '--apply') result.apply = true;
    else if (arg === '--json') result.json = true;
    else if (['--root', '--base', '--audit-base', '--typescript'].includes(arg)) {
      const value = rest[++i];
      if (!value || value.startsWith('--')) throw new Error(`値がありません: ${arg}`);
      result[arg.slice(2)] = value;
    } else throw new Error(`不明な引数: ${arg}`);
  }
  if (!/^[a-f0-9]{40}$/i.test(result.base ?? '')) throw new Error('--base に完全なコミットSHAが必要です');
  if (!/^[a-f0-9]{40}$/i.test(result['audit-base'] ?? '')) throw new Error('--audit-base に完全な棚卸し基準コミットSHAが必要です');
  if (!result.typescript) throw new Error('--typescript に TypeScript 5.8.3 のパッケージパスを指定してください');
  if (mode === 'verify' && result.apply) throw new Error('verify は読み取り専用です');
  result.root = fs.realpathSync(result.root);
  return result;
}

function git(root, args, input) {
  return execFileSync('git', args, { cwd: root, maxBuffer: 128 * 1024 * 1024, input, stdio: [input === undefined ? 'ignore' : 'pipe', 'pipe', 'pipe'] });
}

function decode(buffer) { return decoder.decode(buffer); }
function digest(buffer) { return createHash('sha256').update(buffer).digest('hex'); }
function lines(buffer) { return decode(buffer).split('\0').filter(Boolean); }

function scope(relative) {
  if (!relative.startsWith('frontend/src/') || !/\.tsx?$/.test(relative)) return false;
  if (relative.startsWith('frontend/src/components/ui/')) return false;
  if (relative === 'frontend/src/router.ts') return false;
  if (/(?:^|\/)(?:config|configs|configuration|generated|vendor|third-party|research|調査コード)(?:\/|$)/i.test(relative)) return false;
  return !/(?:\.d\.ts|\.gen\.tsx?|\.generated\.tsx?|(?:^|[./-])config\.tsx?|(?:^|\/)vite-env\.d\.ts)$/i.test(relative);
}

function isGenerated(source) {
  return /^(?:\uFEFF)?\s*(?:\/\/[^\r\n]*|\/\*[\s\S]*?\*\/)/.test(source) &&
    /(?:@generated\b|auto[- ]generated\b|generated\s+by\b|do not edit\b|changes to this file will be overridden|自動生成(?:された|ファイル))/i.test(source.slice(0, 1500));
}

function protectReason(raw) {
  if (/^\/\/\//.test(raw)) return 'triple-slash';
  if (/^\/\*\s*glsl\s*\*\/$/i.test(raw)) return 'shader-language-marker';
  if (/^\/\*!|(?:\b(?:copyright|license|licence|SPDX|all rights reserved)\b|著作権|ライセンス)/i.test(raw)) return 'license';
  if (/(?:\b(?:security|vulnerability|XSS|CSRF|CSP|SSRF|sanitiz\w*|injection)\b|セキュリティ|脆弱性|攻撃|無害化|認証|認可)/i.test(raw)) return 'security-marker';
  if (/(?:\b(?:eslint|biome|prettier|rome|tslint|stylelint|istanbul|c8|v8|deno|oxlint|jslint|jsHint)[- :](?:ignore|disable|enable|lint|check)|\b(?:noinspection|sourceMappingURL|sourceURL|webpack\w*|vite-ignore|rollup\w*|esbuild\w*|fallthrough|fall through|lint-ignore)\b|[#@]\s*__\w+__|[#@]\s*(?:region|endregion)\b)/i.test(raw)) return 'tool-directive';
  const proseTags = new Set(['param','arg','argument','returns','return','example','see','remarks','description','summary','throws','exception','author','since','version','link','linkplain','linkcode','theme','container']);
  for (const match of raw.matchAll(/@([A-Za-z][\w-]*)\b/g)) {
    if (!proseTags.has(match[1].toLowerCase())) return 'at-directive-or-metadata';
  }
  return null;
}

function analyze(ts, relative, source) {
  const sf = ts.createSourceFile(relative, source, ts.ScriptTarget.Latest, true,
    relative.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  if (sf.parseDiagnostics.length) {
    const d = sf.parseDiagnostics[0];
    const loc = sf.getLineAndCharacterOfPosition(d.start ?? 0);
    throw new Error(`${relative}:${loc.line + 1}:${loc.character + 1}: ${ts.flattenDiagnosticMessageText(d.messageText, '\n')}`);
  }
  const comments = [];
  const fingerprint = createHash('sha256');
  let cursor = 0;
  function scanGap(end) {
    if (end < cursor) throw new Error(`${relative}: token範囲が重複しています ${cursor} > ${end}`);
    if (end === cursor) return;
    const scanner = ts.createScanner(ts.ScriptTarget.Latest, false, ts.LanguageVariant.Standard, source.slice(cursor, end));
    for (let kind = scanner.scan(); kind !== ts.SyntaxKind.EndOfFileToken; kind = scanner.scan()) {
      const start = cursor + scanner.getTokenPos();
      const finish = cursor + scanner.getTextPos();
      if (kind === ts.SyntaxKind.SingleLineCommentTrivia || kind === ts.SyntaxKind.MultiLineCommentTrivia) {
        const raw = source.slice(start, finish);
        const loc = sf.getLineAndCharacterOfPosition(start);
        comments.push({ start, end: finish, line: loc.line + 1, column: loc.character + 1, raw, protected: protectReason(raw) });
      } else if (![ts.SyntaxKind.WhitespaceTrivia, ts.SyntaxKind.NewLineTrivia, ts.SyntaxKind.ShebangTrivia].includes(kind)) {
        throw new Error(`${relative}: token間に未解釈の構文 ${ts.SyntaxKind[kind]} (${start})`);
      } else if (kind === ts.SyntaxKind.ShebangTrivia) {
        fingerprint.update(JSON.stringify(['shebang', source.slice(start, finish)]));
      }
    }
    cursor = end;
  }
  function visit(node) {
    if (node.kind === ts.SyntaxKind.JSDocComment) return;
    const children = node.getChildren(sf).filter(child => child.kind !== ts.SyntaxKind.JSDocComment);
    fingerprint.update(JSON.stringify(['open', node.kind]));
    if (children.length) {
      for (const child of children) visit(child);
    } else if (node.kind !== ts.SyntaxKind.SyntaxList && node.kind !== ts.SyntaxKind.EndOfFileToken) {
      const start = node.kind === ts.SyntaxKind.JsxText || node.kind === ts.SyntaxKind.JsxTextAllWhiteSpaces
        ? node.pos : node.getStart(sf, false);
      if (node.end > start) {
        scanGap(start);
        fingerprint.update(JSON.stringify(['token', source.slice(start, node.end)]));
        cursor = node.end;
      }
    }
    fingerprint.update(']');
  }
  visit(sf);
  scanGap(source.length);
  return { fingerprint: fingerprint.digest('hex'), comments };
}

function stripSource(ts, relative, source, records, baselineMatches) {
  const before = analyze(ts, relative, source);
  const { decisions, unmatched } = selectComments(before.comments, records, baselineMatches);
  const selected = new Set(decisions.filter(d => d.reason === 'delete').map(d => `${d.line}:${d.column}`));
  const shouldDelete = c => selected.has(`${c.line}:${c.column}`);
  const edits = [];
  const preserveLines = before.comments.some(c => c.protected);
  for (const c of before.comments) {
    if (!shouldDelete(c)) continue;
    const lineStart = Math.max(source.lastIndexOf('\n', c.start - 1), source.lastIndexOf('\r', c.start - 1), source.lastIndexOf('\u2028', c.start - 1), source.lastIndexOf('\u2029', c.start - 1)) + 1;
    const after = source.slice(c.end).match(/^[ \t]*(?:\r\n|\n|\r|\u2028|\u2029|$)/);
    if (/^[ \t]*$/.test(source.slice(lineStart, c.start)) && after) {
      const end = c.end + after[0].length;
      const replacement = preserveLines ? (source.slice(lineStart, end).match(/\r\n|\n|\r|\u2028|\u2029/g)?.join('') ?? '') : '';
      edits.push({ start: lineStart, end, replacement });
    } else {
      const newlines = c.raw.match(/\r\n|\n|\r|\u2028|\u2029/g)?.join('') ?? '';
      const start = c.raw.startsWith('//') ? c.start - (source.slice(lineStart, c.start).match(/[ \t]*$/)?.[0].length ?? 0) : c.start;
      edits.push({ start, end: c.end, replacement: newlines || (c.raw.startsWith('//') ? '' : ' ') });
    }
  }
  let output = '', cursor = 0;
  for (const edit of edits) {
    if (edit.start < cursor) throw new Error(`${relative}: 削除範囲の重複`);
    output += source.slice(cursor, edit.start) + edit.replacement;
    cursor = edit.end;
  }
  output += source.slice(cursor);
  const after = analyze(ts, relative, output);
  if (before.fingerprint !== after.fingerprint) throw new Error(`${relative}: コメントを除いた構文木・トークンが変化しました`);
  const kept = before.comments.filter(c => !shouldDelete(c));
  if (JSON.stringify(kept.map(c => c.raw)) !== JSON.stringify(after.comments.map(c => c.raw))) throw new Error(`${relative}: 維持対象または削除対象の照合に失敗しました`);
  let keptIndex = 0;
  for (const decision of decisions) {
    if (decision.reason === 'delete') continue;
    const current = after.comments[keptIndex++];
    decision.currentLine = current.line;
    decision.currentColumn = current.column;
  }
  return { output, removed: before.comments.length - kept.length, kept, decisions, unmatched, fingerprint: before.fingerprint };
}

function readRegular(root, relative) {
  const absolute = path.resolve(root, relative);
  if (!absolute.startsWith(root + path.sep) || fs.realpathSync(absolute) !== absolute || !fs.lstatSync(absolute).isFile()) throw new Error(`通常ファイルではありません: ${relative}`);
  return fs.readFileSync(absolute);
}

function replaceRegular(root, relative, expectedBefore, replacement) {
  const absolute = path.join(root, relative);
  const temporary = path.join(path.dirname(absolute), `.comment-cleanup-${randomUUID()}.tmp`);
  let fd;
  try {
    if (!readRegular(root, relative).equals(expectedBefore)) throw new Error(`書き込み直前にファイルが変化しました: ${relative}`);
    const mode = fs.statSync(absolute).mode & 0o777;
    fd = fs.openSync(temporary, 'wx', mode);
    fs.fchmodSync(fd, mode);
    fs.writeFileSync(fd, replacement);
    fs.closeSync(fd);
    fd = undefined;
    if (!readRegular(root, relative).equals(expectedBefore)) throw new Error(`書き込み直前にファイルが変化しました: ${relative}`);
    fs.renameSync(temporary, absolute);
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
    if (fs.existsSync(temporary)) fs.unlinkSync(temporary);
  }
}

function treeEntries(root, base) {
  return lines(git(root, ['ls-tree', '-r', '-z', '--full-tree', base])).map(item => {
    const at = item.indexOf('\t');
    const [mode, type, oid] = item.slice(0, at).split(' ');
    return { mode, type, oid, relative: item.slice(at + 1) };
  });
}

function readBlobs(root, entries) {
  const ids = [...new Set(entries.map(entry => entry.oid))];
  const response = git(root, ['cat-file', '--batch'], ids.join('\n') + '\n');
  const blobs = new Map();
  let offset = 0;
  for (const oid of ids) {
    const newline = response.indexOf(10, offset);
    if (newline < 0) throw new Error(`Git blob header missing: ${oid}`);
    const [actual, type, length] = response.subarray(offset, newline).toString('ascii').split(' ');
    const size = Number(length);
    const start = newline + 1;
    const end = start + size;
    if (actual !== oid || type !== 'blob' || !Number.isSafeInteger(size) || size < 0 || end >= response.length || response[end] !== 10) throw new Error(`Git blob response mismatch: ${oid}`);
    blobs.set(oid, response.subarray(start, end));
    offset = end + 1;
  }
  if (offset !== response.length) throw new Error('Unexpected trailing Git blob data');
  return blobs;
}

function main() {
  const opt = options(process.argv.slice(2));
  const root = opt.root;
  if (fs.realpathSync(decode(git(root, ['rev-parse', '--show-toplevel'])).trim()) !== root) throw new Error('--root はリポジトリのルートを指定してください');
  const base = decode(git(root, ['rev-parse', '--verify', `${opt.base}^{commit}`])).trim();
  if (base.toLowerCase() !== opt.base.toLowerCase()) throw new Error('基準SHAがコミットではありません');
  const auditBase = decode(git(root, ['rev-parse', '--verify', `${opt['audit-base']}^{commit}`])).trim();
  if (auditBase.toLowerCase() !== opt['audit-base'].toLowerCase()) throw new Error('棚卸し基準SHAがコミットではありません');
  const head = decode(git(root, ['rev-parse', 'HEAD'])).trim();
  if (opt.mode === 'strip' && head !== base) throw new Error('strip は削除直前のHEADを --base に指定してください');
  if (opt.mode === 'strip' && git(root, ['status', '--porcelain=v1', '-z', '--untracked-files=all']).length) throw new Error('作業ツリーがクリーンではありません。スクリプトはリポジトリ外に置いてください');
  if (opt.mode === 'verify' && git(root, ['ls-files', '--others', '--exclude-standard', '-z']).length) throw new Error('未追跡ファイルがあります');
  const ts = require(path.resolve(opt.typescript));
  if (ts.version !== '5.8.3' || typeof ts.createSourceFile !== 'function' || typeof ts.createScanner !== 'function') throw new Error('検証済みの構文解析器 TypeScript 5.8.3 が必要です');
  const entries = treeEntries(root, base);
  const auditBlobs = new Map(treeEntries(root, auditBase).map(e => [e.relative, e.oid]));
  const ledger = readLedger(relative => decode(git(root, ['show', `${base}:${relative}`])), entries.map(e => e.relative));
  const selected = entries.filter(e => scope(e.relative));
  if (!selected.length) throw new Error('自動処理対象がありません');
  const selectedPaths = new Set(selected.map(e => e.relative));
  const result = { mode: opt.mode, apply: opt.apply, base, auditBase, head, typescript: ts.version, files: [], excluded: [], outOfScope: [...ledger].filter(([relative]) => !selectedPaths.has(relative)).flatMap(([, records]) => records.filter(r => ['違反', '一部違反', '要追加確認', '未確認'].includes(r.verdict))), removed: 0, retained: 0, protected: 0, pending: 0, checked: 0, changed: 0 };
  for (const entry of selected) if (entry.type !== 'blob' || !['100644', '100755'].includes(entry.mode)) throw new Error(`対象に通常ファイル以外が含まれます: ${entry.relative}`);
  const blobs = readBlobs(root, selected);
  const plans = [];
  const expectedChanges = new Set();
  for (const entry of selected) {
    const baseline = blobs.get(entry.oid);
    const original = decode(baseline);
    const records = ledger.get(entry.relative) ?? [];
    if (isGenerated(original)) { result.excluded.push({ path: entry.relative, reason: 'generated-header', records }); continue; }
    const current = readRegular(root, entry.relative);
    if (opt.mode === 'strip' && !current.equals(baseline)) throw new Error(`基準コミットと本文が一致しません: ${entry.relative}`);
    const plan = stripSource(ts, entry.relative, original, records, auditBlobs.get(entry.relative) === entry.oid);
    const expected = Buffer.from(plan.output, 'utf8');
    if (opt.mode === 'verify') {
      const actual = analyze(ts, entry.relative, decode(current));
      if (actual.fingerprint !== plan.fingerprint) throw new Error(`構文木・トークン不一致: ${entry.relative}`);
      if (!current.equals(expected)) throw new Error(`削除以外の変更または削除漏れ: ${entry.relative}`);
    }
    result.checked++;
    result.removed += plan.removed;
    result.retained += plan.kept.length;
    result.protected += plan.kept.filter(c => c.protected).length;
    result.pending += plan.decisions.filter(d => !['delete', 'keep'].includes(d.reason)).length;
    if (!baseline.equals(expected)) {
      result.changed++;
      expectedChanges.add(entry.relative);
      plans.push({ relative: entry.relative, baseline, expected });
    }
    if (plan.decisions.length || plan.unmatched.length) result.files.push({ path: entry.relative, removed: plan.removed, beforeSha256: digest(baseline), afterSha256: digest(expected), decisions: plan.decisions, unmatched: plan.unmatched });
  }
  if (opt.mode === 'verify') {
    const changes = new Set(lines(git(root, ['diff', '--name-only', '--no-renames', '-z', base, '--'])));
    if (changes.size !== expectedChanges.size || [...changes].some(p => !expectedChanges.has(p))) throw new Error(`変更ファイル集合が一致しません: ${[...changes].filter(p => !expectedChanges.has(p)).join(', ')}`);
    const summary = decode(git(root, ['diff', '--summary', '--no-renames', base, '--']));
    if (summary.trim()) throw new Error(`追加・削除・モード変更があります: ${summary}`);
  }
  if (opt.mode === 'strip' && opt.apply) {
    for (const plan of plans) if (!readRegular(root, plan.relative).equals(plan.baseline)) throw new Error(`事前確認後にファイルが変化しました: ${plan.relative}`);
    if (decode(git(root, ['rev-parse', 'HEAD'])).trim() !== base || git(root, ['status', '--porcelain=v1', '-z', '--untracked-files=all']).length) throw new Error('書き込み直前にリポジトリ状態が変化しました');
    const written = [];
    try {
      for (const plan of plans) {
        if (!readRegular(root, plan.relative).equals(plan.baseline)) throw new Error(`書き込み直前にファイルが変化しました: ${plan.relative}`);
        replaceRegular(root, plan.relative, plan.baseline, plan.expected);
        written.push(plan);
      }
    } catch (error) {
      for (const plan of written.reverse()) {
        if (readRegular(root, plan.relative).equals(plan.expected)) replaceRegular(root, plan.relative, plan.expected, plan.baseline);
      }
      throw error;
    }
  }
  if (opt.json) console.log(JSON.stringify(result, null, 2));
  else {
    console.log(`${opt.mode === 'verify' ? '検証成功' : opt.apply ? '削除完了' : 'dry-run（未変更）'}: ${result.checked}ファイル確認、${result.changed}ファイル変更対象、${result.removed}件削除対象、${result.retained}件維持（保護${result.protected}件、要確認${result.pending}件）、生成物除外${result.excluded.length}ファイル`);
    console.log(`基準: ${base} / TypeScript: ${ts.version}`);
    console.log('ファイル別の判定・新旧座標・処置欄・対象外記録は --json で出力できます。');
  }
}

module.exports = { analyze, stripSource, scope, protectReason };
if (require.main === module) {
  try { main(); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
