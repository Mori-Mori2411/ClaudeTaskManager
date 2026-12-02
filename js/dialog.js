/* ダイアログ: Markdownコピー・バックアップ・復元・削除 */
let dlgAct = null;
function dialog(title, note, text, okLabel, act) {
  $('dlgT').textContent = title; $('dlgP').textContent = note; $('dlgTx').value = text; $('dlgOk').textContent = okLabel; dlgAct = act;
  $('ov').hidden = false; $('dlgTx').focus(); $('dlgTx').select();
}
$('dlgX').addEventListener('click', () => { $('ov').hidden = true; });
$('ov').addEventListener('click', e => { if (e.target === $('ov')) $('ov').hidden = true; });
document.addEventListener('keydown', e => { if (e.key === 'Escape') $('ov').hidden = true; });
$('dlgOk').addEventListener('click', () => dlgAct && dlgAct($('dlgTx').value));
async function copy(text, btn) {
  try { await navigator.clipboard.writeText(text); const o = btn.textContent; btn.textContent = 'コピーしました'; setTimeout(() => btn.textContent = o, 1500); return true; } catch (e) { return false; }
}
function toMd(p) {
  const a = agg(p), done = a.tasks.filter(t => t.done).length;
  const L = (arr, chk) => arr.length ? arr.map(o => chk ? `- [${o.done ? 'x' : ' '}] ${o.t}` : `- ${o.t}`).join('\n') : '- なし';
  return `# ${p.name}\n${p.goal ? `ゴール: ${p.goal}\n` : ''}更新: ${today()}\n\n## 要件\n${L(a.req)}\n\n## タスク（${done}/${a.tasks.length} 完了）\n${L(a.tasks, 1)}\n\n## 決定事項\n${L(a.dec)}\n\n## 課題・未決\n${L(a.iss, 1)}\n\n## 経緯\n${entriesOf(p).map(e => `- ${e.date} [${(KINDS[e.kind] || KINDS.memo)[0]}] ${e.title}${e.summary ? '：' + e.summary : ''}`).join('\n') || '- なし'}\n`;
}
$('copyMd').addEventListener('click', async ev => {
  const t = toMd(P());
  if (!(await copy(t, ev.currentTarget))) dialog('まとめ（Markdown）', '新しいチャットに貼ると、Claudeが現状をすぐ把握できます。', t, 'コピー', v => copy(v, $('dlgOk')));
});
$('backup').addEventListener('click', () => dialog('バックアップ', '全プロジェクトのデータです。コピーして保管してください。', JSON.stringify({projects: projList(), entries: Object.values(S.entries)}, null, 1), 'コピー', v => copy(v, $('dlgOk'))));
$('restore').addEventListener('click', () => dialog('復元', 'バックアップしたJSONを貼り付けて「復元する」を押してください。同じIDのデータは上書きされます。', '', '復元する', async v => {
  let n; try { n = JSON.parse(v); if (!Array.isArray(n.projects)) throw 0; } catch (e) { $('dlgP').textContent = '読み込めませんでした。バックアップのJSON全体を貼り付けてください。'; return; }
  $('ov').hidden = true;
  for (const p of n.projects) if (p && p.id) await putProject(p);
  for (const e of (n.entries || [])) if (e && e.id) await putEntry(e);
}));
$('delProj').addEventListener('click', () => dialog('プロジェクトを削除', `「${P().name}」と取り込み ${entriesOf(P()).length} 件を削除します。確認のためプロジェクト名を入力してください。`, '', '削除する', async v => {
  const p = P(); if (v.trim() !== p.name) { $('dlgP').textContent = 'プロジェクト名が一致しません。'; return; }
  $('ov').hidden = true;
  for (const e of entriesOf(p)) await write('entries', e.id, null);
  await write('projects', p.id, null);
}));
