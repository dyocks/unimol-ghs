// MRP Planejamento: Doca Produção (44 -> 01), Pendentes WMS e Não Solicitados

function isLabReator(reator) {
  return /^LAB/i.test(String(reator || '').trim());
}

function formatQtd6(n) {
  const v = Number(n || 0);
  return v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 6 });
}

function wmsStatusBadge(sit, separado) {
  const s = String(sit || '').toUpperCase();
  if (separado || /FINALIZ|CONCLU|SEPARAD|ATENDID|EXPEDID|ENCERRAD/.test(s)) {
    return `<span class="pill pr-baixa" style="background:#dcfce7;color:#166534;border:1px solid #86efac;">${sit || 'SEPARADA'}</span>`;
  }
  if (/INCONSIST|ERRO/.test(s)) {
    return `<span class="pill pr-alta" style="background:#fee2e2;color:#991b1b;border:1px solid #fca5a5;">${sit}</span>`;
  }
  if (/AGUARD|PEND/.test(s)) {
    return `<span class="pill pr-media" style="background:#fef3c7;color:#92400e;border:1px solid #fcd34d;">${sit}</span>`;
  }
  return `<span class="pill pr-media">${sit || 'PENDENTE'}</span>`;
}

function matchDocaTerm(term, fields) {
  if (!term) return true;
  return fields.some(f => String(f || '').toLowerCase().includes(term));
}

function isWmsNaoEncontrada(sit) {
  return String(sit || '').toUpperCase().includes('NAO_ENCONTRADA');
}

function renderDoca1Rows(doca, sols) {
  const q = String(state.docaSearch1 || '').trim().toLowerCase();
  const docsNaTabela2 = new Set(
    (sols || [])
      .map(s => String(s.doc || s.cod || '').trim())
      .filter(Boolean)
  );
  const rows = doca.map((d, idx) => ({ d, idx })).filter(({ d }) => {
    const docKey = String(d.doc || '').trim();
    if (docKey && docsNaTabela2.has(docKey)) return false;
    return matchDocaTerm(q, [d.produto, d.descricao, d.doc, d.wmsId, d.wmsSituacao, d.lote, d.op]);
  });
  if (state.docaLoading) {
    return '<tr><td colspan="10" style="text-align:center; padding:28px; color:#64748b;">Carregando Doca 44 e status no WMS...</td></tr>';
  }
  if (rows.length === 0) {
    return `<tr><td colspan="10" style="text-align:center; padding:28px; color:#64748b;">${q ? 'Nenhum registro encontrado para a busca.' : 'Nenhum saldo na Doca Produção (44) aguardando validação.'}</td></tr>`;
  }
  return rows.map(({ d, idx }) => {
    const solMatch = sols.find(s => s.produto === d.produto && s.op);
    const defOp = d.op || (solMatch ? solMatch.op : '');
    const pode = !!d.podeValidar || isWmsNaoEncontrada(d.wmsSituacao);
    const qtdSepWms = Number(d.qtdSeparadaWms || d.qtdReq || 0);
    const qtdValSug = Number(d.qtdValidar || d.qtdReq || d.qtd || 0);
    return `
      <tr>
        <td>
          <strong class="op-code">${d.produto}</strong>
          <div class="ghs-card-sub" style="max-width:220px; white-space:normal;">${d.descricao || ''}</div>
        </td>
        <td>
          <strong class="op-code">${d.doc || '—'}</strong>
          ${d.wmsId ? `<div class="ghs-card-sub" style="font-size:0.65rem;" title="${d.wmsId}">${d.wmsId.slice(0, 13)}…</div>` : ''}
        </td>
        <td>${wmsStatusBadge(d.wmsSituacao, d.separadoWms)}</td>
        <td><strong>${d.lote || '—'}</strong></td>
        <td>${formatDateBR(d.validade)}</td>
        <td class="num"><strong>${formatDec(d.qtd)}</strong> ${d.um || ''}</td>
        <td class="num"><strong style="color:${qtdSepWms > 0 ? '#0369a1' : '#94a3b8'};">${qtdSepWms > 0 ? formatQtd6(qtdSepWms) : '—'}</strong> ${qtdSepWms > 0 ? (d.um || '') : ''}</td>
        <td><input type="text" id="doca-op-${idx}" class="f-inp" style="width:130px; padding:4px 8px; font-size:0.78rem;" value="${defOp}" placeholder="Ex: 00039201002" ${pode ? '' : 'disabled'}></td>
        <td class="num"><input type="number" step="0.000001" min="0.000001" max="${qtdValSug}" id="doca-qtd-${idx}" class="f-inp" style="width:96px; padding:4px 8px; font-size:0.78rem;" value="${qtdValSug.toFixed(6)}" ${pode ? '' : 'disabled'}></td>
        <td>
          ${pode
            ? `<button type="button" class="btn-ghs btn-ghs-primary btn-ghs-sm" onclick="validarDoca44Item(${idx})">Validar → 01</button>`
            : `<button type="button" class="btn-ghs btn-ghs-sm" disabled title="Aguardando separação no WMS (${d.wmsSituacao || 'PENDENTE'})" style="opacity:0.55; cursor:not-allowed;">Aguard. Logística</button>`}
        </td>
      </tr>
    `;
  }).join('');
}

