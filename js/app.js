{
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm = s => String(s).replace(/\s+/g, '').toLowerCase();
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const clone = o => JSON.parse(JSON.stringify(o));
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); };
const KINDS = {req:['要件定義','var(--br)'], prog:['進捗','var(--mag)'], design:['設計','var(--seaD)'], memo:['メモ','var(--mute)']};
const KEYS = ['req','tasks','dec','iss'];
const EMPTY = () => ({req:[],tasks:[],dec:[],iss:[]});
const LS = 'claude-matome-v2';

let S = {projects: {}, entries: {}};
let db = null, sample = null, mode = 'loading', readOnly = false, open = null, cur = null;
const got = {projects: false, entries: false};
try { cur = localStorage.getItem('cm-cur'); } catch (e) {}

const projList = () => Object.values(S.projects).sort((a, b) => String(a.created || '').localeCompare(String(b.created || '')));
const P = () => { const l = projList(); return l.find(p => p.id === cur) || l[0]; };
const entriesOf = p => Object.values(S.entries).filter(e => e.project === p.id).sort((a, b) => (String(a.date) + String(a.created || '')).localeCompare(String(b.date) + String(b.created || '')));
const items = x => (Array.isArray(x) ? x : []).map(o => typeof o === 'string' ? {t: o, done: false} : {t: String(o && o.t || ''), done: !!(o && o.done)}).filter(o => o.t);

function agg(p) {
  const out = EMPTY(), seen = {}, st = p.status || {};
  for (const src of [...entriesOf(p), p.manual || {}]) for (const k of KEYS) for (const it of items(src[k])) {
    const key = k + ':' + norm(it.t);
    if (seen[key]) { seen[key].done = it.done; continue; }
    seen[key] = {t: it.t, done: it.done}; out[k].push(seen[key]);
  }
  for (const k of ['tasks', 'iss']) for (const o of out[k]) { const v = st[k + ':' + norm(o.t)]; if (typeof v === 'boolean') o.done = v; }
  return out;
}

/* ---------- storage ---------- */
const queue = {};
function setSave(t) { $('save').textContent = t; }
function write(col, id, data) {
  if (mode === 'local') {
    if (data) S[col][id] = {id, ...data}; else delete S[col][id];
    try { localStorage.setItem(LS, JSON.stringify(S)); setSave('このブラウザに保存しました'); } catch (e) { setSave('保存できませんでした'); }
    render(); return Promise.resolve();
  }
  if (!db || readOnly) return Promise.resolve();
  const path = col + '/' + id;
  setSave('保存中…');
  return queue[path] = (queue[path] || Promise.resolve()).then(() => data ? db.doc(path).set(data) : db.doc(path).delete()).then(() => setSave('保存しました'), e => {
    if (e && e.code === 'invalid_argument') { readOnly = true; setSave('閲覧専用のため保存できません'); render(); }
    else if (e && e.code === 'quota_exceeded') setSave('保存容量がいっぱいです。古い取り込みを削除してください');
    else setSave('保存できませんでした。もう一度お試しください');
  });
}
const strip = o => { const c = clone(o); delete c.id; return c; };
const putProject = p => write('projects', p.id, strip(p));
const putEntry = e => write('entries', e.id, strip(e));

/* ---------- render ---------- */
function listHTML(arr, k) {
  if (!arr.length) return '<li class="empty">まだありません</li>';
  const chk = k === 'tasks' || k === 'iss';
  return arr.map(o => `<li class="${chk && o.done ? 'done' : ''}">${chk ? `<input type="checkbox" class="chk" data-k="${k}" data-t="${esc(o.t)}" ${o.done ? 'checked' : ''} aria-label="完了">` : ''}<span>${esc(o.t)}</span></li>`).join('');
}

