/**
 * Screen J: Live Results Management & Public Portal QR (Desktop + Mobile Cards)
 */
window.UtsavPages = window.UtsavPages || {};

window.UtsavPages['live-results'] = (function () {
  const { escapeHtml, formatDateTime, copyToClipboard } = window.UtsavHelpers;
  const { icon, statusBadge, toast } = window.UtsavUI;

  function buildPublicUrl(fest) {
    const url = new URL('live.html', window.location.href);
    url.search = '';
    url.hash = '';
    url.searchParams.set('festival', fest.publicSlug);
    return url.toString();
  }

  function render(container) {
    const fest = window.UtsavStore.getActiveFestival();
    const comps = window.UtsavStore.getCompetitions(fest.id);
    const cats = window.UtsavStore.getCategories(fest.id);
    const parts = window.UtsavStore.getParticipants(fest.id);
    const results = window.UtsavStore.getResults(fest.id);
    const published = results.filter(r => r.workflowState === 'published');
    const liveUrl = buildPublicUrl(fest);

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Live Results Portal</h1>
          <p class="page-subtitle">Public spectator QR & sanitized standings preview</p>
        </div>
        <div class="page-actions">
          <a href="${escapeHtml(liveUrl)}" target="_blank" class="btn btn-primary">${icon('external-link')} Open Public Portal</a>
        </div>
      </div>

      <div class="grid-dashboard-main">
        <div class="card">
          <div class="card-header">
            <div><h3 class="card-title">Public Spectator QR</h3><p class="card-subtitle">Zero PII · Zero Payment Exposure</p></div>
            ${statusBadge(fest.publicTokenRevoked ? 'revoked' : 'active')}
          </div>
          <div class="card-body">
            <div class="qr-card" style="border:none; padding:4px;">
              <div class="qr-frame"><canvas id="public-live-qr-canvas"></canvas></div>
              <div class="qr-url-box" title="${escapeHtml(liveUrl)}">${escapeHtml(liveUrl)}</div>
              <div style="display:flex; flex-wrap:wrap; gap:8px; justify-content:center; width:100%;">
                <button type="button" class="btn btn-sm btn-secondary" id="btn-copy-live-url">${icon('copy')} Copy URL</button>
                <button type="button" class="btn btn-sm btn-secondary" id="btn-dl-live-qr">${icon('download')} Download PNG</button>
              </div>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div><h3 class="card-title">Publication Status</h3><p class="card-subtitle">${published.length} live published rows</p></div>
          </div>
          <div class="mobile-cards-list" style="display:flex;">
            ${comps.map(c => {
              const cPub = published.filter(r => r.competitionId === c.id).length;
              const cTot = results.filter(r => r.competitionId === c.id).length;
              return `
                <div class="mobile-item-card" style="padding:10px 16px;">
                  <div class="mobile-item-top">
                    <div>
                      <div class="cell-primary">${escapeHtml(c.name)}</div>
                      <div class="cell-sub tabular-nums">${cPub} / ${cTot} rows published</div>
                    </div>
                    ${cPub > 0 ? statusBadge('published') : statusBadge('draft')}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div><h3 class="card-title">Public Standings Preview</h3><p class="card-subtitle">Updated: ${formatDateTime(fest.lastLiveUpdate)}</p></div>
          <span class="badge badge-success"><span class="badge-dot"></span>Live</span>
        </div>
        ${published.length === 0 ? `<div style="padding:28px; text-align:center; color:var(--text-muted); font-size:0.875rem;">No published results yet.</div>` : `
          <div class="table-wrap desktop-table-only">
            <table class="data-table">
              <thead><tr><th>Rank</th><th>Bib #</th><th>Participant</th><th>Competition</th><th>Category</th><th>Result</th></tr></thead>
              <tbody>
                ${published.slice(0, 10).map(r => {
                  const p = parts.find(x => x.id === r.participantId);
                  const c = comps.find(x => x.id === r.competitionId);
                  const ct = cats.find(x => x.id === r.categoryId);
                  const rankClass = r.rank === 1 ? 'rank-1' : r.rank === 2 ? 'rank-2' : r.rank === 3 ? 'rank-3' : 'rank-other';
                  return `
                    <tr>
                      <td>${r.rank ? `<span class="rank-medal ${rankClass}">#${r.rank}</span>` : statusBadge(r.status)}</td>
                      <td class="mono" style="font-size:0.8125rem;">${escapeHtml(p?.bibNumber || '—')}</td>
                      <td class="cell-primary">${escapeHtml(p?.name || '—')}</td>
                      <td>${escapeHtml(c?.name || '—')}</td>
                      <td>${escapeHtml(ct?.name || '—')}</td>
                      <td class="mono">${escapeHtml(r.rawValue || r.status.toUpperCase())}</td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
          <div class="mobile-cards-list">
            ${published.slice(0, 10).map(r => {
              const p = parts.find(x => x.id === r.participantId);
              const c = comps.find(x => x.id === r.competitionId);
              const rankClass = r.rank === 1 ? 'rank-1' : r.rank === 2 ? 'rank-2' : r.rank === 3 ? 'rank-3' : 'rank-other';
              return `
                <div class="mobile-item-card">
                  <div class="mobile-item-top">
                    <div style="display:flex; align-items:center; gap:10px;">
                      ${r.rank ? `<span class="rank-medal ${rankClass}">#${r.rank}</span>` : statusBadge(r.status)}
                      <div><div class="cell-primary">${escapeHtml(p?.name || '—')}</div><div class="cell-sub">${escapeHtml(c?.name || '')}</div></div>
                    </div>
                    <strong class="mono">${escapeHtml(r.rawValue || r.status.toUpperCase())}</strong>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `}
      </div>
    `;

    const canvas = container.querySelector('#public-live-qr-canvas');
    if (canvas) window.UtsavQR.renderToCanvas(canvas, liveUrl, { size: 156 });
    container.querySelector('#btn-copy-live-url').addEventListener('click', () => copyToClipboard(liveUrl).then(() => toast('Public URL Copied', 'Link copied to clipboard.', 'success')));
    container.querySelector('#btn-dl-live-qr').addEventListener('click', () => { window.UtsavQR.downloadQrPng(liveUrl, `live-results-${fest.publicSlug}.png`, `${fest.shortName} Live Results`); toast('QR Downloaded', 'Saved PNG image.', 'success'); });
  }

  return { render };
})();
