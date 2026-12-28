// Qualidade: Transferência CQ (Saldos presos no Armazém 98 -> Almoxarifado destino)

function loadQualTransfCQ() {
  state.cqTrfLoading = true;
  if (state.activeTab === 'cq_transf') renderAll();
  if (twebReady && typeof twebchannel !== 'undefined') {
    twebchannel.jsToAdvpl('CQ_LISTA', '{}');
    return;
  }
  state.cqTrfLoading = false;
  showToast('Abra o Cockpit pela rotina U_PCPREAT dentro do Protheus para usar a Transferência CQ.');
  renderAll();
}

function applyCqListaData(rawData) {
  const data = typeof fixMojibakeDeep === 'function' ? fixMojibakeDeep(rawData) : rawData;
  state.cqTrfLoading = false;
  state.cqTrfLoaded = true;
  if (!data || data.status !== 'OK') {
    showToast((data && data.msg) || 'Erro ao consultar saldos no CQ (98).');
    renderAll();
    return;
  }
  state.cqArmCq = data.armCq || '98';
  state.cqArmazens = Array.isArray(data.armazens) ? data.armazens : [];
  state.cqItens = Array.isArray(data.itens) ? data.itens : [];
  renderAll();
}

function applyCqTransfRes(rawData) {
  const res = typeof fixMojibakeDeep === 'function' ? fixMojibakeDeep(rawData) : rawData;
  state.cqTrfLoading = false;
  if (!res || res.status !== 'OK') {
    state.cqLastOk = false;
    state.cqLastMsg = (res && res.msg) || 'Falha na transferência CQ.';
    showToast(state.cqLastMsg);
    renderAll();
    return;
  }
  state.cqLastOk = true;
  state.cqLastMsg = res.msg || 'Transferência realizada com sucesso.';
  showToast(state.cqLastMsg);
  loadQualTransfCQ();
}

function setCqFilter(f) {
  state.cqFilter = f;
  renderAll();
}

function setCqSearch(v) {
  state.cqSearch = v;
  const tbody = document.getElementById('cq-trf-tbody');
  if (!tbody) { renderAll(); return; }
  tbody.innerHTML = renderCqTransfRows();
}

