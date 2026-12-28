// MRP Planejamento: Reservas & Empenhos (SC0 / SD4)

function getResStatusKey(op) {
  const emp = Number(op.qtdEmpenhos || 0);
  const res = Number(op.qtdReservas || 0);
  if (emp > 0) return isOpEmpenhoParcial(op) ? 'PARCIAL' : 'EMPENHADA';
  if (res > 0) return isOpReservaParcial(op) ? 'RES_PARCIAL' : 'RESERVADA';
  return 'PENDENTE';
}

function getResFilteredOps() {
  const q = (state.resSearch || '').trim().toLowerCase();
  return state.ops.filter(o => {
    if (o.status === 'Concluída') return false;
    const emp = Number(o.qtdEmpenhos || 0);
    const res = Number(o.qtdReservas || 0);
    const parcial = isOpEmpenhoParcial(o);
    const resParcial = isOpReservaParcial(o);
    if (state.resStatusFilter === 'RESERVADA' && (res === 0 || resParcial)) return false;
    if (state.resStatusFilter === 'RES_PARCIAL' && (res === 0 || !resParcial)) return false;
    if (state.resStatusFilter === 'EMPENHADA' && (emp === 0 || parcial)) return false;
    if (state.resStatusFilter === 'PARCIAL' && (emp === 0 || !parcial)) return false;
    if (state.resStatusFilter === 'PENDENTE' && (emp > 0 || res > 0)) return false;
    if (q && !o.id.toLowerCase().includes(q) && !o.produto.toLowerCase().includes(q) && !(o.reator || '').toLowerCase().includes(q) && !o.lote.toLowerCase().includes(q)) {
      return false;
    }
    return true;
  });
}

function renderResOpsRows(list) {
  if (list.length === 0) {
    return '<tr><td colspan="4" style="text-align:center; padding:24px; color:#64748b;">Nenhuma OP encontrada.</td></tr>';
  }
  return list.map(op => {
    const isSel = state.resSelectedOpId === op.id;
    return `
      <tr onclick="selectResOp('${op.id}')" style="cursor:pointer; ${isSel ? 'background:#eff6ff;' : ''}">
        <td>
          <div class="op-code">${op.id}</div>
          <div class="ghs-card-sub">${op.lote}</div>
        </td>
        <td>
          <strong style="font-size:0.78rem;">${op.produto}</strong>
          <div class="ghs-card-sub">Reator: ${op.reator || '—'} • Buf: ${op.armazem || '—'}</div>
        </td>
        <td>${getOpReservaBadge(op)}</td>
        <td><span class="pill ${statusClass(op.status)}">${op.status}</span></td>
      </tr>
    `;
  }).join('');
}