function renderDoca2Rows(sols) {
  const q = String(state.docaSearch2 || '').trim().toLowerCase();
  const rows = sols.filter(s =>
    matchDocaTerm(q, [s.doc, s.cod, s.wmsId, s.op, s.produto, s.descricao, s.lote, s.armOrig, s.armDest, s.wmsSituacao, s.status])
  );
  if (rows.length === 0) {
    return `<tr><td colspan="9" style="text-align:center; padding:24px; color:#64748b;">${q ? 'Nenhum registro encontrado para a busca.' : 'Nenhuma requisição pendente de atuação da Logística.'}</td></tr>`;
  }
  return rows.map(s => `
    <tr>
      <td>
        <strong class="op-code">${s.tipo === 'WMS' ? s.doc : '#' + s.cod}</strong>
        <div class="ghs-card-sub" style="font-size:0.65rem;">${s.tipo === 'WMS' ? (s.wmsId ? `ID: ${s.wmsId.slice(0, 13)}…` : 'MATA261 → DBZ') : 'MATA311'}</div>
      </td>
      <td>${formatDateBR(s.data)}</td>
      <td><strong>${s.op || '—'}</strong></td>
      <td>
        <strong class="op-code">${s.produto}</strong>
        <div class="ghs-card-sub">${s.descricao || ''}</div>
      </td>
      <td><strong>${s.lote || '—'}</strong></td>
      <td><strong>${s.armOrig}</strong> → <strong>${s.armDest}</strong></td>
      <td class="num"><strong>${formatQtd6(s.qtd)}</strong> ${s.um || ''}</td>
      <td>${wmsStatusBadge(s.wmsSituacao || s.status, false)}</td>
      <td>
        ${s.tipo === 'WMS'
          ? `<div style="display:flex; gap:6px; flex-wrap:wrap;">
              <button type="button" class="btn-ghs btn-ghs-sm" onclick="diagDocaNum('${s.doc}')">Ver no WMS</button>
              ${isWmsNaoEncontrada(s.wmsSituacao || s.status)
                ? `<button type="button" class="btn-ghs btn-ghs-sm" style="border-color:#fca5a5; color:#dc2626; background:#fef2f2; font-weight:700;" onclick="abrirModalExcluirReqDoca('${s.doc}', 'WMS')">Excluir no Protheus</button>`
                : ''}
            </div>`
          : `<div style="display:flex; gap:6px; flex-wrap:wrap;">
              <button type="button" class="btn-ghs btn-ghs-primary btn-ghs-sm" onclick="reenviarSolWms('${s.cod}')">Enviar p/ WMS</button>
              ${isWmsNaoEncontrada(s.wmsSituacao || s.status)
                ? `<button type="button" class="btn-ghs btn-ghs-sm" style="border-color:#fca5a5; color:#dc2626; background:#fef2f2; font-weight:700;" onclick="abrirModalExcluirReqDoca('${s.cod}', 'MATA311')">Excluir no Protheus</button>`
                : ''}
            </div>`}
      </td>
    </tr>
  `).join('');
}