function renderCqTransfRows() {
  const itens = state.cqItens || [];
  const arms = state.cqArmazens || [];
  const filt = state.cqFilter || 'ALL';
  const q = String(state.cqSearch || '').trim().toLowerCase();

  const rows = itens.map((it, idx) => ({ it, idx })).filter(({ it }) => {
    if (filt === 'COM_LAUDO' && !it.laudoOk) return false;
    if (filt === 'SEM_LAUDO' && it.laudoOk) return false;
    if (!q) return true;
    return [it.produto, it.descricao, it.lote, it.numCQ, it.laudoStatus, it.locPad]
      .some(f => String(f || '').toLowerCase().includes(q));
  });

  if (state.cqTrfLoading) {
    return '<tr><td colspan="7" style="text-align:center; padding:28px; color:#64748b;">Consultando saldos no Armazém 98 e laudos CQ...</td></tr>';
  }
  if (rows.length === 0) {
    return `<tr><td colspan="7" style="text-align:center; padding:28px; color:#64748b;">${q ? 'Nenhum registro encontrado para a busca.' : 'Nenhum saldo preso no Armazém 98 para o filtro selecionado.'}</td></tr>`;
  }

  return rows.map(({ it, idx }) => {
    const defArm = arms.some(a => a.codigo === it.locPad) ? it.locPad : (arms.some(a => a.codigo === '01') ? '01' : (arms[0] ? arms[0].codigo : ''));
    const opts = arms.map(a =>
      `<option value="${a.codigo}" ${a.codigo === defArm ? 'selected' : ''}>${a.codigo}${a.wms ? ' [WMS]' : ''} — ${a.descricao}</option>`
    ).join('');
    const badge = it.laudoOk
      ? `<span class="pill st-conc">${it.laudoStatus || 'LAUDO OK'}</span>`
      : `<span class="pill pr-media">${it.laudoStatus || 'PENDENTE'}</span>`;

    const podeTrf = !!it.laudoOk;
    return `
      <tr>
        <td>
          <strong class="op-code">${it.produto}</strong>
          <div class="ghs-card-sub" style="max-width:240px; white-space:normal;">${it.descricao || ''}</div>
        </td>
        <td>
          <strong>${it.lote || '—'}</strong>
          ${it.validade ? `<div class="ghs-card-sub">Val.: ${formatDateBR(it.validade)}</div>` : ''}
        </td>
        <td>
          ${it.numCQ ? `<div class="op-code">CQ #${it.numCQ}</div>` : ''}
          <div>${badge}</div>
        </td>
        <td class="num"><strong>${Number(it.saldo98 || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 6 })}</strong> ${it.um || ''}</td>
        <td>
          <select id="cq-dest-${idx}" class="f-sel" style="min-width:190px; padding:5px 8px; font-size:0.78rem;" ${podeTrf ? '' : 'disabled'}>${opts}</select>
        </td>
        <td class="num">
          <input type="number" id="cq-qtd-${idx}" step="0.000001" min="0.000001" max="${it.saldo98}" class="f-inp" style="width:110px; padding:5px 8px; font-size:0.78rem;" value="${Number(it.saldo98 || 0).toFixed(6)}" ${podeTrf ? '' : 'disabled'}>
        </td>
        <td>
          ${podeTrf
            ? `<button type="button" class="btn-ghs btn-ghs-primary btn-ghs-sm" onclick="executarTransfCQ(${idx})">Transferir ${state.cqArmCq || '98'} →</button>`
            : `<button type="button" class="btn-ghs btn-ghs-sm" disabled title="Transferência bloqueada: laudo ainda pendente" style="opacity:0.55; cursor:not-allowed;">Aguardando Laudo</button>`}
        </td>
      </tr>
    `;
  }).join('');
}

function executarTransfCQ(idx) {
  const it = (state.cqItens || [])[idx];
  if (!it) return;
  if (!it.laudoOk) {
    showToast('Transferência bloqueada: o laudo de Qualidade deste item ainda está pendente.');
    return;
  }
  const armEl = document.getElementById(`cq-dest-${idx}`);
  const qtdEl = document.getElementById(`cq-qtd-${idx}`);
  const armDest = armEl ? armEl.value : '';
  const qtd = qtdEl ? Number(qtdEl.value) : 0;
  if (!armDest || qtd <= 0) {
    showToast('Informe o armazém destino e uma quantidade maior que zero.');
    return;
  }
  const armInfo = (state.cqArmazens || []).find(a => a.codigo === armDest);
  const tagWms = armInfo && armInfo.wms ? ' [WMS]' : '';
  if (!confirm(`Confirmar transferência de ${qtd} ${it.um || ''} do produto ${it.produto}${it.lote ? ' (Lote ' + it.lote + ')' : ''}\ndo Armazém ${state.cqArmCq || '98'} para ${armDest}${tagWms}?\n\nSe o Protheus bloquear por controle de Qualidade, a rotina executará a transferência forçada atômica (SB2/SB8/SD7).`)) {
    return;
  }
  state.cqTrfLoading = true;
  renderAll();
  if (twebReady && typeof twebchannel !== 'undefined') {
    twebchannel.jsToAdvpl('CQ_TRANSF', JSON.stringify({
      produto: it.produto,
      lote: it.lote || '',
      validade: it.validade || '',
      numCQ: it.numCQ || '',
      armDest,
      qtd
    }));
    return;
  }
  state.cqTrfLoading = false;
  showToast('Abra pelo Protheus (U_PCPREAT) para executar a transferência CQ.');
  renderAll();
}

function renderQualTransfCQ() {
  const itens = state.cqItens || [];
  const comLaudo = itens.filter(i => i.laudoOk).length;
  const semLaudo = itens.length - comLaudo;
  const totalQtd = itens.reduce((s, i) => s + Number(i.saldo98 || 0), 0);
  const filt = state.cqFilter || 'ALL';
  const esc = (s) => String(s || '').replace(/"/g, '&quot;');

  const banner = state.cqLastMsg
    ? `<div style="padding:10px 14px; border-radius:10px; border:1.5px solid ${state.cqLastOk ? '#86efac' : '#fca5a5'}; background:${state.cqLastOk ? '#f0fdf4' : '#fef2f2'}; color:${state.cqLastOk ? '#166534' : '#991b1b'}; font-size:0.8rem; font-weight:700; display:flex; justify-content:space-between; align-items:center; gap:10px;">
        <span>${state.cqLastMsg}</span>
        <button type="button" class="btn-ghs btn-ghs-sm" onclick="state.cqLastMsg='';renderAll();">Fechar</button>
      </div>`
    : '';

  return `
    ${banner}
    <div class="kpi-grid-4">
      <div class="kpi-btn ${filt === 'ALL' ? 'active' : ''}" onclick="setCqFilter('ALL')">
        <span class="kpi-lbl">Total Presos no Armazém ${state.cqArmCq || '98'}</span>
        <span class="kpi-val">${itens.length}</span>
      </div>
      <div class="kpi-btn ${filt === 'COM_LAUDO' ? 'active-ok' : ''}" onclick="setCqFilter('COM_LAUDO')">
        <span class="kpi-lbl">Com Laudo Concluído / Liberado</span>
        <span class="kpi-val c-green">${comLaudo}</span>
      </div>
      <div class="kpi-btn ${filt === 'SEM_LAUDO' ? 'active-warn' : ''}" onclick="setCqFilter('SEM_LAUDO')">
        <span class="kpi-lbl">Aguardando / Sem Laudo</span>
        <span class="kpi-val c-amber">${semLaudo}</span>
      </div>
      <div class="kpi-btn" style="flex-direction:row; justify-content:space-between; align-items:center;">
        <div>
          <span class="kpi-lbl">Volume Total no ${state.cqArmCq || '98'}</span>
          <span class="kpi-val c-blue">${formatDec(totalQtd)}</span>
        </div>
        <button type="button" class="btn-ghs btn-ghs-sm" onclick="loadQualTransfCQ()">Atualizar</button>
      </div>
    </div>

    <div class="ghs-card">
      <div class="ghs-card-head">
        <div>
          <div class="ghs-card-title">Transferência CQ — Armazém ${state.cqArmCq || '98'} → Almoxarifado</div>
          <div class="ghs-card-sub">Tenta primeiro MATA261 (integra WMS quando destino marcado com [WMS]). Se o Protheus travar por CQ, executa baixa/transferência forçada em SB2/SB8/SD7.</div>
        </div>
        <input type="text" class="f-inp" style="max-width:280px;" value="${esc(state.cqSearch)}" oninput="setCqSearch(this.value)" placeholder="Buscar produto, lote, nº CQ ou status...">
      </div>
      <div class="tbl-wrap">
        <table class="ghs-table">
          <thead>
            <tr>
              <th>Produto</th>
              <th>Lote / Validade</th>
              <th>Laudo / CQ</th>
              <th class="num">Saldo no ${state.cqArmCq || '98'}</th>
              <th>Almoxarifado Destino</th>
              <th class="num">Qtd Transferir</th>
              <th>Ação</th>
            </tr>
          </thead>
          <tbody id="cq-trf-tbody">
            ${renderCqTransfRows()}
          </tbody>
        </table>
      </div>
    </div>
  `;
}
