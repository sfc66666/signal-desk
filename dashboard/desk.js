'use strict';

const data = globalThis.signalDeskData;
const element = (id) => document.getElementById(id);
const board = element('board');
const detail = element('detail');
const search = element('query');
const category = element('category');
const chain = element('chain');
const pageSize = 8;
const state = { group: 'all', order: 'value', direction: 'descending', page: 0 };
let detailOpener = '';
const compactDollars = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1,
});
const wholeDollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
const htmlReplacements = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const valueAxes = { value: 'implied_value_usd', growth: 'change_7d', tvl: 'tvl_usd' };
const logLow = Math.log(Math.max(1, Math.min(...data.rows.map((row) => row.scenario_low_usd)) * 0.8));
const logHigh = Math.log(Math.max(...data.rows.map((row) => row.scenario_high_usd)) * 1.2);

function html(value) {
  return String(value).replace(/[&<>"']/g, (letter) => htmlReplacements[letter]);
}

function usd(amount) {
  return compactDollars.format(amount);
}

function growth(amount) {
  return amount === null ? '—' : `${amount > 0 ? '+' : ''}${decimal.format(amount)}%`;
}

function marker(amount) {
  return ((Math.log(amount) - logLow) / (logHigh - logLow) * 100).toFixed(2);
}

function range(row) {
  const name = `Low ${wholeDollars.format(row.scenario_low_usd)}, base ${wholeDollars.format(row.implied_value_usd)}, high ${wholeDollars.format(row.scenario_high_usd)}`;
  return `<div class="range" title="${name}" role="img" aria-label="${name}" style="--low:${marker(row.scenario_low_usd)}%;--base:${marker(row.implied_value_usd)}%;--high:${marker(row.scenario_high_usd)}%"><i class="range-bar"></i><i class="range-base"></i></div>`;
}

function shortLabel(row) {
  return row.watchlist ? 'Watchlist' : 'Early find';
}

function addOptions(select, labels) {
  for (const label of [...new Set(labels)].sort((a, b) => a.localeCompare(b, 'en'))) {
    select.add(new Option(label, label));
  }
}

function visibleRows() {
  const needle = search.value.trim().toLowerCase();
  const matching = data.rows.filter((row) => {
    const groupMatch = state.group === 'all' || (state.group === 'watchlist' ? row.watchlist : !row.watchlist);
    return groupMatch && (category.value === '' || row.category === category.value)
      && (chain.value === '' || row.chains.includes(chain.value))
      && `${row.name} ${row.slug}`.toLowerCase().includes(needle);
  });
  const axis = valueAxes[state.order];
  const factor = state.direction === 'ascending' ? 1 : -1;
  return matching.sort((a, b) => {
    if (a[axis] === null) return b[axis] === null ? a.rank - b.rank : 1;
    if (b[axis] === null) return -1;
    return factor * (a[axis] - b[axis]) || a.rank - b.rank;
  });
}

function boardRow(row) {
  const polarity = row.change_7d === null || row.change_7d === 0 ? '' : row.change_7d > 0 ? 'up' : 'down';
  return `<tr data-slug="${html(row.slug)}">
    <td class="rank">${row.rank}</td>
    <td><div class="protocol"><button type="button" class="protocol-link" id="protocol-${html(row.slug)}" data-open="${html(row.slug)}">${html(row.name)}</button>
    <small>${html(row.category)} · ${shortLabel(row)}</small></div></td>
    <td class="number">${usd(row.tvl_usd)}</td>
    <td class="number ${polarity}">${growth(row.change_7d)}</td>
    <td class="number" title="${wholeDollars.format(row.implied_value_usd)}">${usd(row.implied_value_usd)}</td>
    <td>${range(row)}</td>
  </tr>`;
}

function renderSummary(row) {
  element('summary').innerHTML = row === undefined
    ? '<h2 id="brief-title">No matching protocols</h2><p class="summary-plan">Change one or more filters to see a launch brief.</p>'
    : `<div class="eyebrow">Leading match · ${shortLabel(row)}</div>
      <h2 id="brief-title">${html(row.name)}</h2><p class="help-text">${html(row.category)} • ${html(row.chains.join(', ') || 'Network unlisted')}</p>
      <div class="estimate">${usd(row.implied_value_usd)}</div><p class="help-text">Base market-cap estimate</p>
      <div class="summary-range">${range(row)}<div class="range-labels"><span>${usd(row.scenario_low_usd)} low</span><span>${usd(row.scenario_high_usd)} high</span></div></div>
      <hr><h3>${html(row.trial_label)}</h3><p class="summary-plan">${row.trial_days}-day review on ${html(row.trial_chain)} · $${row.trial_principal_usd} planned principal · $${row.trial_fee_cap_usd} fee cap</p>
      <button class="open-brief" type="button" id="open-leading-brief" data-open="${html(row.slug)}">Open launch brief →</button>`;
}

function renderBoard() {
  const rows = visibleRows();
  const first = state.page * pageSize;
  const page = rows.slice(first, first + pageSize);
  element('protocol-rows').innerHTML = page.length > 0 ? page.map(boardRow).join('')
    : '<tr><td colspan="6" class="empty">No matches. Clear your search or choose a wider category or network.</td></tr>';
  element('match-count').textContent = `${rows.length} of ${data.candidate_count} candidates`;
  element('page-label').textContent = page.length ? `${first + 1}–${first + page.length} of ${rows.length}` : '0 results';
  element('previous').disabled = state.page === 0;
  element('next').disabled = first + pageSize >= rows.length;
  for (const cell of document.querySelectorAll('[data-sort-column]')) {
    const active = cell.dataset.sortColumn === state.order;
    if (active) cell.setAttribute('aria-sort', state.direction);
    else cell.removeAttribute('aria-sort');
    cell.querySelector('span').textContent = active ? state.direction === 'descending' ? '↓' : '↑' : '';
  }
  renderSummary(rows[0]);
}

function detailView(row) {
  const age = row.age_days === null ? 'Unreported' : `${row.age_days} days`;
  const peers = row.peers.map((peer) => `<li><span>${html(peer.name)}</span><strong>${peer.ratio.toFixed(2)}×</strong></li>`).join('');
  const steps = row.farm_steps.map((step) => `<li>${html(step)}</li>`).join('');
  return `<button type="button" class="back" id="back-to-board">← Back to launch board</button>
    <div class="detail-heading">
      <div class="detail-topline">RANK ${row.rank} · ${shortLabel(row)}</div>
      <h2 class="detail-title" id="detail-name" tabindex="-1">${html(row.name)}</h2>
      <p>${html(row.category)} • ${html(row.chains.join(', ') || 'Network unlisted')} • No token recorded on ${html(data.as_of)}</p>
    </div>
    <div class="detail-grid">
      <article class="detail-card">
        <h2>Launch valuation</h2>
        <dl class="scenarios"><div><dt>Low</dt><dd>${usd(row.scenario_low_usd)}</dd></div><div><dt>Base</dt><dd>${usd(row.implied_value_usd)}</dd></div><div><dt>High</dt><dd>${usd(row.scenario_high_usd)}</dd></div></dl>
        <p>Conditional estimates using 25th, 50th and 75th percentiles of token market cap / TVL from comparable protocols. The scenarios describe peer dispersion.</p>
        <dl class="metrics">
          <div><dt>Snapshot TVL</dt><dd>${usd(row.tvl_usd)}</dd></div><div><dt>7d TVL change</dt><dd>${growth(row.change_7d)}</dd></div><div><dt>Tracked age</dt><dd>${age}</dd></div>
          <div><dt>Base peer multiple</dt><dd>${row.peer_multiple.toFixed(2)}×</dd></div><div><dt>Growth adjustment</dt><dd>${row.growth_factor.toFixed(2)}×</dd></div><div><dt>Age adjustment</dt><dd>${row.age_factor.toFixed(2)}×</dd></div>
        </dl>
        <h3>${row.category_peer_count ? 'Nearest category peers' : 'Nearest TVL peers'}</h3>
        <ul class="peer-list">${peers}</ul>
        <p>${row.category_peer_count} category peers, ${row.size_peer_count} size peers. Category weight ${Math.round(row.category_weight * 100)}%.</p>
      </article>
      <article class="detail-card">
        <h2>Trial plan · ${html(row.trial_label)}</h2>
        <p>Use ${html(row.trial_chain)} only if current documentation confirms the workflow.</p>
        <dl class="metrics"><div><dt>Principal limit</dt><dd>$${row.trial_principal_usd}</dd></div><div><dt>Round-trip fee cap</dt><dd>$${row.trial_fee_cap_usd}</dd></div><div><dt>Review window</dt><dd>${row.trial_days} days</dd></div></dl>
        <ol class="steps">${steps}</ol>
        <p>The snapshot contains no confirmed rewards or token allocation. Treat these amounts as trial limits.</p>
      </article>
    </div>
    <p class="footnote">Source: sealed DeFiLlama snapshot. Peer market-cap / TVL ratios are bounded at 0.02× and 8×. Growth and age adjustments are bounded.</p>`;
}

function renderRoute() {
  const selected = data.rows.find((row) => `#${encodeURIComponent(row.slug)}` === location.hash);
  board.hidden = selected !== undefined;
  detail.hidden = selected === undefined;
  if (selected === undefined) {
    if (detailOpener !== '') element(detailOpener)?.focus();
    detailOpener = '';
    return;
  }
  detail.innerHTML = detailView(selected);
  element('back-to-board').addEventListener('click', () => { location.hash = ''; });
  element('detail-name').focus();
  window.scrollTo(0, 0);
}

function resetPage() {
  state.page = 0;
  renderBoard();
}

element('snapshot-day').textContent = data.as_of;
element('candidate-total').textContent = String(data.candidate_count);
element('peer-total').textContent = String(data.priced_peer_count);
addOptions(category, data.rows.map((row) => row.category));
addOptions(chain, data.rows.flatMap((row) => row.chains));
search.addEventListener('input', resetPage);
category.addEventListener('change', resetPage);
chain.addEventListener('change', resetPage);
element('previous').addEventListener('click', () => { state.page -= 1; renderBoard(); });
element('next').addEventListener('click', () => { state.page += 1; renderBoard(); });
board.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (button === null) return;
  if (button.dataset.open !== undefined) {
    detailOpener = button.id;
    location.hash = encodeURIComponent(button.dataset.open);
  }
  if (button.dataset.group !== undefined) {
    state.group = button.dataset.group;
    for (const group of document.querySelectorAll('[data-group]')) group.setAttribute('aria-pressed', String(group === button));
    resetPage();
  }
  if (button.dataset.sort !== undefined) {
    const same = state.order === button.dataset.sort;
    state.order = button.dataset.sort;
    state.direction = same && state.direction === 'descending' ? 'ascending' : 'descending';
    resetPage();
  }
});
window.addEventListener('hashchange', renderRoute);
renderBoard();
renderRoute();