function renderDocaLabRows(labItens, sols) {
  const q = String(state.docaSearchLab || '').trim().toLowerCase();
  const rows = (labItens || []).map((d, idx) => ({ d, idx })).filter(({ d }) =>
    matchDocaTerm(q, [d.produto, d.descricao, d.doc, d.wmsId, d.wmsSituacao, d.lote, d.op])
  );
  if (rows.length === 0) {
    return `<tr><td colspan="10" style="text-align:center; padding:24px; color:#64748b;">${q ? 'Nenhum registro encontrado para a busca.' : 'Nenhum material no Laboratório (18) aguardando validação.'}</td></tr>`;
  }
  return rows.map(({ d, idx }) => {
    const solMatch = sols.find(s => s.produto === d.produto && s.op);
    const defOp = d.op || (solMatch ? solMatch.op : '');
    const pode = !!d.podeValidar;
    const qtdSepWms = Number(d.qtdSeparadaWms || d.qtdReq || 0);
    const qtdValSug = Number(d.qtdValidar || d.qtdReq || d.qtd || 0);
    return `
      <tr>
        <td>
          <strong class="op-code">${d.produto}</strong>
          <div class="ghs-card-sub" style="max-width:220px; white-space:normal;">${d.descricao || ''}</div>
        </td>
        <td>
          <strong class="op-code">${d.doc || '—'}</strong>
          ${d.wmsId ? `<div class="ghs-card-sub" style="font-size:0.65rem;" title="${d.wmsId}">${d.wmsId.slice(0, 13)}…</div>` : ''}
        </td>
        <td>${wmsStatusBadge(d.wmsSituacao, d.separadoWms)}</td>
        <td><strong>${d.lote || '—'}</strong></td>
        <td>${formatDateBR(d.validade)}</td>
        <td class="num"><strong>${formatDec(d.qtd)}</strong> ${d.um || ''}</td>
        <td class="num"><strong style="color:${qtdSepWms > 0 ? '#0369a1' : '#94a3b8'};">${qtdSepWms > 0 ? formatQtd6(qtdSepWms) : '—'}</strong> ${qtdSepWms > 0 ? (d.um || '') : ''}</td>
        <td><input type="text" id="doca-lab-op-${idx}" class="f-inp" style="width:130px; padding:4px 8px; font-size:0.78rem;" value="${defOp}" placeholder="Ex: 00038801001" ${pode ? '' : 'disabled'}></td>
        <td class="num"><input type="number" step="0.000001" min="0.000001" max="${qtdValSug}" id="doca-lab-qtd-${idx}" class="f-inp" style="width:96px; padding:4px 8px; font-size:0.78rem;" value="${qtdValSug.toFixed(6)}" ${pode ? '' : 'disabled'}></td>
        <td>
          ${pode
            ? `<button type="button" class="btn-ghs btn-ghs-primary btn-ghs-sm" onclick="validarLab18Item(${idx})">Validar → 18</button>`
            : `<button type="button" class="btn-ghs btn-ghs-sm" disabled title="Aguardando separação no WMS (${d.wmsSituacao || 'PENDENTE'})" style="opacity:0.55; cursor:not-allowed;">Aguard. Logística</button>`}
        </td>
      </tr>
    `;
  }).join('');
}

