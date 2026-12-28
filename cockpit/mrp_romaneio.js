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
    const [selLote, selValDt] = selVal ? selVal.split('|') : ['', ''];
    const selValFmt = selValDt ? formatDateBR(selValDt.replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3')) : '';
    const needLote = g.rastro === 'L';
    const opsResumo = g.detalhes.map(d => `${d.op} (#${d.num})`).join(', ');

    const mainRow = `
      <tr>
        <td class="no-print" style="width:36px; text-align:center;">
          <button type="button" class="btn-ghs btn-ghs-sm" style="width:24px; height:24px; padding:0; justify-content:center; font-weight:800;" onclick="toggleRomaneioExpand('${g.key}')" title="Ver OPs/Reservas">${exp ? '−' : '+'}</button>
        </td>
        <td class="print-only" style="width:28px; text-align:center; font-size:0.95rem;">☐</td>
        <td>
          <strong>${g.reator || '—'}</strong>
          <div class="ghs-card-sub">01 → <strong>Buf ${g.buffer}</strong></div>
        </td>
        <td>
          <strong class="op-code">${g.produto}</strong>
          ${needLote ? '<span class="pill pr-media no-print" style="margin-left:6px;">Lote</span>' : ''}
          <div class="ghs-card-sub" style="max-width:260px; white-space:normal;">${g.descricao || ''}</div>
        </td>
        <td class="num"><strong>${formatDec(g.qtdTotal)}</strong> ${g.um || ''}</td>
        <td>
          <span class="no-print">${g.detalhes.length} reserva(s)</span>
          <span class="print-only" style="font-size:0.7rem;">${opsResumo}</span>
        </td>
        <td class="print-only" style="min-width:110px;">
          ${selLote ? `<strong>${selLote}</strong>${selValFmt ? `<div style="font-size:0.68rem;">Val: ${selValFmt}</div>` : ''}` : '________________'}
        </td>
        <td class="print-only" style="min-width:90px;">____________</td>
        <td class="no-print">
          ${!needLote
            ? '<span class="ghs-card-sub">Não controla lote</span>'
            : wmsInfo && wmsInfo.loading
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
  const solicitante = sessionStorage.getItem('pcp_reat_user') || 'PCP';
  const filtroDestino = state.romaneioReatorFilter === 'ALL'
    ? 'Todos Reatores / Buffers'
    : state.romaneioReatorFilter.replace('|', ' → Buf ');

  return `
    <div class="print-only" style="margin-bottom:12px; border:1.5px solid #0f172a; border-radius:4px; overflow:hidden;">
      <div style="display:flex; justify-content:space-between; align-items:center; padding:8px 12px; border-bottom:1.5px solid #0f172a; background:#f8fafc;">
        <div>
          <div style="font-size:1.05rem; font-weight:800; color:#0f172a;">UNIMOL • Sistema Integrado de Gestão</div>
          <div style="font-size:0.72rem; color:#475569;">ISO 9001 | ISO 14001 | ISO 45001</div>
        </div>
        <div style="text-align:right; font-size:0.75rem;">
          <div><strong>Documento:</strong> FO-IT13-03</div>
          <div><strong>Emissão:</strong> ${new Date().toLocaleString('pt-BR')}</div>
        </div>
      </div>
      <div style="padding:6px 12px; display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; font-size:0.78rem; background:#ffffff;">
        <span><strong>Separação de Matéria-Prima para Produção (Romaneio 01 → Reatores)</strong></span>
        <span><strong>Solicitante:</strong> ${solicitante} • <strong>Destino:</strong> ${filtroDestino}${state.romaneioDateFilter ? ` • <strong>Prog.:</strong> ${formatDateBR(state.romaneioDateFilter)}` : ''}</span>
      </div>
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
              <th class="no-print"></th>
              <th class="print-only">OK</th>
              <th>Reator / Destino</th>
              <th>Produto</th>
              <th class="num">Qtd Total</th>
              <th>OPs / Reservas</th>
              <th class="print-only">Lote / Validade</th>
              <th class="print-only">Qtd Separada</th>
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

    <div class="print-only" style="margin-top:16px; border:1.5px solid #0f172a; border-radius:4px; display:grid; grid-template-columns:1fr 1fr 1fr; page-break-inside: avoid; break-inside: avoid; font-size:0.78rem;">
      <div style="padding:10px 12px; border-right:1px solid #cbd5e1;">
        <div><strong>Data / Hora Entrega:</strong></div>
        <div style="margin-top:20px;">____/____/______ &nbsp;&nbsp; ____:____</div>
      </div>
      <div style="padding:10px 12px; border-right:1px solid #cbd5e1;">
        <div><strong>Ass. Separador:</strong></div>
        <div style="margin-top:20px;">_______________________________</div>
      </div>
      <div style="padding:10px 12px;">
        <div><strong>Ass. Produção (Recebimento):</strong></div>
        <div style="margin-top:20px;">_______________________________</div>
      </div>
    </div>

    <div class="print-only" style="page-break-before: always; break-before: page; page-break-inside: avoid; break-inside: avoid; font-size:0.78rem;">
      <div style="display:flex; justify-content:space-between; align-items:center; padding:8px 12px; border:1.5px solid #0f172a; border-bottom:none; background:#f8fafc; border-radius:4px 4px 0 0;">
        <div>
          <div style="font-size:1rem; font-weight:800; color:#0f172a;">UNIMOL • Sistema Integrado de Gestão</div>
          <div style="font-size:0.7rem; color:#475569;">FO-IT13-03 — Retorno de Matéria-Prima e Observações</div>
        </div>
        <div style="text-align:right; font-size:0.72rem;">
          <div><strong>Emissão:</strong> ${new Date().toLocaleString('pt-BR')}</div>
          <div><strong>Solicitante:</strong> ${solicitante}</div>
        </div>
      </div>

      <table style="width:100%; border-collapse:collapse; margin-bottom:14px;">
        <thead>
          <tr style="background:#f1f5f9;">
            <th colspan="5" style="border:1.5px solid #0f172a; padding:6px 10px; text-align:left; font-size:0.78rem;">RETORNO DE MATERIAL</th>
          </tr>
          <tr style="background:#f8fafc;">
            <th style="border:1px solid #64748b; padding:5px 8px; text-align:left; width:34%;">Matéria-Prima</th>
            <th style="border:1px solid #64748b; padding:5px 8px; text-align:left; width:14%;">OP</th>
            <th style="border:1px solid #64748b; padding:5px 8px; text-align:left; width:16%;">Lote</th>
            <th style="border:1px solid #64748b; padding:5px 8px; text-align:left; width:14%;">Quantidade</th>
            <th style="border:1px solid #64748b; padding:5px 8px; text-align:left; width:22%;">Endereço / Motivo</th>
          </tr>
        </thead>
        <tbody>
          ${Array.from({ length: 8 }).map(() => `
            <tr>
              <td style="border:1px solid #94a3b8; height:26px; padding:4px 8px;"></td>
              <td style="border:1px solid #94a3b8; padding:4px 8px;"></td>
              <td style="border:1px solid #94a3b8; padding:4px 8px;"></td>
              <td style="border:1px solid #94a3b8; padding:4px 8px;"></td>
              <td style="border:1px solid #94a3b8; padding:4px 8px;"></td>
            </tr>
          `).join('')}
        </tbody>
      </table>

      <div style="border:1.5px solid #0f172a; border-radius:4px;">
        <div style="padding:6px 10px; border-bottom:1px solid #cbd5e1; font-weight:800; background:#f8fafc;">OBSERVAÇÕES GERAIS</div>
        <div style="padding:10px;">
          ${Array.from({ length: 6 }).map(() => `<div style="border-bottom:1px solid #cbd5e1; height:24px;"></div>`).join('')}
        </div>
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

async function loadWmsFefoForProd(produto, armazem) {
  const arm = armazem || '01';
  state.romaneioWmsLotes[produto] = { loading: true, erro: '', lotes: [] };
  renderAll();
  if (twebReady && typeof twebchannel !== 'undefined') {
    twebchannel.jsToAdvpl('LOAD_WMS_FEFO', JSON.stringify({ produto, armazem: arm }));
    return;
  }
  const auth = getAuthHeaderReat();
  if (!auth) { state.romaneioWmsLotes[produto] = { loading: false, erro: 'Sem auth', lotes: [] }; renderAll(); return; }
  try {
    const resp = await fetch(`${getApiBaseReat()}/wmsfefo?produto=${encodeURIComponent(produto)}&armazem=${encodeURIComponent(arm)}`, {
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
