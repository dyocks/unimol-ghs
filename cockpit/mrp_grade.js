// MRP Planejamento: Grade ERP

function renderCockpitERP() {
  const cnt = (s) => state.ops.filter(o => o.status === s).length;
  const cards = [
    { k: 'ALL', l: 'Total OPs', v: state.ops.length, c: '' },
    { k: 'Não Programada', l: 'Não Programadas', v: cnt('Não Programada'), c: 'c-red' },
    { k: 'Programada', l: 'Programadas', v: cnt('Programada'), c: 'c-blue' },
    { k: 'Em Produção', l: 'Em Produção', v: cnt('Em Produção'), c: 'c-indigo' },
    { k: 'Em CQ', l: 'Em CQ', v: cnt('Em CQ'), c: 'c-violet' },
    { k: 'Pausada / Limpeza', l: 'Pausadas / Limpeza', v: cnt('Pausada / Limpeza'), c: 'c-amber' },
    { k: 'Concluída', l: 'Concluídas', v: cnt('Concluída'), c: 'c-green' }
  ];
  const q = state.cockpitSearch.trim().toLowerCase();
  const list = state.ops.filter(o =>
    (state.cockpitStatusFilter === 'ALL' || o.status === state.cockpitStatusFilter) &&
    (!q || o.id.toLowerCase().includes(q) || o.produto.toLowerCase().includes(q) || o.lote.toLowerCase().includes(q) || (o.reator || '').toLowerCase().includes(q))
  );

  return `
    <div class="kpi-grid-7">
      ${cards.map(c => `
        <button class="kpi-btn ${state.cockpitStatusFilter === c.k ? 'active' : ''}" onclick="setCockpitStatusFilter('${c.k}')">
          <span class="kpi-lbl">${c.l}</span>
          <span class="kpi-val ${c.c}">${c.v}</span>
        </button>
      `).join('')}
    </div>

    <div class="ghs-card">
      <div class="ghs-card-head">
        <input type="text" class="f-inp" style="max-width:340px;" value="${state.cockpitSearch}" oninput="setCockpitSearch(this.value)" placeholder="Buscar por OP, produto, lote ou reator...">
        <span class="ghs-card-sub">Exibindo ${list.length} de ${state.ops.length} OPs • Edição inline ativa</span>
      </div>
      <div class="tbl-wrap">
        <table class="ghs-table">
          <thead>
            <tr>
              <th></th><th>OP / Lote</th><th>Produto</th><th class="num">Volume</th>
              <th>Vencimento</th><th>Reator</th><th>Data Prog.</th><th>Prioridade</th><th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${list.map(op => {
              const exp = !!state.expandedOpIds[op.id];
              return `
                <tr>
                  <td><button class="btn-ghs btn-ghs-sm" onclick="toggleExpandOp('${op.id}')">${exp ? '▾' : '▸'}</button></td>
                  <td><div class="op-code">${op.id}</div><div class="ghs-card-sub">${op.lote}</div></td>
                  <td><strong>${op.produto}</strong></td>
                  <td class="num">${formatNumber(op.volume)} kg/L</td>
                  <td>${getDueBadge(op.vencimento)}</td>
                  <td>
                    <select class="f-sel" style="padding:4px 8px; font-size:0.78rem;" onchange="inlineUpdateOp('${op.id}','reator',this.value)">
                      <option value="">--</option>
                      ${REACTORS.map(r => `<option value="${r.id}" ${op.reator === r.id ? 'selected' : ''}>${r.id}</option>`).join('')}
                    </select>
                  </td>
                  <td><input type="date" class="f-inp" style="padding:4px 8px; font-size:0.78rem;" value="${op.dataProgramada || ''}" onchange="inlineUpdateOp('${op.id}','dataProgramada',this.value)"></td>
                  <td>
                    <select class="f-sel" style="padding:4px 8px; font-size:0.78rem;" onchange="inlineUpdateOp('${op.id}','prioridade',this.value)">
                      ${PRIORITY_LIST.map(p => `<option value="${p}" ${op.prioridade === p ? 'selected' : ''}>${p}</option>`).join('')}
                    </select>
                  </td>
                  <td>
                    <select class="f-sel" style="padding:4px 8px; font-size:0.78rem;" onchange="inlineUpdateOp('${op.id}','status',this.value)">
                      ${STATUS_LIST.map(s => `<option value="${s}" ${op.status === s ? 'selected' : ''}>${s}</option>`).join('')}
                    </select>
                  </td>
                </tr>
                ${exp ? `
                  <tr style="background:#f8fafc;">
                    <td colspan="9" style="padding:14px 20px;">
                      <div style="display:grid; grid-template-columns:repeat(3,1fr); gap:12px;">
                        <div class="ghs-card" style="padding:10px 12px;">
                          <div class="sec-label">Execução &amp; Limpeza</div>
                          <div style="font-size:0.78rem; margin-top:6px;">Operador: <strong>${op.operador}</strong> | ${op.turno}</div>
                          <div style="font-size:0.78rem;">Duração: <strong>${op.duracaoH}h</strong> | Limpeza: <strong>${op.cipH}h</strong></div>
                          <div style="font-size:0.74rem; color:#64748b; margin-top:4px;">${op.observacoes || ''}</div>
                        </div>
                        <div class="ghs-card" style="padding:10px 12px;">
                          <div class="sec-label">Matérias-Primas</div>
                          ${op.materiasPrimas.map(m => `<div style="display:flex; justify-content:space-between; font-size:0.76rem; margin-top:4px;"><span>${m.nome} (${m.qtd})</span><span class="pill ${m.ok ? 'st-conc' : 'st-cip'}">${m.ok ? 'OK' : 'Pendente'}</span></div>`).join('')}
                        </div>
                        <div class="ghs-card" style="padding:10px 12px;">
                          <div class="sec-label">Etapas</div>
                          <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px; margin-top:6px;">
                            ${op.etapas.map(et => `<div style="padding:4px 8px; border:1px solid var(--border); border-radius:6px; font-size:0.72rem;"><strong>${et.nome}</strong><div>${et.status}</div></div>`).join('')}
                          </div>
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

function setCockpitStatusFilter(s) { state.cockpitStatusFilter = s; renderAll(); }
function setCockpitSearch(v) { state.cockpitSearch = v; renderAll(); }
function toggleExpandOp(id) { state.expandedOpIds[id] = !state.expandedOpIds[id]; renderAll(); }
async function inlineUpdateOp(id, f, v) {
  const op = state.ops.find(o => o.id === id);
  if (!op) return;
  op[f] = f === 'reator' ? (v || null) : v;
  if (op.status === 'Não Programada' && op.reator && op.dataProgramada) op.status = 'Programada';
  await syncOpProtheus(op);
  showToast(`${op.id} atualizada.`);
  renderAll();
}