function renderDoca3Rows(naoSol) {
  const q = String(state.docaSearch3 || '').trim().toLowerCase();
  const rows = naoSol.map((n, idx) => ({ n, idx })).filter(({ n }) =>
    matchDocaTerm(q, [n.op, n.reator, n.produto, n.descricao, n.armSug])
  );
  if (rows.length === 0) {
    return `<tr><td colspan="9" style="text-align:center; padding:24px; color:#64748b;">${q ? 'Nenhum registro encontrado para a busca.' : 'Nenhum componente pendente de solicitação para a Logística.'}</td></tr>`;
  }
  return rows.map(({ n, idx }) => {
    const isLab = isLabReator(n.reator);
    const lblSol = isLab ? `Solicitar p/ ${String(n.reator).trim().toLowerCase()}` : 'Solicitar p/ 44';
    const destArm = isLab ? '18' : '44';
    return `
    <tr>
      <td><strong class="op-code">${n.op}</strong></td>
      <td>${n.reator || '—'}</td>
      <td>
        <strong class="op-code">${n.produto}</strong>
        <div class="ghs-card-sub" style="max-width:220px; white-space:normal;">${n.descricao || ''}</div>
      </td>
      <td class="num">${formatQtd6(n.saldo01)}</td>
      <td class="num"><strong style="color:#dc2626;">${formatQtd6(n.falta)}</strong> ${n.um || ''}</td>
      <td class="num" style="font-size:0.74rem; color:#475569;">${formatQtd6(n.saldoLog02)} / ${formatQtd6(n.saldoLog03)} / ${formatQtd6(n.saldoLog04)} / ${formatQtd6(n.saldoLog10)}</td>
      <td>
        <select id="doca-ns-arm-${idx}" class="f-inp" style="width:68px; padding:4px; font-size:0.76rem;">
          <option value="02" ${n.armSug === '02' ? 'selected' : ''}>02</option>
          <option value="03" ${n.armSug === '03' ? 'selected' : ''}>03</option>
          <option value="04" ${n.armSug === '04' ? 'selected' : ''}>04</option>
          <option value="10" ${n.armSug === '10' ? 'selected' : ''}>10</option>
        </select>
      </td>
      <td class="num"><input type="number" step="0.000001" min="0.000001" id="doca-ns-qtd-${idx}" class="f-inp" style="width:96px; padding:4px 6px; font-size:0.76rem;" value="${Number(n.falta).toFixed(6)}"></td>
      <td><button type="button" class="btn-ghs ${isLab ? '' : 'btn-ghs-primary'} btn-ghs-sm" style="${isLab ? 'border-color:#7c3aed; color:#6d28d9; background:#f5f3ff;' : ''}" onclick="solicitarNaoSolDoca(${idx}, '${destArm}')">${lblSol}</button></td>
    </tr>
  `;
  }).join('');
}

function setDocaSearch(tabela, valor) {
  state[`docaSearch${tabela}`] = valor;
  const tbody = document.getElementById(`doca-tbody-${tabela}`);
  if (!tbody) { renderAll(); return; }
  if (tabela === 1) tbody.innerHTML = renderDoca1Rows(state.docaItens || [], state.docaSols || []);
  else if (tabela === 'Lab') tbody.innerHTML = renderDocaLabRows(state.docaLabItens || [], state.docaSols || []);
  else if (tabela === 2) tbody.innerHTML = renderDoca2Rows(state.docaSols || []);
  else if (tabela === 3) tbody.innerHTML = renderDoca3Rows(state.docaNaoSol || []);
}

