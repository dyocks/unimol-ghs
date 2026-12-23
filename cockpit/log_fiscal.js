// Logística: Cobertura Fiscal (ERP x WMS)

function renderCoberturaFiscal() {
  const ok = state.fiscalItems.filter(i => i.status === 'OK').length;
  const at = state.fiscalItems.filter(i => i.status === 'ATENCAO').length;
  const bl = state.fiscalItems.filter(i => i.status === 'BLOQUEADO').length;
  const q = state.fiscalSearch.trim().toLowerCase();
  const list = state.fiscalItems.filter(i =>
    (state.fiscalStatusFilter === 'ALL' || i.status === state.fiscalStatusFilter) &&
    (state.fiscalArmazemFilter === 'ALL' || i.armErp === state.fiscalArmazemFilter) &&
    (!q || i.produto.toLowerCase().includes(q) || i.codigo.toLowerCase().includes(q) || i.lote.toLowerCase().includes(q) || i.nf.toLowerCase().includes(q))
  );

  if (state.fiscalLoading) {
    return `<section class="ghs-card" style="padding:36px; text-align:center; color:#0072B2;">Consultando divergências SB2 × SD4/SC0 no Protheus...</section>`;
  }

  return `
    <div class="kpi-grid-4">
      <button class="kpi-btn ${state.fiscalStatusFilter === 'ALL' ? 'active' : ''}" onclick="setFiscalStatusFilter('ALL')"><span class="kpi-lbl">Total Monitorado</span><span class="kpi-val">${state.fiscalItems.length}</span></button>
      <button class="kpi-btn ${state.fiscalStatusFilter === 'OK' ? 'active-ok' : ''}" onclick="setFiscalStatusFilter('OK')"><span class="kpi-lbl">Cobertura OK</span><span class="kpi-val c-green">${ok}</span></button>
      <button class="kpi-btn ${state.fiscalStatusFilter === 'ATENCAO' ? 'active-warn' : ''}" onclick="setFiscalStatusFilter('ATENCAO')"><span class="kpi-lbl">Atenção / Trânsito</span><span class="kpi-val c-amber">${at}</span></button>
      <button class="kpi-btn ${state.fiscalStatusFilter === 'BLOQUEADO' ? 'active-danger' : ''}" onclick="setFiscalStatusFilter('BLOQUEADO')"><span class="kpi-lbl">Bloqueado</span><span class="kpi-val c-red">${bl}</span></button>
    </div>

    <div class="ghs-card">
      <div class="ghs-card-head">
        <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:center;">
          <input type="text" class="f-inp" style="width:280px;" value="${state.fiscalSearch}" oninput="setFiscalSearch(this.value)" placeholder="Buscar produto, lote, NF ou OP...">
          <select class="f-sel" style="width:160px;" onchange="setFiscalArmazemFilter(this.value)">
            <option value="ALL">Armazém: Todos</option>
            <option value="01" ${state.fiscalArmazemFilter === '01' ? 'selected' : ''}>Armazém 01</option>
            <option value="03" ${state.fiscalArmazemFilter === '03' ? 'selected' : ''}>Armazém 03</option>
            <option value="04" ${state.fiscalArmazemFilter === '04' ? 'selected' : ''}>Armazém 04</option>
          </select>
          <button type="button" class="btn-ghs btn-ghs-sm" onclick="loadFiscalProtheus()">Atualizar Divergências</button>
        </div>
        <span class="ghs-card-sub">Exibindo ${list.length} registros ERP × WMS</span>
      </div>
      <div class="tbl-wrap">
        <table class="ghs-table">
          <thead>
            <tr><th></th><th>Produto / Lote</th><th>Arm. ERP × WMS</th><th class="num">Saldo ERP</th><th class="num">Saldo WMS</th><th class="num">Dif.</th><th>NF / CFOP</th><th>OP</th><th>Status</th></tr>
          </thead>
          <tbody>
            ${list.map(it => {
              const exp = !!state.expandedFiscalIds[it.id];
              const dif = it.saldoErp - it.saldoWms;
              const stCls = it.status === 'OK' ? 'st-conc' : it.status === 'ATENCAO' ? 'st-cip' : 'st-naoprog';
              return `
                <tr>
                  <td><button class="btn-ghs btn-ghs-sm" onclick="toggleExpandFiscal('${it.id}')">${exp ? '▾' : '▸'}</button></td>
                  <td><strong>${it.produto}</strong><div class="ghs-card-sub mono">${it.codigo} • ${it.lote}</div></td>
                  <td><span class="pill ${it.armErp !== it.armWms ? 'pr-alta' : 'pr-normal'}">${it.armErp} × ${it.armWms}</span></td>
                  <td class="num">${formatNumber(it.saldoErp)} kg</td>
                  <td class="num">${formatNumber(it.saldoWms)} kg</td>
                  <td class="num ${dif !== 0 ? 'c-red' : 'c-green'}">${formatNumber(dif)} kg</td>
                  <td>${it.nf} <span class="ghs-card-sub">CFOP ${it.cfop}</span></td>
                  <td class="op-code">${it.opVinculada}</td>
                  <td><span class="pill ${stCls}">${it.status}</span></td>
                </tr>
                ${exp ? `
                  <tr style="background:#f8fafc;">
                    <td colspan="9" style="padding:12px 20px;">
                      <div style="display:flex; justify-content:space-between; align-items:center; gap:14px; flex-wrap:wrap;">
                        <div style="font-size:0.80rem; max-width:700px;"><strong>Diagnóstico:</strong> ${it.diagnostico}</div>
                        <div style="display:flex; gap:8px;">
                          ${KARDEX_DB[it.codigo] ? `<button class="btn-ghs btn-ghs-sm" onclick="openProductInKardex('${it.codigo}')">Abrir no Kardex</button>` : ''}
                          ${it.status !== 'OK' ? `<button class="btn-ghs btn-ghs-primary btn-ghs-sm" onclick="conciliarFiscalItem('${it.id}')">Conciliar / Regularizar</button>` : ''}
                        </div>
                      </div>
                    </td>
                  </tr>
                ` : ''}
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}
function setFiscalStatusFilter(s) { state.fiscalStatusFilter = s; renderAll(); }
function setFiscalSearch(v) { state.fiscalSearch = v; renderAll(); }
function setFiscalArmazemFilter(v) { state.fiscalArmazemFilter = v; renderAll(); }
function toggleExpandFiscal(id) { state.expandedFiscalIds[id] = !state.expandedFiscalIds[id]; renderAll(); }
function conciliarFiscalItem(id) {
  const it = state.fiscalItems.find(x => x.id === id);
  if (!it) return;
  const t = Math.max(it.saldoErp, it.saldoWms);
  it.saldoErp = t; it.saldoWms = t; it.armWms = it.armErp;
  if (it.nf === 'Sem NF') { it.nf = 'NF 049.305'; it.cfop = '1101'; it.tes = '001'; }
  it.status = 'OK'; it.diagnostico = 'Conciliado ERP × WMS e liberado para reserva SC0.';
  showToast(`${it.produto} regularizado.`);
  renderAll();
}
function openProductInKardex(c) { state.kardexProduto = c; state.kardexArmazem = 'TODOS'; state.kardexCollapsedLotes = {}; state.activeTab = 'kardex'; renderAll(); }