function md(raw) {
  const out = []; let inList = false, inCode = false, code = [];
  const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>');
  for (const line of String(raw || '').split('\n')) {
    if (/^```/.test(line)) { if (inCode) { out.push('<pre><code>' + esc(code.join('\n')) + '</code></pre>'); code = []; } inCode = !inCode; continue; }
    if (inCode) { code.push(line); continue; }
    const li = line.match(/^\s*(?:[-*・]|\d+[.)])\s+(.*)/);
    if (li) { if (!inList) { out.push('<ul>'); inList = true; } out.push('<li>' + inline(li[1].replace(/^\[( |x|X)\]\s*/, m => /x/i.test(m) ? '☑ ' : '☐ ')) + '</li>'); continue; }
    if (inList) { out.push('</ul>'); inList = false; }
    const h = line.match(/^(#{1,6})\s+(.*)/);
    if (h) { const n = h[1].length < 3 ? 3 : 4; out.push(`<h${n}>${inline(h[2])}</h${n}>`); }
    else if (line.trim()) out.push('<p>' + inline(line) + '</p>');
  }
  if (inList) out.push('</ul>'); if (inCode) out.push('<pre><code>' + esc(code.join('\n')) + '</code></pre>');
  return out.join('');
}

function render() {
  const list = projList(), p = P();
  $('tabs').innerHTML = list.map(x => `<button class="tab" data-id="${esc(x.id)}" aria-current="${!!p && x.id === p.id}">${esc(x.name || '無題')}</button>`).join('');
  const has = !!p;
  $('main').hidden = !has; $('foot').hidden = !has;
  $('aiWrap').hidden = !sample;
  if (!has) {
    $('pname').value = ''; $('pname').placeholder = mode === 'loading' ? '読み込み中…' : 'プロジェクトがありません';
    $('pmeta').textContent = mode === 'loading' ? '' : '右上の「＋ プロジェクト」から作成してください。';
    $('pct').innerHTML = ''; $('counts').innerHTML = ''; $('fill').style.width = '0';
    return;
  }
  if (document.activeElement !== $('pname')) $('pname').value = p.name || '';
  if (document.activeElement !== $('pgoal')) $('pgoal').value = p.goal || '';
  const es = entriesOf(p);
  $('pmeta').textContent = es.length ? `取り込み ${es.length} 件・最終更新 ${es[es.length - 1].date}` : 'まだ取り込みがありません。右の欄にClaudeの出力を貼り付けるか、チャットで「まとめ帳に記録して」と頼んでください。';
  const a = agg(p), done = a.tasks.filter(t => t.done).length, tot = a.tasks.length, pct = tot ? Math.round(done / tot * 100) : 0;
  const openIss = a.iss.filter(i => !i.done).length;
  $('pct').innerHTML = `${pct}%<small>タスク完了</small>`;
  $('fill').style.width = pct + '%';
  $('counts').innerHTML = `<span><b>${done}/${tot}</b>タスク</span><span><b>${a.req.length}</b>要件</span><span><b>${a.dec.length}</b>決定</span><span><b>${openIss}</b>未解決の課題</span>`;
  $('lReq').innerHTML = listHTML(a.req, 'req'); $('nReq').textContent = a.req.length;
  $('lTasks').innerHTML = listHTML(a.tasks, 'tasks'); $('nTasks').textContent = `${done}/${tot}`;
  $('lIss').innerHTML = listHTML(a.iss, 'iss'); $('nIss').textContent = `${openIss} 件未解決`;
  $('lDec').innerHTML = listHTML(a.dec, 'dec'); $('nDec').textContent = a.dec.length;
  const rev = [...es].reverse();
  $('nTl').textContent = es.length + ' 件';
  $('tl').innerHTML = rev.length ? rev.map(e => { const k = KINDS[e.kind] || KINDS.memo; return `<li style="--k:${k[1]}">
    <button class="tlh" data-e="${esc(e.id)}" aria-expanded="${open === e.id}"><span class="date">${esc(e.date)}</span><span class="kind">${k[0]}</span><span class="tlt">${esc(e.title)}</span>${e.via === 'chat' ? '<span class="date">チャットから</span>' : ''}</button>
    <p class="sum">${esc(e.summary)}</p>
    ${open === e.id ? `<div class="raw">${md(e.raw)}<div class="row"><button class="btn sm" data-del="${esc(e.id)}">この取り込みを削除</button></div></div>` : ''}</li>`; }).join('') : '<li class="empty">取り込んだ出力がここに時系列で並びます</li>';
  $('sampleNote').hidden = !p.sample;
  for (const el of document.querySelectorAll('main button, main input, main textarea, main select, #addProj, #pname, #pgoal, #restore, #delProj')) el.disabled = readOnly;
}

/* ---------- parsing ---------- */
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

/* ---------- actions ---------- */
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
  open = e.id; $('raw').value = '';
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
  const tab = ev.target.closest('.tab'); if (tab) { cur = tab.dataset.id; try { localStorage.setItem('cm-cur', cur); } catch (e) {} open = null; $('status').textContent = ''; render(); return; }
  const h = ev.target.closest('.tlh'); if (h) { open = open === h.dataset.e ? null : h.dataset.e; render(); return; }
  const d = ev.target.closest('[data-del]'); if (d) { open = null; write('entries', d.dataset.del, null); }
});
$('pname').addEventListener('change', () => { const p = clone(P()); p.name = $('pname').value.trim() || '無題'; putProject(p); });
$('pgoal').addEventListener('change', () => { const p = clone(P()); p.goal = $('pgoal').value.trim(); putProject(p); });
$('addProj').addEventListener('click', async () => {
  const p = {id: uid(), name: '新しいプロジェクト', goal: '', created: new Date().toISOString(), manual: EMPTY(), status: {}};
  cur = p.id; try { localStorage.setItem('cm-cur', cur); } catch (e) {}
  await putProject(p); render(); $('pname').focus(); $('pname').select();
});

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

/* ---------- boot ---------- */
function startLocal() {
  mode = 'local';
  try { const v = JSON.parse(localStorage.getItem(LS) || 'null'); if (v && v.projects) S = v; } catch (e) {}
  setSave('このブラウザに保存されます（Claudeとは同期しません）');
  render();
}
function startDb(d) {
  db = d; mode = 'loading'; setSave('読み込み中…');
  const timer = setTimeout(() => { if (!(got.projects && got.entries)) setSave('データに接続できません。通信状況を確認してください'); }, 10000);
  const fail = e => { clearTimeout(timer); setSave(e && e.code === 'revoked' ? '' : '読み込めませんでした。ページを開き直してください'); };
  const sub = col => db.collection(col).onSnapshot(snap => {
    const m = {}; for (const doc of snap.docs) m[doc.id] = {id: doc.id, ...doc.data()};
    S[col] = m;
    if (!snap.metadata.fromCache && !got[col]) { got[col] = true; if (got.projects && got.entries) { clearTimeout(timer); mode = 'db'; setSave('Claudeと同期中'); } }
    render();
  }, fail);
  sub('projects'); sub('entries');
}

render();
if (window.claude && typeof claude.use === 'function') {
  claude.use('db').then(d => d ? startDb(d) : startLocal(), startLocal);
  claude.use('sample').then(s => { sample = s; render(); }, () => {});
} else startLocal();
}
