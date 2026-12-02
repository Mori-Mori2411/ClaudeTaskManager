/* 共通: 小さな道具・定数・画面の状態・項目の集計 */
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
let db = null, sample = null, mode = 'loading', readOnly = false, openId = null, cur = null;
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
