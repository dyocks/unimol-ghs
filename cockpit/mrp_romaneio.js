// MRP Planejamento: Romaneio Consolidado (Armazém 01 -> Buffers dos Reatores) com FEFO WMS

function getRomaneioFilteredRaw() {
  const q = (state.romaneioSearch || '').trim().toLowerCase();
  const dt = state.romaneioDateFilter || '';
  const rf = state.romaneioReatorFilter || 'ALL';
  return (state.romaneioItems || []).filter(it => {
    if (rf !== 'ALL' && `${it.reator}|${it.buffer}` !== rf) return false;
    if (dt && it.dataProgramada !== dt) return false;
    if (q) {
      const hit = (it.produto || '').toLowerCase().includes(q)
        || (it.descricao || '').toLowerCase().includes(q)
        || (it.op || '').toLowerCase().includes(q)
        || (it.reator || '').toLowerCase().includes(q)
        || (it.buffer || '').toLowerCase().includes(q);
      if (!hit) return false;
    }
    return true;
  });
}

function getRomaneioConsolidated() {
  const raw = getRomaneioFilteredRaw();
  const map = new Map();
  raw.forEach(it => {
    const key = `${it.buffer}|${it.reator}|${it.produto}`;
    if (!map.has(key)) {
      map.set(key, {
        key,
        buffer: it.buffer,
        reator: it.reator,
        produto: it.produto,
        descricao: it.descricao,
        um: it.um,
        rastro: it.rastro,
        qtdTotal: 0,
        recnos: [],
        detalhes: []
      });
    }
    const g = map.get(key);
    g.qtdTotal += Number(it.qtd || 0);
    g.recnos.push(it.recno);
    g.detalhes.push(it);
  });
  return Array.from(map.values());
}