function renderDoca44(secao = 'all') {
  const doca = state.docaItens || [];
  const labItens = state.docaLabItens || [];
  const sols = state.docaSols || [];
  const naoSol = state.docaNaoSol || [];
  const prontosCount = doca.filter(d => d.podeValidar).length;
  const esc = (s) => String(s || '').replace(/"/g, '&quot;');
  const sec = secao || 'all';
  const showAll = (sec === 'all');
  const showLab = showAll ? (labItens.length > 0 || sols.some(s => String(s.armDest) === '18')) : (sec === 'lab');
  const showProd = showAll || sec === 'prod';
  const showPend = showAll || sec === 'pend';
  const showBuf = showAll || sec === 'buffer';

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
    <div class="kpi-grid-5" style="grid-template-columns:repeat(4, 1fr);">
      <div class="kpi-btn"><span class="kpi-lbl">Separados na Doca 44 (Prontos p/ 01)</span><span class="kpi-val c-blue">${prontosCount} / ${doca.length}</span></div>
      <div class="kpi-btn"><span class="kpi-lbl">Pendentes na Logística (WMS)</span><span class="kpi-val c-amber">${sols.length}</span></div>
      <div class="kpi-btn"><span class="kpi-lbl">Não Solicitados (Falta no 01)</span><span class="kpi-val" style="color:#dc2626;">${naoSol.length}</span></div>
      <div class="kpi-btn" style="flex-direction:row; justify-content:space-between; align-items:center; gap:8px;">
        <div><span class="kpi-lbl">Fluxo / Diagnóstico</span><div style="font-size:0.78rem; font-weight:700; color:#334155;">02/03/04/10 → 44 → 01</div></div>
        <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap; justify-content:flex-end;">
          <input type="text" id="doca-diag-doc" class="f-inp" style="width:92px; padding:4px 6px; font-size:0.75rem;" value="${state.docaDiagDoc || '000002375'}" placeholder="Doc SD3">
          <button type="button" class="btn-ghs btn-ghs-sm" onclick="diagnosticoWmsDoca()">Diag. WMS</button>
          <button type="button" class="btn-ghs btn-ghs-sm" onclick="loadDoca44Protheus()">Atualizar</button>
        </div>
      </div>
    </div>

    ${showLab ? `
    <div class="ghs-card" style="border-color:#c4b5fd;">
      <div class="ghs-card-head" style="background:#f5f3ff;">
        <div>
          <div class="ghs-card-title" style="color:#5b21b6;">1. Material no Laboratório (Armazém 18) — Validar e Armazenar no 18</div>
          <div class="ghs-card-sub">Solicitações de OPs de Laboratório (LAB*) direcionadas ao Armazém 18</div>
        </div>
        <input type="text" class="f-inp" style="max-width:260px;" value="${esc(state.docaSearchLab)}" oninput="setDocaSearch('Lab', this.value)" placeholder="Buscar produto, doc, lote ou OP...">
      </div>
      <div class="tbl-wrap">
        <table class="ghs-table">
          <thead>
            <tr>
              <th>Produto</th>
              <th>Req. / Doc WMS</th>
              <th>Status WMS</th>
              <th>Lote</th>
              <th>Validade</th>
              <th class="num">Disponível (18)</th>
              <th class="num">Qtd Separada WMS</th>
              <th>OP Laboratório</th>
              <th class="num">Qtd Validar</th>
              <th>Ação</th>
            </tr>
          </thead>
          <tbody id="doca-tbody-Lab">
            ${renderDocaLabRows(labItens, sols)}
          </tbody>
        </table>
      </div>
    </div>` : ''}

    ${showProd ? `<div class="ghs-card">
      <div class="ghs-card-head">
        <div>
          <div class="ghs-card-title">1. Material na Doca Produção (Armazém 44) — Validar e Armazenar no 01</div>
          <div class="ghs-card-sub">Só libera <strong>Validar → 01</strong> após confirmação de separação no WMS SaaS</div>
        </div>
        <input type="text" class="f-inp" style="max-width:260px;" value="${esc(state.docaSearch1)}" oninput="setDocaSearch(1, this.value)" placeholder="Buscar produto, doc, lote ou OP...">
      </div>
      <div class="tbl-wrap">
        <table class="ghs-table">
          <thead>
            <tr>
              <th>Produto</th>
              <th>Req. / Doc WMS</th>
              <th>Status WMS</th>
              <th>Lote</th>
              <th>Validade</th>
              <th class="num">Disponível (44)</th>
              <th class="num">Qtd Separada WMS</th>
              <th>OP p/ Reservar no 01</th>
              <th class="num">Qtd Validar</th>
              <th>Ação</th>
            </tr>
          </thead>
          <tbody id="doca-tbody-1">
            ${renderDoca1Rows(doca, sols)}
          </tbody>
        </table>
      </div>
    </div>` : ''}

    ${showPend ? `<div class="ghs-card">
      <div class="ghs-card-head">
        <div>
          <div class="ghs-card-title">2. Pendentes de Atuação da Logística (02/03/04/10 → Doca 44)</div>
          <div class="ghs-card-sub">Requisições abertas no WMS SaaS / MATA311 aguardando separação pela Logística</div>
        </div>
        <input type="text" class="f-inp" style="max-width:260px;" value="${esc(state.docaSearch2)}" oninput="setDocaSearch(2, this.value)" placeholder="Buscar req., OP, produto ou lote...">
      </div>
      <div class="tbl-wrap">
        <table class="ghs-table">
          <thead>
            <tr>
              <th>Nº Requisição</th>
              <th>Data</th>
              <th>OP Solicitante</th>
              <th>Produto</th>
              <th>Lote</th>
              <th>Origem → Destino</th>
              <th class="num">Qtd Solicitada</th>
              <th>Status WMS</th>
              <th>Ação</th>
            </tr>
          </thead>
          <tbody id="doca-tbody-2">
            ${renderDoca2Rows(sols)}
          </tbody>
        </table>
      </div>
    </div>` : ''}

    ${showBuf ? `<div class="ghs-card">
      <div class="ghs-card-head">
        <div>
          <div class="ghs-card-title">3. Ainda Não Solicitados à Logística (Falta no Armazém 01 / Buffer)</div>
          <div class="ghs-card-sub">Componentes de OPs em aberto com falta de saldo no 01 que ainda não possuem requisição para a Doca 44</div>
        </div>
        <input type="text" class="f-inp" style="max-width:260px;" value="${esc(state.docaSearch3)}" oninput="setDocaSearch(3, this.value)" placeholder="Buscar OP, reator ou produto...">
      </div>
      <div class="tbl-wrap">
        <table class="ghs-table">
          <thead>
            <tr>
              <th>OP</th>
              <th>Reator</th>
              <th>Produto</th>
              <th class="num">Saldo 01</th>
              <th class="num">Falta Solicitar</th>
              <th class="num">Disp. 02 / 03 / 04 / 10</th>
              <th>Origem</th>
              <th class="num">Qtd Solicitar</th>
              <th>Ação</th>
            </tr>
          </thead>
          <tbody id="doca-tbody-3">
            ${renderDoca3Rows(naoSol)}
          </tbody>
        </table>
      </div>
    </div>` : ''}
  `;
}

async function loadDoca44Protheus() {
  state.docaLoading = true;
  if (state.activeTab === 'doca' || state.activeTab === 'doca_prod' || state.activeTab === 'doca_buffer' || state.activeTab === 'doca_pend' || state.activeTab === 'doca_lab') renderAll();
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

function applyDoca44Data(rawData, showMsg) {
  const data = typeof fixMojibakeDeep === 'function' ? fixMojibakeDeep(rawData) : rawData;
  state.docaLoading = false;
  state.docaLoaded = true;
  if (!data || data.status !== 'OK') {
    const errMsg = (data && data.msg) || 'Erro na Doca 44.';
    state.docaLastWmsOk = false;
    state.docaLastWmsResp = errMsg;
    showToast(errMsg);
    renderAll();
    return;
  }
  if (Array.isArray(data.docaItens)) state.docaItens = data.docaItens;
  if (Array.isArray(data.labItens)) state.docaLabItens = data.labItens;
  if (Array.isArray(data.solicitacoes)) state.docaSols = data.solicitacoes;
  if (Array.isArray(data.naoSolicitados)) state.docaNaoSol = data.naoSolicitados;
  if (data.wmsResp) {
    state.docaLastWmsOk = !!data.wmsOk;
    state.docaLastWmsResp = data.wmsResp;
  } else if (showMsg && data.msg) {
    state.docaLastWmsOk = true;
    state.docaLastWmsResp = data.msg;
  }
  if (data.wmsDiag !== undefined) {
    state.docaDiagText = data.wmsDiag;
  }
  if (showMsg && data.msg) showToast(data.msg);
  renderAll();
}

function diagDocaNum(doc) {
  state.docaDiagDoc = doc;
  const inp = document.getElementById('doca-diag-doc');
  if (inp) inp.value = doc;
  diagnosticoWmsDoca();
}

async function diagnosticoWmsDoca() {
  const inp = document.getElementById('doca-diag-doc');
  const doc = inp ? inp.value.trim() : (state.docaDiagDoc || '000002375');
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

async function solicitarNaoSolDoca(idx, armDest) {
  const item = (state.docaNaoSol || [])[idx];
  if (!item) return;
  const armEl = document.getElementById(`doca-ns-arm-${idx}`);
  const qtdEl = document.getElementById(`doca-ns-qtd-${idx}`);
  const armOrig = armEl ? armEl.value : item.armSug || '04';
  const qtd = qtdEl ? Number(qtdEl.value) : Number(item.falta || 0);
  if (!qtd || qtd <= 0) {
    showToast('Informe uma quantidade válida para solicitar.');
    return;
  }
  const destEff = armDest || (isLabReator(item.reator) ? '18' : '44');
  const payload = { op: item.op, produto: item.produto, armOrig, qtd, armDest: destEff };
  state.docaLoading = true;
  renderAll();
  if (twebReady && typeof twebchannel !== 'undefined') {
    twebchannel.jsToAdvpl('SOL_TRANSF', JSON.stringify(payload));
    return;
  }
  const auth = getAuthHeaderReat();
  if (!auth) { state.docaLoading = false; renderAll(); return; }
  try {
    const resp = await fetch(`${getApiBaseReat()}/soltransf`, {
      method: 'POST',
      headers: { 'Authorization': auth, 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(payload)
    });
    const res = await resp.json();
    state.docaLastWmsOk = res.status === 'OK';
    state.docaLastWmsResp = res.wmsResp || res.msg || '';
    showToast(state.docaLastWmsResp || (res.status === 'OK' ? 'Solicitação enviada.' : 'Erro ao solicitar.'));
    await loadDoca44Protheus();
  } catch (err) {
    state.docaLoading = false;
    state.docaLastWmsOk = false;
    state.docaLastWmsResp = err.message;
    renderAll();
  }
}

function fecharModalExcluirReqDoca() {
  const m = document.getElementById('doca-exc-req-modal');
  if (m) m.classList.remove('open');
}

function executarExcluirReqDoca(doc, tipo) {
  fecharModalExcluirReqDoca();
  state.docaLoading = true;
  renderAll();
  const payload = { doc, tipo };
  if (twebReady && typeof twebchannel !== 'undefined') {
    showToast(`Excluindo requisição ${doc} no Protheus...`);
    twebchannel.jsToAdvpl('EXC_REQ_DOCA', JSON.stringify(payload));
    return;
  }
  state.docaLoading = false;
  renderAll();
  showToast('Abra pelo Protheus (U_PCPREAT) para excluir a requisição.');
}

function abrirModalExcluirReqDoca(doc, tipo) {
  const safeDoc = String(doc || '').replace(/[^a-zA-Z0-9_-]/g, '');
  const safeTipo = String(tipo || 'WMS').replace(/[^a-zA-Z0-9_-]/g, '');
  let modal = document.getElementById('doca-exc-req-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'doca-exc-req-modal';
    modal.className = 'modal-wrap';
    modal.style.zIndex = '1050';
    modal.innerHTML = `
      <div class="modal-card" style="max-width:460px; width:92vw; border-radius:12px; overflow:hidden;">
        <div class="ghs-card-head" style="background:#991b1b; color:#fff;">
          <div>
            <div class="ghs-card-title" style="color:#fff;">Excluir Requisição no Protheus</div>
            <div class="ghs-card-sub" style="color:#fecaca;">Status: NAO_ENCONTRADA_WMS</div>
          </div>
          <button type="button" class="btn-ghs btn-ghs-sm" onclick="fecharModalExcluirReqDoca()">Fechar</button>
        </div>
        <div style="padding:18px 20px; display:flex; flex-direction:column; gap:12px; font-size:0.9rem; color:#1e293b;">
          <div id="doca-exc-req-msg"></div>
          <div style="background:#fef2f2; border:1px solid #fecaca; border-radius:8px; padding:10px 14px; font-size:0.83rem; color:#7f1d1d;">
            Isso irá estornar os movimentos <strong>RE4/DE4</strong> na <code>SD3</code> e devolver o saldo ao armazém de origem (<code>SB2</code> / <code>SB8</code>).
          </div>
          <div style="display:flex; justify-content:flex-end; gap:8px; margin-top:4px;">
            <button type="button" class="btn-ghs" onclick="fecharModalExcluirReqDoca()">Cancelar</button>
            <button type="button" id="doca-exc-req-ok" class="btn-ghs" style="background:#dc2626; border-color:#dc2626; color:#fff; font-weight:700;">Confirmar Exclusão</button>
          </div>
        </div>
      </div>
    `;
    modal.addEventListener('click', (e) => {
      if (e.target === modal) fecharModalExcluirReqDoca();
    });
    document.body.appendChild(modal);
  }
  const msgEl = document.getElementById('doca-exc-req-msg');
  if (msgEl) {
    msgEl.innerHTML = `Deseja excluir/estornar a requisição <strong>${safeDoc}</strong> no Protheus?`;
  }
  const okBtn = document.getElementById('doca-exc-req-ok');
  if (okBtn) {
    okBtn.onclick = () => executarExcluirReqDoca(safeDoc, safeTipo);
  }
  modal.classList.add('open');
}

async function validarLab18Item(idx) {
  const item = (state.docaLabItens || [])[idx];
  if (!item) return;
  if (!item.podeValidar) {
    showToast(`Bloqueado: requisição ${item.doc || ''} ainda não foi separada no WMS (${item.wmsSituacao || 'PENDENTE'}).`);
    return;
  }
  const opEl = document.getElementById(`doca-lab-op-${idx}`);
  const qtdEl = document.getElementById(`doca-lab-qtd-${idx}`);
  const op = opEl ? opEl.value.trim() : '';
  const qtd = qtdEl ? Number(qtdEl.value) : 0;
  if (!qtd || qtd <= 0) {
    showToast('Informe uma quantidade válida para validar no Armazém 18.');
    return;
  }
  showToast(`Material ${item.produto} (${formatQtd6(qtd)}) confirmado no Laboratório (Armazém 18) para OP ${op || '—'}.`);
  await loadDoca44Protheus();
}

async function validarDoca44Item(idx) {
  const item = (state.docaItens || [])[idx];
  if (!item) return;
  if (!item.podeValidar && !isWmsNaoEncontrada(item.wmsSituacao)) {
    showToast(`Bloqueado: requisição ${item.doc || ''} ainda não foi separada no WMS (${item.wmsSituacao || 'PENDENTE'}).`);
    return;
  }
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
    op,
    doc: item.doc || ''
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
