/* 起動: 最初の描画とデータベース/Claudeへの接続 */
render();
if (window.claude && typeof claude.use === 'function') {
  claude.use('db').then(d => d ? startDb(d) : startLocal(), startLocal);
  claude.use('sample').then(s => { sample = s; render(); }, () => {});
} else startLocal();