function renderRomaneioRowsHtml(groups) {
  if (state.romaneioLoading) {
    return '<tr><td colspan="7" style="text-align:center; padding:32px; color:#64748b;">Carregando reservas pendentes no Armazém 01...</td></tr>';
  }
  if (groups.length === 0) {
    return '<tr><td colspan="7" style="text-align:center; padding:32px; color:#64748b;">Nenhuma reserva pendente no Armazém 01 para transferir aos reatores.</td></tr>';
  }
  return groups.map(g => {
    const exp = !!(state.romaneioExpanded && state.romaneioExpanded[g.key]);
    const wmsInfo = state.romaneioWmsLotes[g.produto] || null;
    const lotes = (wmsInfo && Array.isArray(wmsInfo.lotes)) ? wmsInfo.lotes : [];
    const selVal = state.romaneioSelLote[g.key] || (lotes.length > 0 ? `${lotes[0].lote}|${lotes[0].validade || ''}` : '');
    const needLote = g.rastro === 'L';

    const mainRow = `
      <tr>
        <td style="width:36px; text-align:center;">
          <button type="button" class="btn-ghs btn-ghs-sm" style="width:24px; height:24px; padding:0; justify-content:center; font-weight:800;" onclick="toggleRomaneioExpand('${g.key}')" title="Ver OPs/Reservas">${exp ? '−' : '+'}</button>
        </td>
        <td>
          <strong>${g.reator || '—'}</strong>
          <div class="ghs-card-sub">01 → <strong>Buf ${g.buffer}</strong></div>
        </td>
        <td>
          <strong class="op-code">${g.produto}</strong>
          ${needLote ? '<span class="pill pr-media" style="margin-left:6px;">Lote</span>' : ''}
          <div class="ghs-card-sub" style="max-width:260px; white-space:normal;">${g.descricao || ''}</div>
        </td>
        <td class="num"><strong>${formatDec(g.qtdTotal)}</strong> ${g.um || ''}</td>
        <td>${g.detalhes.length} reserva(s)</td>
        <td class="no-print">
          ${wmsInfo && wmsInfo.loading
            ? '<span class="ghs-card-sub">Consultando WMS...</span>'
            : lotes.length > 0
              ? `<select class="f-sel" style="min-width:220px; padding:4px 6px; font-size:0.74rem;" onchange="setRomaneioSelLote('${g.key}', this.value)">
                  ${lotes.map(l => {
                    const v = `${l.lote}|${l.validade || ''}`;
                    const valFmt = l.validade ? formatDateBR(l.validade.replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3')) : '—';
                    return `<option value="${v}" ${selVal === v ? 'selected' : ''}>${l.lote || '(Sem lote)'} • Val ${valFmt} • Disp ${formatDec(l.saldo)}</option>`;
                  }).join('')}
                </select>`
              : `<div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                  <button type="button" class="btn-ghs btn-ghs-sm" onclick="loadWmsFefoForProd('${g.produto}')">Buscar FEFO WMS</button>
                  ${wmsInfo && wmsInfo.erro ? `<span class="ghs-card-sub" style="color:#dc2626;">${wmsInfo.erro}</span>` : ''}
                </div>`}
        </td>
        <td class="no-print">
          <button type="button" class="btn-ghs btn-ghs-primary btn-ghs-sm" onclick="transferirRomaneioGrupo('${g.key}')">Transferir 01 → ${g.buffer}</button>
        </td>
      </tr>
    `;

    const detRows = exp ? g.detalhes.map(d => `
      <tr style="background:#f8fafc;">
        <td style="text-align:center; color:#94a3b8; font-weight:800;">↳</td>
        <td colspan="2"><span class="op-code">${d.op}</span> • Reserva <strong>#${d.num}</strong> • Prog: ${formatDateBR(d.dataProgramada)}</td>
        <td class="num">${formatDec(d.qtd)} ${d.um || ''}</td>
        <td colspan="3" class="ghs-card-sub">Lote atual SC0: ${d.lote || '—'}</td>
      </tr>
    `).join('') : '';

    return mainRow + detRows;
  }).join('');
}

function renderRomaneio() {
  const allItems = state.romaneioItems || [];
  const reatBufOpts = Array.from(new Set(allItems.map(i => `${i.reator}|${i.buffer}`))).sort();
  const groups = getRomaneioConsolidated();
  const totalQtd = groups.reduce((s, g) => s + g.qtdTotal, 0);

  return `
    <div class="print-only">
      <div style="font-size:1.1rem; font-weight:800;">ROMANEIO DE SEPARAÇÃO — ARMAZÉM 01 PARA REATORES</div>
      <div style="font-size:0.8rem; color:#475569;">Emitido em ${new Date().toLocaleString('pt-BR')} • ${groups.length} item(ns) consolidado(s)</div>
    </div>

    <div class="kpi-grid-5 no-print" style="grid-template-columns:repeat(3, 1fr);">
      <div class="kpi-btn"><span class="kpi-lbl">Itens Consolidados (01 → Buf)</span><span class="kpi-val c-blue">${groups.length}</span></div>
      <div class="kpi-btn"><span class="kpi-lbl">Reservas SC0 Pendentes</span><span class="kpi-val">${getRomaneioFilteredRaw().length}</span></div>
      <div class="kpi-btn"><span class="kpi-lbl">Volume Total a Transferir</span><span class="kpi-val c-green">${formatDec(totalQtd)}</span></div>
    </div>

    <div class="ghs-card">
      <div class="ghs-card-head no-print" style="flex-wrap:wrap; gap:10px;">
        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
          <input type="text" id="rom-search-inp" class="f-inp" style="width:240px;" value="${(state.romaneioSearch || '').replace(/"/g, '&quot;')}" oninput="setRomaneioSearch(this.value)" placeholder="Buscar produto, OP, reator...">
          <select class="f-sel" style="width:190px;" onchange="setRomaneioReatorFilter(this.value)">
            <option value="ALL">Todos Reatores / Buffers</option>
            ${reatBufOpts.map(opt => {
              const [rt, bf] = opt.split('|');
              return `<option value="${opt}" ${state.romaneioReatorFilter === opt ? 'selected' : ''}>${rt || '—'} → Buf ${bf}</option>`;
            }).join('')}
          </select>
          <input type="date" class="f-inp" style="width:155px;" value="${state.romaneioDateFilter || ''}" onchange="setRomaneioDateFilter(this.value)" title="Filtrar por Data Programada">
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button type="button" class="btn-ghs" onclick="loadRomaneioProtheus()">Atualizar</button>
          <button type="button" class="btn-ghs btn-ghs-primary" onclick="window.print()">Imprimir Romaneio</button>
        </div>
      </div>
      <div class="tbl-wrap">
        <table class="ghs-table">
          <thead>
            <tr>
              <th></th>
              <th>Reator / Destino</th>
              <th>Produto</th>
              <th class="num">Qtd Total</th>
              <th>Reservas</th>
              <th class="no-print">Lote FEFO (API WMS)</th>
              <th class="no-print">Ações</th>
            </tr>
          </thead>
          <tbody id="romaneio-tbody">
            ${renderRomaneioRowsHtml(groups)}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function setRomaneioReatorFilter(v) { state.romaneioReatorFilter = v; renderAll(); }
function setRomaneioDateFilter(v) { state.romaneioDateFilter = v; renderAll(); }
function setRomaneioSearch(v) {
  state.romaneioSearch = v;
  const tbody = document.getElementById('romaneio-tbody');
  if (tbody) {
    tbody.innerHTML = renderRomaneioRowsHtml(getRomaneioConsolidated());
  } else {
    renderAll();
  }
}
function toggleRomaneioExpand(k) {
  if (!state.romaneioExpanded) state.romaneioExpanded = {};
  state.romaneioExpanded[k] = !state.romaneioExpanded[k];
  renderAll();
}
function setRomaneioSelLote(key, val) {
  state.romaneioSelLote[key] = val;
}

async function loadRomaneioProtheus() {
  state.romaneioLoading = true;
  if (state.activeTab === 'romaneio') renderAll();
  if (twebReady && typeof twebchannel !== 'undefined') {
    twebchannel.jsToAdvpl('LOAD_ROMANEIO', '{}');
    return;
  }
  const auth = getAuthHeaderReat();
  if (!auth) { state.romaneioLoading = false; renderAll(); return; }
  try {
    const resp = await fetch(`${getApiBaseReat()}/romaneio`, { headers: { 'Authorization': auth, 'Accept': 'application/json' } });
    applyRomaneioData(await resp.json(), false);
  } catch (err) {
    state.romaneioLoading = false;
    renderAll();
    showToast(`Erro ao carregar Romaneio: ${err.message}`);
  }
}

function applyRomaneioData(data, showMsg) {
  state.romaneioLoading = false;
  state.romaneioLoaded = true;
  if (!data || data.status !== 'OK') {
    showToast((data && data.msg) || 'Erro no Romaneio.');
    renderAll();
    return;
  }
  if (Array.isArray(data.itens)) {
    state.romaneioItems = data.itens;
  }
  if (showMsg && data.msg) showToast(data.msg);
  renderAll();
}

async function loadWmsFefoForProd(produto) {
  state.romaneioWmsLotes[produto] = { loading: true, erro: '', lotes: [] };
  renderAll();
  if (twebReady && typeof twebchannel !== 'undefined') {
    twebchannel.jsToAdvpl('LOAD_WMS_FEFO', JSON.stringify({ produto }));
    return;
  }
  const auth = getAuthHeaderReat();
  if (!auth) { state.romaneioWmsLotes[produto] = { loading: false, erro: 'Sem auth', lotes: [] }; renderAll(); return; }
  try {
    const resp = await fetch(`${getApiBaseReat()}/wmsfefo?produto=${encodeURIComponent(produto)}`, {
      headers: { 'Authorization': auth, 'Accept': 'application/json' }
    });
    applyWmsFefoData(await resp.json());
  } catch (err) {
    state.romaneioWmsLotes[produto] = { loading: false, erro: err.message, lotes: [] };
    renderAll();
  }
}

function applyWmsFefoData(data) {
  if (!data || !data.produto) return;
  state.romaneioWmsLotes[data.produto] = {
    loading: false,
    erro: data.status === 'OK' ? '' : (data.msg || 'Erro WMS'),
    lotes: Array.isArray(data.lotes) ? data.lotes : []
  };
  renderAll();
}

async function transferirRomaneioGrupo(key) {
  const g = getRomaneioConsolidated().find(x => x.key === key);
  if (!g) return;
  const wmsInfo = state.romaneioWmsLotes[g.produto];
  const lotes = (wmsInfo && Array.isArray(wmsInfo.lotes)) ? wmsInfo.lotes : [];
  const sel = state.romaneioSelLote[key] || (lotes.length > 0 ? `${lotes[0].lote}|${lotes[0].validade || ''}` : '');
  const [lote, validade] = sel ? sel.split('|') : ['', ''];

  if (g.rastro === 'L' && !lote) {
    showToast('Produto controla lote: clique em "Buscar FEFO WMS" e selecione o lote antes de transferir.');
    return;
  }

  const payload = {
    recnos: g.recnos,
    produto: g.produto,
    buffer: g.buffer,
    lote: lote || '',
    validade: validade || ''
  };
  state.romaneioLoading = true;
  renderAll();
  if (twebReady && typeof twebchannel !== 'undefined') {
    twebchannel.jsToAdvpl('ROM_TRANSFERIR', JSON.stringify(payload));
    return;
  }
  const auth = getAuthHeaderReat();
  if (!auth) { state.romaneioLoading = false; renderAll(); return; }
  try {
    const resp = await fetch(`${getApiBaseReat()}/romtransf`, {
      method: 'POST',
      headers: { 'Authorization': auth, 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(payload)
    });
    applyRomaneioData(await resp.json(), true);
  } catch (err) {
    state.romaneioLoading = false;
    renderAll();
    showToast(`Erro na transferência: ${err.message}`);
  }
}
