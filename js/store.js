/* 保存: データベース/ブラウザへの書き込みと読み込み開始 */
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
