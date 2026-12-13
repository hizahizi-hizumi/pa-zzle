'use strict';

const ledgerDirectory = 'docs/メモ/コメント規約棚卸し/';
const ledgerHeader = 'work_id,group,first_file,last_file,file_count,initial_candidate_count,status,notes';
const recordHeader = 'record_type,path,line,column,candidate_id,verdict,reason_and_action';

function parseCsv(text, header) {
  const rows = [];
  let row = [], field = '', state = 'start';
  function endField() { row.push(field); field = ''; state = 'start'; }
  function endRow() { endField(); rows.push(row); row = []; }
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (state === 'quoted') {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else state = 'closed';
      } else field += c;
    } else if (c === ',') endField();
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      endRow();
    } else if (state === 'closed') throw new Error('CSVの引用符の後に不正な文字があります');
    else if (c === '"') {
      if (state !== 'start') throw new Error('CSVの引用符が不正です');
      state = 'quoted';
    } else { field += c; state = 'plain'; }
  }
  if (state === 'quoted') throw new Error('CSVの引用符が閉じていません');
  if (row.length || state !== 'start') endRow();
  const keys = header.split(',');
  if (JSON.stringify(rows.shift()) !== JSON.stringify(keys)) throw new Error('CSVのヘッダーが不一致です');
  return rows.map(values => {
    if (values.length !== keys.length) throw new Error('CSVの列数が不一致です');
    return Object.fromEntries(keys.map((key, i) => [key, values[i]]));
  });
}

function readLedger(read, filenames) {
  const slots = parseCsv(read(ledgerDirectory + '台帳.csv'), ledgerHeader);
  const ids = slots.map(row => row.work_id);
  if (!ids.length || new Set(ids).size !== ids.length || ids.some(id => !/^\d{2}-\d{2}$/.test(id))) throw new Error('台帳の担当枠が不正です');
  const actual = filenames.filter(name => name.startsWith(ledgerDirectory) && /^\d{2}-\d{2}\.csv$/.test(name.slice(ledgerDirectory.length)));
  if (actual.length !== ids.length || ids.some(id => !actual.includes(ledgerDirectory + id + '.csv'))) throw new Error('台帳と担当枠CSVの集合が不一致です');
  const byPath = new Map();
  for (const id of ids) {
    for (const record of parseCsv(read(ledgerDirectory + id + '.csv'), recordHeader)) {
      if (!['comment', 'file'].includes(record.record_type) || !record.path || !record.verdict) throw new Error(`不正な台帳レコード: ${id}`);
      const records = byPath.get(record.path) ?? [];
      records.push({ ...record, work_id: id });
      byPath.set(record.path, records);
    }
  }
  return byPath;
}

function selectComments(comments, records, baselineMatches) {
  const coordinate = c => `${c.line}:${c.column}`;
  const known = new Set(comments.map(coordinate));
  const byCoordinate = new Map();
  const unmatched = [];
  for (const record of records) {
    if (record.record_type === 'file') {
      continue;
    }
    const key = coordinate(record);
    if (!/^[1-9]\d*$/.test(record.line) || !/^[1-9]\d*$/.test(record.column) || !known.has(key)) {
      unmatched.push(record);
      continue;
    }
    const matches = byCoordinate.get(key) ?? [];
    matches.push(record);
    byCoordinate.set(key, matches);
  }
  const decisions = comments.map(comment => {
    const matches = byCoordinate.get(coordinate(comment)) ?? [];
    const verdicts = new Set(matches.map(record => record.verdict));
    let reason;
    if (comment.protected) reason = 'protected';
    else if (!baselineMatches) reason = 'audit-base-mismatch';
    else if (!matches.length) reason = 'unrecorded';
    else if (verdicts.size !== 1) reason = 'ambiguous-ledger-coordinate';
    else if (verdicts.has('違反')) reason = 'delete';
    else if (verdicts.has('適合') || verdicts.has('対象外')) reason = 'keep';
    else reason = 'manual';
    return { line: comment.line, column: comment.column, reason, records: matches, protection: comment.protected };
  });
  return { decisions, unmatched };
}

module.exports = { ledgerDirectory, parseCsv, readLedger, selectComments };
