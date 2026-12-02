/**
 * UtsavPass Lightweight SVG Charts
 * Crisp, zero-dependency SaaS charts inspired by Linear and Stripe.
 */
window.UtsavCharts = (function () {
  const { escapeHtml } = window.UtsavHelpers;

  function renderActivityBarChart(container, series) {
    if (!container) return;
    if (!series || series.length === 0) {
      container.innerHTML = `<div style="padding:40px; text-align:center; color:var(--text-muted); font-size:0.875rem;">No registration activity recorded yet.</div>`;
      return;
    }

    const maxVal = Math.max(10, ...series.map(d => d.count));
    const width = 560;
    const height = 210;
    const padL = 34;
    const padR = 14;
    const padT = 18;
    const padB = 30;
    const chartW = width - padL - padR;
    const chartH = height - padT - padB;
    const slotW = chartW / series.length;
    const barW = Math.min(38, slotW * 0.56);

    // Grid lines
    let grid = '';
    const steps = 4;
    for (let i = 0; i <= steps; i++) {
      const y = padT + (chartH / steps) * i;
      const val = Math.round(maxVal - (maxVal / steps) * i);
      grid += `
        <line x1="${padL}" y1="${y}" x2="${width - padR}" y2="${y}" stroke="var(--border-subtle)" stroke-dasharray="3 3" />
        <text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="10" fill="var(--text-muted)" class="tabular-nums">${val}</text>
      `;
    }

    // Bars
    let bars = '';
    series.forEach((d, idx) => {
      const barH = Math.max(4, (d.count / maxVal) * chartH);
      const x = padL + idx * slotW + (slotW - barW) / 2;
      const y = padT + chartH - barH;
      bars += `
        <g class="chart-bar-group">
          <rect x="${x}" y="${y}" width="${barW}" height="${barH}" rx="5" fill="var(--accent)" opacity="0.88">
            <title>${escapeHtml(d.label)}: ${d.count} registrations</title>
          </rect>
          <text x="${x + barW / 2}" y="${y - 6}" text-anchor="middle" font-size="10" font-weight="600" fill="var(--text-secondary)" class="tabular-nums">${d.count}</text>
          <text x="${x + barW / 2}" y="${height - 8}" text-anchor="middle" font-size="11" fill="var(--text-muted)">${escapeHtml(d.label)}</text>
        </g>
      `;
    });

    container.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" width="100%" height="210" style="display:block; overflow:visible;">
        ${grid}
        ${bars}
      </svg>
    `;
  }

  function renderParticipationBars(container, items) {
    if (!container) return;
    if (!items || items.length === 0) {
      container.innerHTML = `<div style="padding:30px; text-align:center; color:var(--text-muted); font-size:0.875rem;">No competitions configured.</div>`;
      return;
    }

    const html = items.slice(0, 6).map(item => {
      const pct = Math.min(100, Math.round((item.count / Math.max(1, item.capacity)) * 100));
      const barClass = pct >= 85 ? 'warning' : pct >= 50 ? 'success' : '';
      return `
        <div class="bar-row">
          <div class="bar-row-top">
            <span class="bar-row-name">${escapeHtml(item.name)}</span>
            <span class="bar-row-val">${item.count} / ${item.capacity} <span style="color:var(--text-muted);">(${pct}%)</span></span>
          </div>
          <div class="bar-track">
            <div class="bar-fill ${barClass}" style="width:${pct}%"></div>
          </div>
        </div>
      `;
    }).join('');

    container.innerHTML = `<div class="bar-list">${html}</div>`;
  }

  return {
    renderActivityBarChart,
    renderParticipationBars
  };
})();
