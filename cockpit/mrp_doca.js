// MRP Planejamento: Doca Produção (44 -> 01) & Solicitações MATA311 (02/04/10 -> 44)

function formatQtd6(n) {
  const v = Number(n || 0);
  return v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 6 });
}

function renderDoca44() {
  const doca = state.docaItens || [];
  const sols = state.docaSols || [];
  const wmsBanner = state.docaLastWmsResp
    ? `<div style="padding:10px 14px; border-radius:10px; border:1.5px solid ${state.docaLastWmsOk ? '#86efac' : '#fca5a5'}; background:${state.docaLastWmsOk ? '#f0fdf4' : '#fef2f2'}; color:${state.docaLastWmsOk ? '#166534' : '#991b1b'}; font-size:0.8rem; font-weight:700; display:flex; justify-content:space-between; align-items:center; gap:10px;">
        <span><strong>Retorno API WMS SaaS:</strong> ${state.docaLastWmsResp}</span>
        <button type="button" class="btn-ghs btn-ghs-sm" onclick="state.docaLastWmsResp='';renderAll();">Fechar</button>
      </div>`
    : '';

  const diagBox = state.docaDiagText
    ? `<div class="ghs-card" style="margin-bottom:12px;">
        <div class="ghs-card-head">
          <div>
            <div class="ghs-card-title">Diagnóstico API WMS SaaS (requisicoesMateriaPrima)</div>
            <div class="ghs-card-sub">Retorno bruto do GET /wms/query/api/v1/external/requisicoesMateriaPrima</div>
          </div>
          <button type="button" class="btn-ghs btn-ghs-sm" onclick="state.docaDiagText='';renderAll();">Fechar</button>
        </div>
        <pre style="margin:0; padding:12px; background:#0f172a; color:#e2e8f0; border-radius:8px; font-size:0.74rem; max-height:320px; overflow:auto; white-space:pre-wrap; word-break:break-word;">${String(state.docaDiagText).replace(/</g, '&lt;')}</pre>
      </div>`
    : '';

  return `
    ${wmsBanner}
    ${diagBox}
    <div class="kpi-grid-5" style="grid-template-columns:repeat(3, 1fr);">
      <div class="kpi-btn"><span class="kpi-lbl">Na Doca 44 (Aguardando Validação)</span><span class="kpi-val c-blue">${doca.length}</span></div>
      <div class="kpi-btn"><span class="kpi-lbl">Solicitações em Separação (Logística)</span><span class="kpi-val c-amber">${sols.length}</span></div>
      <div class="kpi-btn" style="flex-direction:row; justify-content:space-between; align-items:center; gap:8px;">
        <div><span class="kpi-lbl">Fluxo / Diagnóstico</span><div style="font-size:0.82rem; font-weight:700; color:#334155;">02/04/10 → Doca 44 → Arm. 01</div></div>
        <div style="display:flex; gap:6px; align-items:center;">
          <input type="text" id="doca-diag-doc" class="f-inp" style="width:96px; padding:4px 6px; font-size:0.75rem;" value="${state.docaDiagDoc || '000002375'}" placeholder="Doc SD3">
          <button type="button" class="btn-ghs btn-ghs-sm" onclick="diagnosticoWmsDoca()">Diag. WMS</button>
          <button type="button" class="btn-ghs btn-ghs-sm" onclick="loadDoca44Protheus()">Atualizar</button>
        </div>
      </div>
    </div>

    <div class="ghs-card">
      <div class="ghs-card-head">
        <div>
          <div class="ghs-card-title">1. Material na Doca Produção (Armazém 44) — Validar e Armazenar no 01</div>
          <div class="ghs-card-sub">Confirme o recebimento na Doca 44 para transferir para o 01 via MATA261 (e já reservar na OP, se informada)</div>
        </div>
      </div>
      <div class="tbl-wrap">
        <table class="ghs-table">
          <thead>
            <tr>
              <th>Produto</th>
              <th>Lote</th>
              <th>Validade</th>
              <th class="num">Disponível (44)</th>
              <th>OP p/ Reservar no 01 (opcional)</th>
              <th class="num">Qtd Validar</th>
              <th>Ação</th>
            </tr>
          </thead>
          <tbody>
            ${state.docaLoading ? '<tr><td colspan="7" style="text-align:center; padding:28px; color:#64748b;">Carregando Doca 44...</td></tr>'
              : doca.length === 0 ? '<tr><td colspan="7" style="text-align:center; padding:28px; color:#64748b;">Nenhum saldo na Doca Produção (44) aguardando validação.</td></tr>'
              : doca.map((d, idx) => {
                const solMatch = sols.find(s => s.produto === d.produto && s.op);
                const defOp = d.op || (solMatch ? solMatch.op : '');
                return `
                  <tr>
                    <td>
                      <strong class="op-code">${d.produto}</strong>
                      <div class="ghs-card-sub" style="max-width:250px; white-space:normal;">${d.descricao || ''}</div>
                    </td>
                    <td><strong>${d.lote || '—'}</strong></td>
                    <td>${formatDateBR(d.validade)}</td>
                    <td class="num"><strong>${formatDec(d.qtd)}</strong> ${d.um || ''}</td>
                    <td><input type="text" id="doca-op-${idx}" class="f-inp" style="width:140px; padding:4px 8px; font-size:0.78rem;" value="${defOp}" placeholder="Ex: 00039201002"></td>
                    <td class="num"><input type="number" step="0.000001" min="0.000001" max="${d.qtd}" id="doca-qtd-${idx}" class="f-inp" style="width:100px; padding:4px 8px; font-size:0.78rem;" value="${Number(d.qtd).toFixed(6)}"></td>
                    <td><button type="button" class="btn-ghs btn-ghs-primary btn-ghs-sm" onclick="validarDoca44Item(${idx})">Validar → 01</button></td>
                  </tr>
                `;
              }).join('')}
          </tbody>
        </table>
      </div>
    </div>

    <div class="ghs-card">
      <div class="ghs-card-head">
        <div>
          <div class="ghs-card-title">2. Solicitações MATA311 em Aberto (Logística 02/04/10 → Doca 44)</div>
          <div class="ghs-card-sub">Solicitações aguardando separação e envio pela Logística para a Doca 44</div>
        </div>
      </div>
      <div class="tbl-wrap">
        <table class="ghs-table">
          <thead>
            <tr>
              <th>Solicitação</th>
              <th>Data</th>
              <th>OP Solicitante</th>
              <th>Produto</th>
              <th>Origem → Destino</th>
              <th class="num">Qtd Solicitada</th>
              <th>Status NNS</th>
              <th>Integração WMS</th>
            </tr>
          </thead>
          <tbody>
            ${sols.length === 0 ? '<tr><td colspan="8" style="text-align:center; padding:24px; color:#64748b;">Nenhuma solicitação MATA311 em aberto para a Doca 44.</td></tr>'
              : sols.map(s => `
                <tr>
                  <td><strong class="op-code">#${s.cod}</strong></td>
                  <td>${formatDateBR(s.data)}</td>
                  <td><strong>${s.op || '—'}</strong></td>
                  <td>
                    <strong class="op-code">${s.produto}</strong>
                    <div class="ghs-card-sub">${s.descricao || ''}</div>
                  </td>
                  <td><strong>${s.armOrig}</strong> → <strong>${s.armDest}</strong></td>
                  <td class="num"><strong>${formatQtd6(s.qtd)}</strong> ${s.um || ''}</td>
                  <td><span class="pill pr-media">${s.status === '1' ? 'Em Aberto' : s.status === '3' ? 'Em Processo' : (s.status || 'Aberta')}</span></td>
                  <td><button type="button" class="btn-ghs btn-ghs-primary btn-ghs-sm" onclick="reenviarSolWms('${s.cod}')">Enviar p/ WMS</button></td>
                </tr>
              `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

async function loadDoca44Protheus() {
  state.docaLoading = true;
  if (state.activeTab === 'doca') renderAll();
  if (twebReady && typeof twebchannel !== 'undefined') {
    twebchannel.jsToAdvpl('LOAD_DOCA44', '{}');
    return;
  }
  const auth = getAuthHeaderReat();
  if (!auth) { state.docaLoading = false; renderAll(); return; }
  try {
    const resp = await fetch(`${getApiBaseReat()}/doca44`, { headers: { 'Authorization': auth, 'Accept': 'application/json' } });
    applyDoca44Data(await resp.json(), false);
  } catch (err) {
    state.docaLoading = false;
    renderAll();
    showToast(`Erro ao carregar Doca 44: ${err.message}`);
  }
}

function applyDoca44Data(data, showMsg) {
  state.docaLoading = false;
  state.docaLoaded = true;
  if (!data || data.status !== 'OK') {
    showToast((data && data.msg) || 'Erro na Doca 44.');
    renderAll();
    return;
  }
  if (Array.isArray(data.docaItens)) state.docaItens = data.docaItens;
  if (Array.isArray(data.solicitacoes)) state.docaSols = data.solicitacoes;
  if (data.wmsResp) {
    state.docaLastWmsOk = !!data.wmsOk;
    state.docaLastWmsResp = data.wmsResp;
  }
  if (data.wmsDiag !== undefined) {
    state.docaDiagText = data.wmsDiag;
  }
  if (showMsg && data.msg) showToast(data.msg);
  renderAll();
}

async function diagnosticoWmsDoca() {
  const inp = document.getElementById('doca-diag-doc');
  const doc = inp ? inp.value.trim() : '000002375';
  state.docaDiagDoc = doc;
  state.docaLoading = true;
  renderAll();
  const payload = { doc };
  if (twebReady && typeof twebchannel !== 'undefined') {
    twebchannel.jsToAdvpl('DIAG_WMS_DOCA', JSON.stringify(payload));
    return;
  }
  const auth = getAuthHeaderReat();
  if (!auth) { state.docaLoading = false; renderAll(); return; }
  try {
    const resp = await fetch(`${getApiBaseReat()}/wmsdiag`, {
      method: 'POST',
      headers: { 'Authorization': auth, 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(payload)
    });
    applyDoca44Data(await resp.json(), true);
  } catch (err) {
    state.docaLoading = false;
    state.docaLastWmsOk = false;
    state.docaLastWmsResp = err.message;
    renderAll();
  }
}

async function reenviarSolWms(cod) {
  state.docaLoading = true;
  renderAll();
  const payload = { cod };
  if (twebReady && typeof twebchannel !== 'undefined') {
    twebchannel.jsToAdvpl('REENVIAR_WMS', JSON.stringify(payload));
    return;
  }
  const auth = getAuthHeaderReat();
  if (!auth) { state.docaLoading = false; renderAll(); return; }
  try {
    const resp = await fetch(`${getApiBaseReat()}/wmsreenviar`, {
      method: 'POST',
      headers: { 'Authorization': auth, 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(payload)
    });
    applyDoca44Data(await resp.json(), true);
  } catch (err) {
    state.docaLoading = false;
    state.docaLastWmsOk = false;
    state.docaLastWmsResp = err.message;
    renderAll();
  }
}

async function validarDoca44Item(idx) {
  const item = (state.docaItens || [])[idx];
  if (!item) return;
  const opEl = document.getElementById(`doca-op-${idx}`);
  const qtdEl = document.getElementById(`doca-qtd-${idx}`);
  const op = opEl ? opEl.value.trim() : '';
  const qtd = qtdEl ? Number(qtdEl.value) : 0;
  if (!qtd || qtd <= 0) {
    showToast('Informe uma quantidade válida para armazenar no 01.');
    return;
  }
  const payload = {
    produto: item.produto,
    lote: item.lote || '',
    validade: item.validade || '',
    qtd,
    op
  };
  state.docaLoading = true;
  renderAll();
  if (twebReady && typeof twebchannel !== 'undefined') {
    twebchannel.jsToAdvpl('VALIDAR_DOCA44', JSON.stringify(payload));
    return;
  }
  const auth = getAuthHeaderReat();
  if (!auth) { state.docaLoading = false; renderAll(); return; }
  try {
    const resp = await fetch(`${getApiBaseReat()}/valdoca`, {
      method: 'POST',
      headers: { 'Authorization': auth, 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(payload)
    });
    applyDoca44Data(await resp.json(), true);
  } catch (err) {
    state.docaLoading = false;
    renderAll();
    showToast(`Erro ao validar Doca 44: ${err.message}`);
  }
}
