/* 描画: 一覧・タイムライン・Markdown表示 */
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
    <button class="tlh" data-e="${esc(e.id)}" aria-expanded="${openId === e.id}"><span class="date">${esc(e.date)}</span><span class="kind">${k[0]}</span><span class="tlt">${esc(e.title)}</span>${e.via === 'chat' ? '<span class="date">チャットから</span>' : ''}</button>
    <p class="sum">${esc(e.summary)}</p>
    ${openId === e.id ? `<div class="raw">${md(e.raw)}<div class="row"><button class="btn sm" data-del="${esc(e.id)}">この取り込みを削除</button></div></div>` : ''}</li>`; }).join('') : '<li class="empty">取り込んだ出力がここに時系列で並びます</li>';
  $('sampleNote').hidden = !p.sample;
  for (const el of document.querySelectorAll('main button, main input, main textarea, main select, #addProj, #pname, #pgoal, #restore, #delProj')) el.disabled = readOnly;
}
