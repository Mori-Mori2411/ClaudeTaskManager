/* 取り込み: Claudeの出力を要件・タスク・決定・課題に振り分ける */
function classify(h) {
  if (/要件|機能|仕様|requirement|feature|スコープ|ユーザーストーリー/i.test(h)) return 'req';
  if (/決定|方針|decision|合意|採用/i.test(h)) return 'dec';
  if (/課題|リスク|懸念|問題|issue|risk|未決|確認事項|質問/i.test(h)) return 'iss';
  if (/完了|done|済/i.test(h)) return 'done';
  if (/todo|タスク|次|残り|予定|next|やること|ステップ|手順/i.test(h)) return 'tasks';
  return '';
}
function parseLocal(raw, kind) {
  const r = EMPTY(); let sec = '', title = '', para = '';
  for (const line of raw.split('\n')) {
    const h = line.match(/^\s*#{1,6}\s+(.*)/) || line.match(/^\s*\*\*(.+?)\*\*\s*[:：]?\s*$/);
    if (h) { if (!title) title = h[1]; sec = classify(h[1]); continue; }
    const cb = line.match(/^\s*[-*]\s+\[( |x|X)\]\s+(.*)/);
    if (cb) { r.tasks.push({t: cb[2].trim(), done: /x/i.test(cb[1])}); continue; }
    const b = line.match(/^\s*(?:[-*・]|\d+[.)])\s+(.*)/);
    if (b) { const t = b[1].replace(/\*\*/g, '').trim(); if (!t) continue;
      if (sec === 'done') r.tasks.push({t, done: true}); else if (sec === 'tasks') r.tasks.push({t, done: false}); else if (sec) r[sec].push({t, done: false});
      continue; }
    if (!para && line.trim() && !/^[|>`]/.test(line.trim())) para = line.trim();
  }
  if (kind === 'auto') kind = /進捗|完了しました|実装しました|進めました/.test(raw) ? 'prog' : r.req.length > r.tasks.length ? 'req' : /設計|アーキテクチャ|構成|スキーマ|API|DB/.test(raw) ? 'design' : r.tasks.length ? 'prog' : 'memo';
  return {kind, title: (title || para || '取り込み').slice(0, 40), summary: para.slice(0, 120), ...r};
}
async function parseAI(raw, kind, p) {
  const a = agg(p);
  const prompt = `あなたはプロダクト開発の記録係です。以下はClaudeとの会話で出力されたテキストです。内容を整理し、JSONオブジェクトだけを返してください（説明文やコードフェンスは不要）。
形式: {"kind":"req|prog|design|memo","title":"20字以内の見出し","summary":"80字以内の要約","req":["機能・非機能要件"],"tasks":[{"t":"タスク","done":true}],"dec":["決定事項"],"iss":["課題・リスク・未決事項"]}
- kind: 要件定義ならreq、進捗報告ならprog、設計・構成案ならdesign、その他memo${kind !== 'auto' ? `（ユーザー指定: ${kind}）` : ''}
- 各項目は短い一文に。既存項目と同じ意味なら既存の表現をそのまま使う。
既存の要件: ${JSON.stringify(a.req.map(x => x.t))}
既存のタスク: ${JSON.stringify(a.tasks.map(x => x.t))}
テキスト:
"""
${raw.slice(0, 30000)}
"""`;
  let v;
  if (typeof sample.json === 'function') v = await sample.json(prompt, {modelTier: 'quick'});
  else { const res = await sample(prompt, {modelTier: 'quick'}); const t = res.text; v = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); }
  return {kind: KINDS[v.kind] ? v.kind : (kind === 'auto' ? 'memo' : kind), title: String(v.title || '取り込み').slice(0, 40), summary: String(v.summary || '').slice(0, 160), req: items(v.req), tasks: items(v.tasks), dec: items(v.dec), iss: items(v.iss)};
}
