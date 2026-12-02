/* 操作: 取り込み・チェック・追加・タブ切り替え・プロジェクト編集 */
$('addBtn').addEventListener('click', async () => {
  const raw = $('raw').value.trim(); if (!raw) { $('status').textContent = 'テキストを貼り付けてください'; return; }
  const p = P(), kind = $('kind').value; let r = null, note = '';
  $('addBtn').disabled = true;
  if (sample && $('useAI').checked) {
    $('status').textContent = 'Claudeが整理しています…';
    try { r = await parseAI(raw, kind, p); }
    catch (e) { note = e && e.code === 'rate_limited' ? '混み合っているため簡易整理で追加しました' : '自動整理できなかったため簡易整理で追加しました'; }
  }
  if (!r) r = parseLocal(raw, kind);
  if (kind !== 'auto') r.kind = kind;
  const e = {id: uid(), project: p.id, date: today(), created: new Date().toISOString(), via: 'page', raw, ...r};
  openId = e.id; $('raw').value = '';
  const n = r.req.length + r.tasks.length + r.dec.length + r.iss.length;
  $('status').textContent = note || `「${r.title}」を追加（${n} 項目を抽出）`;
  $('addBtn').disabled = false;
  await putEntry(e);
});

document.addEventListener('change', ev => {
  const c = ev.target.closest('.chk'); if (!c) return;
  const p = clone(P()); p.status = p.status || {};
  p.status[c.dataset.k + ':' + norm(c.dataset.t)] = c.checked;
  putProject(p);
});
document.addEventListener('submit', ev => {
  const f = ev.target.closest('form.add'); if (!f) return; ev.preventDefault();
  const inp = f.querySelector('input'), t = inp.value.trim(); if (!t) return;
  const p = clone(P()); p.manual = Object.assign(EMPTY(), p.manual || {});
  p.manual[f.dataset.k].push({t, done: false}); inp.value = ''; putProject(p);
});
document.addEventListener('click', ev => {
  const tab = ev.target.closest('.tab'); if (tab) { cur = tab.dataset.id; try { localStorage.setItem('cm-cur', cur); } catch (e) {} openId = null; $('status').textContent = ''; render(); return; }
  const h = ev.target.closest('.tlh'); if (h) { openId = openId === h.dataset.e ? null : h.dataset.e; render(); return; }
  const d = ev.target.closest('[data-del]'); if (d) { openId = null; write('entries', d.dataset.del, null); }
});
$('pname').addEventListener('change', () => { const p = clone(P()); p.name = $('pname').value.trim() || '無題'; putProject(p); });
$('pgoal').addEventListener('change', () => { const p = clone(P()); p.goal = $('pgoal').value.trim(); putProject(p); });
$('addProj').addEventListener('click', async () => {
  const p = {id: uid(), name: '新しいプロジェクト', goal: '', created: new Date().toISOString(), manual: EMPTY(), status: {}};
  cur = p.id; try { localStorage.setItem('cm-cur', cur); } catch (e) {}
  await putProject(p); render(); $('pname').focus(); $('pname').select();
});
