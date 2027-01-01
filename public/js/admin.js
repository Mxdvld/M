const up = document.querySelector('#upload');
up?.addEventListener('change', async () => {
  const status = document.querySelector('#upload-status'), failed = [];
  for (const [i, f] of [...up.files].entries()) {
    status.textContent = `Uploading ${i + 1} of ${up.files.length}…`;
    try { const r = await fetch(up.dataset.url, { method: 'POST', body: f }); if (!r.ok) failed.push(`${f.name}: ${r.status === 401 ? 'log in again' : await r.text()}`); } catch { failed.push(`${f.name}: upload failed`); }
  }
  if (failed.length) status.textContent = failed.join(' '); else location.reload();
});
document.addEventListener('submit', (e) => { const q = e.target.dataset.confirm; if (q && !confirm(q)) e.preventDefault(); });