function renderResDetailPanel() {
  if (!state.resSelectedOpId) {
    return `<div style="padding:48px 20px; text-align:center; color:#64748b;">Selecione uma OP na lista ao lado para gerenciar as reservas no Armazém <strong>01</strong> e no <strong>Buffer do Reator</strong>.</div>`;
  }
  const op = state.ops.find(o => o.id === state.resSelectedOpId);
  if (state.resLoading) {
    return `<div style="padding:48px 20px; text-align:center; color:#64748b;">Carregando componentes, saldos e reservas da OP ${state.resSelectedOpId}...</div>`;
  }
  const det = state.resOpDetail;
  if (!det || det.op !== state.resSelectedOpId) {
    return `<div style="padding:36px 20px; text-align:center; color:#64748b;">Não foi possível carregar os detalhes da OP ${state.resSelectedOpId}. <button type="button" class="btn-ghs btn-ghs-sm" onclick="selectResOp('${state.resSelectedOpId}')">Tentar novamente</button></div>`;
  }
  const armBuf = det.armazemBuf || (op ? op.armazem : '') || '';
  const itens = Array.isArray(det.itens) ? det.itens : [];
  const totalRes = itens.reduce((s, i) => s + (Array.isArray(i.reservas) ? i.reservas.length : 0), 0);

  return `
    <div style="padding:12px 16px; background:#f8fafc; border-bottom:1px solid var(--border); display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
      <div>
        <div style="font-size:0.88rem; font-weight:800; color:#0f172a;">${det.op} ${op ? `• ${op.produto}` : ''}</div>
        <div class="ghs-card-sub">Reator: <strong>${det.reator || '—'}</strong> • Armazém Buffer: <strong>${armBuf || '—'}</strong> • Armazém Padrão: <strong>01</strong></div>
      </div>
      <div style="display:flex; gap:8px; align-items:center;">
        ${op ? getOpReservaBadge(op) : ''}
        ${totalRes > 0 ? `<button type="button" class="btn-ghs btn-ghs-sm" style="border-color:#fca5a5; color:#dc2626;" onclick="estornarReservaItem('${det.op}', 0)">Derrubar Todas (${totalRes})</button>` : ''}
      </div>
    </div>
    <div class="tbl-wrap">
      <table class="ghs-table">
        <thead>
          <tr>
            <th>Componente</th>
            <th class="num">Necessário</th>
            <th class="num">Disp. Arm. 01</th>
            <th class="num">Disp. Buf (${armBuf || '--'})</th>
            <th class="num">Empenhado (SD4)</th>
            <th>Reservas (SC0)</th>
            <th>Ações</th>
          </tr>
        </thead>
        <tbody>
          ${itens.length === 0 ? `<tr><td colspan="7" style="text-align:center; padding:24px; color:#64748b;">Nenhum componente na estrutura (SG1), SD4 ou SC0 para esta OP.</td></tr>` : itens.map((it, idx) => {
            const s01 = Number(it.saldo01 || 0);
            const sBuf = Number(it.saldoBuf || 0);
            const faltante = Math.max(0, Number(it.qtdNec || 0) - Number(it.qtdEmp || 0) - Number(it.qtdRes || 0));
            const bufResPermitido = !!armBuf && armBuf !== '01' && !['97', '98', '99'].includes(String(armBuf).toUpperCase());
            const defaultArm = (s01 > 0 || !bufResPermitido) ? '01' : armBuf;
            const maxDisp = defaultArm === '01' ? s01 : sBuf;
            const sugQtd = faltante > 0 ? Math.min(faltante, maxDisp > 0 ? maxDisp : faltante) : 0;
            const reservas = Array.isArray(it.reservas) ? it.reservas : [];
            const sols = Array.isArray(it.solicitacoes) ? it.solicitacoes : [];
            const isPI = String(it.tipo || '').toUpperCase() === 'PI';
            const jaReservado = faltante <= 0.000001;
            const canRes = !isPI && (s01 > 0 || (bufResPermitido && sBuf > 0)) && faltante > 0.000001;
            const logArms = [
              { cod: '02', lbl: '02 (Inflam.)', sld: Number(it.saldoLog02 || 0) },
              { cod: '03', lbl: '03 (Almox.)', sld: Number(it.saldoLog03 || 0) },
              { cod: '04', lbl: '04 (MP)', sld: Number(it.saldoLog04 || 0) },
              { cod: '10', lbl: '10 (Embal.)', sld: Number(it.saldoLog10 || 0) }
            ].filter(a => a.sld > 0);
            const sDoca44 = Number(it.saldoDoca44 || 0);
            const totSolicitado = sols.reduce((s, sl) => s + Number(sl.qtd || 0), 0);
            const faltaSolicitar = Math.max(0, faltante - totSolicitado - sDoca44);
            const sugSol = logArms.length > 0 ? Math.min(faltaSolicitar, logArms[0].sld) : 0;
            return `
              <tr>
                <td>
                  <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                    <strong class="op-code">${it.produto}</strong>
                    ${isPI ? '<span class="pill st-prog" style="font-size:0.66rem;">PI</span>' : ''}
                    <button type="button" class="btn-ghs btn-ghs-sm" style="padding:1px 7px; height:22px; font-size:0.66rem;" onclick="event.stopPropagation();openKardexPopup('${it.produto}', '${String(it.descricao || '').replace(/'/g, "\\'")}')" title="Abrir Kardex por Lote deste produto">Kardex</button>
                  </div>
                  <div class="ghs-card-sub" style="max-width:220px; white-space:normal;">${it.descricao || ''}</div>
                </td>
                <td class="num"><strong>${formatDec(it.qtdNec)}</strong> ${it.um || ''}</td>
                <td class="num" style="color:${s01 > 0 ? '#059669' : '#94a3b8'}; font-weight:700;">${formatDec(s01)}</td>
                <td class="num" style="color:${sBuf > 0 ? '#0284c7' : '#94a3b8'}; font-weight:700;">${armBuf && armBuf !== '01' ? formatDec(sBuf) : '—'}</td>
                <td class="num">${Number(it.qtdEmp || 0) > 0 ? `<span class="pill st-conc">${formatDec(it.qtdEmp)}</span>` : '<span class="ghs-card-sub">0,00</span>'}</td>
                <td>
                  ${reservas.length === 0 ? `<span class="ghs-card-sub">${isPI ? 'Produto Intermediário' : 'Sem reserva'}</span>` : reservas.map(r => `
                    <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; padding:3px 6px; margin-bottom:4px; border-radius:6px; background:#eff6ff; border:1px solid #bfdbfe; font-size:0.72rem;">
                      <span><strong>#${r.num}</strong> • Arm ${r.armazem}${r.lote ? ` • Lt ${r.lote}` : ''} • <strong>${formatDec(r.qtd)}</strong></span>
                      <button type="button" class="btn-ghs btn-ghs-sm" style="padding:1px 6px; font-size:0.68rem; border-color:#fca5a5; color:#dc2626;" onclick="estornarReservaItem('${det.op}', ${r.recno})" title="Derrubar esta reserva">Derrubar</button>
                    </div>
                  `).join('')}
                </td>
                <td>
                  ${isPI
                    ? `<span class="pill st-conc" title="Produto Intermediário (PI) não necessita reserva/empenho">✓ OK • Produto Intermediário</span>`
                    : Number(it.qtdNec || 0) <= 0.000001
                      ? `<span class="pill st-conc" title="Quantidade necessária zerada (desconsiderada no cálculo)">✓ OK • Qtd 0</span>`
                      : Number(it.qtdEmp || 0) > 0
                      ? `<span class="pill st-conc" title="Item já empenhado na SD4">✓ OK</span>`
                      : jaReservado
                        ? `<span class="pill st-prog" title="Item já reservado na SC0">✓ Reservado</span>`
                        : canRes ? `
                    <div style="display:flex; gap:4px; align-items:center; flex-wrap:nowrap;">
                      <select id="res-arm-${idx}" class="f-sel" style="width:74px; padding:4px 6px; font-size:0.74rem;">
                        <option value="01" ${defaultArm === '01' ? 'selected' : ''}>01</option>
                        ${bufResPermitido ? `<option value="${armBuf}" ${defaultArm === armBuf ? 'selected' : ''}>${armBuf}</option>` : ''}
                      </select>
                      <input type="number" step="0.000001" min="0.000001" id="res-qtd-${idx}" class="f-inp" style="width:92px; padding:4px 6px; font-size:0.74rem;" value="${sugQtd > 0 ? Number(sugQtd.toFixed(6)) : ''}" placeholder="Qtd">
                      <button type="button" class="btn-ghs btn-ghs-primary btn-ghs-sm" onclick="criarReservaItem('${det.op}', '${it.produto}', ${idx})">Reservar</button>
                    </div>
                  ` : `
                    <div style="display:flex; flex-direction:column; gap:4px;">
                      ${sDoca44 > 0 ? `<a href="#" onclick="setActiveTab('doca');return false;" class="pill st-prog" style="text-decoration:none;">Na Doca 44: ${formatDec(sDoca44)} (Validar)</a>` : ''}
                      ${sols.map(sl => `<span class="pill pr-media" title="Solicitação MATA311 em aberto">Sol. #${sl.cod} (${sl.armOrig}→44): ${formatDec(sl.qtd)}</span>`).join('')}
                      ${logArms.length > 0 && faltaSolicitar > 0.000001 ? (() => {
                        const isLab = /^LAB/i.test(String(det.reator || '').trim());
                        const lblBtn = isLab ? `Solicitar p/ ${String(det.reator).trim().toLowerCase()}` : 'Solicitar p/ 44';
                        return `
                        <div style="display:flex; gap:4px; align-items:center; flex-wrap:nowrap;">
                          <select id="sol-arm-${idx}" class="f-sel" style="width:104px; padding:4px 6px; font-size:0.72rem;">
                            ${logArms.map(a => `<option value="${a.cod}">${a.lbl}: ${formatDec(a.sld)}</option>`).join('')}
                          </select>
                          <input type="number" step="0.000001" min="0.000001" id="sol-qtd-${idx}" class="f-inp" style="width:80px; padding:4px 6px; font-size:0.72rem;" value="${sugSol > 0 ? Number(sugSol.toFixed(6)) : ''}" placeholder="Qtd">
                          <button type="button" class="btn-ghs btn-ghs-sm" style="border-color:#f59e0b; color:#b45309; background:#fffbeb;" onclick="solicitarTransfLogistica('${det.op}', '${it.produto}', ${idx}, '${isLab ? '18' : '44'}')">${lblBtn}</button>
                        </div>`;
                      })() : (sDoca44 === 0 && sols.length === 0 ? `<span class="ghs-card-sub" style="color:#dc2626;">Sem saldo (01/Logística)</span>` : '')}
                    </div>
                  `}
                </td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function renderReservasEmpenhos() {
  const openOps = state.ops.filter(o => o.status !== 'Concluída');
  const cntRes = openOps.filter(o => Number(o.qtdReservas || 0) > 0 && !isOpReservaParcial(o)).length;
  const cntResParc = openOps.filter(o => Number(o.qtdReservas || 0) > 0 && isOpReservaParcial(o)).length;
  const cntEmp = openOps.filter(o => Number(o.qtdEmpenhos || 0) > 0 && !isOpEmpenhoParcial(o)).length;
  const cntParc = openOps.filter(o => Number(o.qtdEmpenhos || 0) > 0 && isOpEmpenhoParcial(o)).length;
  const cntPend = openOps.filter(o => Number(o.qtdReservas || 0) === 0 && Number(o.qtdEmpenhos || 0) === 0).length;
  const list = getResFilteredOps();

  const kpis = [
    { k: 'ALL', l: 'OPs em Aberto', v: openOps.length, c: '' },
    { k: 'EMPENHADA', l: 'Empenhadas (100%)', v: cntEmp, c: 'c-green' },
    { k: 'PARCIAL', l: 'Empenhado Parcialmente', v: cntParc, c: 'c-amber' },
    { k: 'RESERVADA', l: 'Reservadas (100%)', v: cntRes, c: 'c-blue' },
    { k: 'RES_PARCIAL', l: 'Reservado Parcialmente', v: cntResParc, c: 'c-amber' },
    { k: 'PENDENTE', l: 'Precisa Empenho / Res.', v: cntPend, c: 'c-red' }
  ];

  return `
    <div class="kpi-grid-6">
      ${kpis.map(k => `
        <div class="kpi-btn ${state.resStatusFilter === k.k ? 'active' : ''}" onclick="setResStatusFilter('${k.k}')">
          <span class="kpi-lbl">${k.l}</span>
          <span class="kpi-val ${k.c}">${k.v}</span>
        </div>
      `).join('')}
    </div>

    <div class="split-4-8">
      <div class="ghs-card">
        <div class="ghs-card-head">
          <input type="text" id="res-search-inp" class="f-inp" value="${(state.resSearch || '').replace(/"/g, '&quot;')}" oninput="setResSearch(this.value)" placeholder="Buscar OP, produto ou reator...">
        </div>
        <div class="tbl-wrap" style="max-height:580px; overflow-y:auto;">
          <table class="ghs-table">
            <thead>
              <tr><th>OP / Lote</th><th>Produto / Reator</th><th>Reserva / Emp.</th><th>Status</th></tr>
            </thead>
            <tbody id="res-ops-tbody">
              ${renderResOpsRows(list)}
            </tbody>
          </table>
        </div>
      </div>

      <div class="ghs-card">
        <div class="ghs-card-head">
          <div>
            <div class="ghs-card-title">Gerenciamento de Reservas (Armazém 01 e Buffer)</div>
            <div class="ghs-card-sub">Reserve saldo disponível ou derrube reservas SC0 existentes</div>
          </div>
        </div>
        <div id="res-detail-panel">
          ${renderResDetailPanel()}
        </div>
      </div>
    </div>
  `;
}

function setResStatusFilter(f) { state.resStatusFilter = f; renderAll(); }
function setResSearch(v) {
  state.resSearch = v;
  const tbody = document.getElementById('res-ops-tbody');
  if (tbody) {
    tbody.innerHTML = renderResOpsRows(getResFilteredOps());
  } else {
    renderAll();
  }
}

async function selectResOp(opId) {
  state.resSelectedOpId = opId;
  state.resLoading = true;
  state.resOpDetail = null;
  const modal = document.getElementById('op-res-popup-modal');
  const body = document.getElementById('op-res-popup-body');
  if (modal && modal.classList.contains('open') && body) {
    body.innerHTML = renderResDetailPanel();
  }
  renderAll();

  if (twebReady && typeof twebchannel !== 'undefined') {
    twebchannel.jsToAdvpl('LOAD_OP_RES', JSON.stringify({ op: opId }));
    return;
  }
  const auth = getAuthHeaderReat();
  if (!auth) { state.resLoading = false; renderAll(); return; }
  try {
    const resp = await fetch(`${getApiBaseReat()}/opreservas?op=${encodeURIComponent(opId)}`, {
      headers: { 'Authorization': auth, 'Accept': 'application/json' }
    });
    applyOpResData(await resp.json(), false);
  } catch (err) {
    state.resLoading = false;
    renderAll();
    showToast(`Erro ao carregar reservas: ${err.message}`);
  }
}

function applyOpResData(rawData, showMsg) {
  const data = typeof fixMojibakeDeep === 'function' ? fixMojibakeDeep(rawData) : rawData;
  state.resLoading = false;
  if (!data || data.status !== 'OK') {
    showToast((data && data.msg) || 'Erro ao processar reservas.');
    renderAll();
    return;
  }
  state.resOpDetail = data;
  const op = state.ops.find(o => o.id === data.op);
  if (op) {
    op.qtdReservas = Number(data.qtdReservas || 0);
    op.qtdEmpenhos = Number(data.qtdEmpenhos || 0);
    if (data.qtdEstrutura !== undefined) op.qtdEstrutura = Number(data.qtdEstrutura || 0);
    if (data.empenhoParcial !== undefined) op.empenhoParcial = !!data.empenhoParcial;
    if (data.reservaParcial !== undefined) op.reservaParcial = !!data.reservaParcial;
  }
  if (showMsg && data.msg) showToast(data.msg);
  const modal = document.getElementById('op-res-popup-modal');
  const body = document.getElementById('op-res-popup-body');
  if (modal && modal.classList.contains('open') && body) {
    body.innerHTML = renderResDetailPanel();
  }
  renderAll();
}

function openOpResPopup(opId) {
  const modal = document.getElementById('op-res-popup-modal');
  const title = document.getElementById('op-res-popup-title');
  const sub = document.getElementById('op-res-popup-sub');
  const body = document.getElementById('op-res-popup-body');
  if (!modal || !body) return;
  const op = state.ops.find(o => o.id === opId);
  if (title) title.textContent = `Reservas & Empenhos — ${opId}`;
  if (sub) sub.textContent = op ? `${op.produto} • Lote: ${op.lote}` : 'Componentes, saldos, reservas SC0 e solicitações WMS → 44';
  modal.classList.add('open');
  body.innerHTML = `<div style="padding:36px; text-align:center; color:#64748b;">Carregando reservas e empenhos da OP ${opId}...</div>`;
  selectResOp(opId);
}

function closeOpResPopup() {
  const modal = document.getElementById('op-res-popup-modal');
  if (modal) modal.classList.remove('open');
}

async function criarReservaItem(opId, produto, idx) {
  const armEl = document.getElementById(`res-arm-${idx}`);
  const qtdEl = document.getElementById(`res-qtd-${idx}`);
  const armazem = armEl ? armEl.value : '01';
  if (['97', '98', '99'].includes(String(armazem).trim().toUpperCase())) {
    showToast('Bloqueado: não é permitido reservar mercadorias nos armazéns 97, 98 ou 99.');
    return;
  }
  const qtd = qtdEl ? Number(qtdEl.value) : 0;
  if (!qtd || qtd <= 0) {
    showToast('Informe uma quantidade válida para reservar.');
    return;
  }
  const payload = { op: opId, produto, armazem, qtd, lote: '' };
  state.resLoading = true;
  renderAll();
  if (twebReady && typeof twebchannel !== 'undefined') {
    twebchannel.jsToAdvpl('CRIAR_RESERVA', JSON.stringify(payload));
    return;
  }
  const auth = getAuthHeaderReat();
  if (!auth) { state.resLoading = false; renderAll(); return; }
  try {
    const resp = await fetch(`${getApiBaseReat()}/reservar`, {
      method: 'POST',
      headers: { 'Authorization': auth, 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(payload)
    });
    applyOpResData(await resp.json(), true);
  } catch (err) {
    state.resLoading = false;
    renderAll();
    showToast(`Erro ao reservar: ${err.message}`);
  }
}

async function estornarReservaItem(opId, recno) {
  const payload = { op: opId, recno: Number(recno || 0) };
  state.resLoading = true;
  renderAll();
  if (twebReady && typeof twebchannel !== 'undefined') {
    twebchannel.jsToAdvpl('ESTORNAR_RESERVA', JSON.stringify(payload));
    return;
  }
  const auth = getAuthHeaderReat();
  if (!auth) { state.resLoading = false; renderAll(); return; }
  try {
    const resp = await fetch(`${getApiBaseReat()}/estornar`, {
      method: 'POST',
      headers: { 'Authorization': auth, 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(payload)
    });
    applyOpResData(await resp.json(), true);
  } catch (err) {
    state.resLoading = false;
    renderAll();
    showToast(`Erro ao derrubar reserva: ${err.message}`);
  }
}

async function solicitarTransfLogistica(opId, produto, idx, armDest) {
  const armEl = document.getElementById(`sol-arm-${idx}`);
  const qtdEl = document.getElementById(`sol-qtd-${idx}`);
  const armOrig = armEl ? armEl.value : '04';
  const qtd = qtdEl ? Number(qtdEl.value) : 0;
  if (!qtd || qtd <= 0) {
    showToast('Informe uma quantidade válida para solicitar à Logística.');
    return;
  }
  const payload = { op: opId, produto, armOrig, qtd, armDest: armDest || '44' };
  state.resLoading = true;
  renderAll();
  if (twebReady && typeof twebchannel !== 'undefined') {
    twebchannel.jsToAdvpl('SOL_TRANSF', JSON.stringify(payload));
    return;
  }
  const auth = getAuthHeaderReat();
  if (!auth) { state.resLoading = false; renderAll(); return; }
  try {
    const resp = await fetch(`${getApiBaseReat()}/soltransf`, {
      method: 'POST',
      headers: { 'Authorization': auth, 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(payload)
    });
    applyOpResData(await resp.json(), true);
  } catch (err) {
    state.resLoading = false;
    renderAll();
    showToast(`Erro ao gerar solicitação MATA311: ${err.message}`);
  }
}
