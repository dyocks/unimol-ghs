// MRP Planejamento: Grade ERP

function renderCockpitERP() {
  const cnt = (s) => state.ops.filter(o => o.status === s).length;
  const cards = [
    { k: 'ALL', l: 'Total OPs', v: state.ops.length, c: '' },
    { k: 'Prevista', l: 'Previstas', v: cnt('Prevista'), c: 'c-red' },
    { k: 'Programada', l: 'Programadas', v: cnt('Programada'), c: 'c-blue' },
    { k: 'Em Produção', l: 'Em Produção', v: cnt('Em Produção'), c: 'c-indigo' },
    { k: 'Em CQ', l: 'Em CQ', v: cnt('Em CQ'), c: 'c-violet' },
    { k: 'Concluída', l: 'Concluídas', v: cnt('Concluída'), c: 'c-green' }
  ];
  const q = state.cockpitSearch.trim().toLowerCase();
  const list = state.ops.filter(o =>
    (state.cockpitStatusFilter === 'ALL' || o.status === state.cockpitStatusFilter) &&
    (!q || o.id.toLowerCase().includes(q) || o.produto.toLowerCase().includes(q) || o.lote.toLowerCase().includes(q) || (o.reator || '').toLowerCase().includes(q))
  );

  return `
    <div class="kpi-grid-6">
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
        <span class="ghs-card-sub">Exibindo ${list.length} de ${state.ops.length} OPs</span>
      </div>
      <div class="tbl-wrap">
        <table class="ghs-table">
          <thead>
            <tr>
              <th>OP / Lote</th><th>Produto</th><th class="num">Volume</th>
              <th>Vencimento</th><th>Reator</th><th>Data Prog.</th><th>Prioridade</th><th>Status</th><th>Ações</th>
            </tr>
          </thead>
          <tbody>
            ${list.map(op => `
                <tr>
                  <td><div class="op-code">${op.id}</div><div class="ghs-card-sub">${op.lote}</div></td>
                  <td><strong>${op.produto}</strong></td>
                  <td class="num">${formatNumber(op.volume)} kg/L</td>
                  <td>${getDueBadge(op.vencimento)}</td>
                  <td><strong>${op.reator || '—'}</strong></td>
                  <td>${formatDateBR(op.dataProgramada)}</td>
                  <td><span class="pill ${prioClass(op.prioridade)}">${op.prioridade}</span></td>
                  <td><span class="pill ${statusClass(op.status)}">${op.status}</span></td>
                  <td>
                    ${op.status === 'Prevista' ? `
                      <div style="display:flex; gap:6px; flex-wrap:wrap;">
                        <button type="button" class="btn-ghs btn-ghs-sm" onclick="openGradeActionModal('data','${op.id}')">Alterar Data Prevista</button>
                        <button type="button" class="btn-ghs btn-ghs-sm" onclick="openGradeActionModal('prioridade','${op.id}')">Alterar Prioridade</button>
                        <button type="button" class="btn-ghs btn-ghs-sm" onclick="openGradeActionModal('status','${op.id}')">Alterar Status</button>
                      </div>
                    ` : op.status === 'Programada' ? `
                      <button type="button" class="btn-ghs btn-ghs-sm" style="border-color:#fca5a5; color:#dc2626;" onclick="openGradeActionModal('cancelar','${op.id}')">Cancelar</button>
                    ` : '<span class="ghs-card-sub">—</span>'}
                  </td>
                </tr>
              `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function setCockpitStatusFilter(s) { state.cockpitStatusFilter = s; renderAll(); }
function setCockpitSearch(v) { state.cockpitSearch = v; renderAll(); }
function toggleExpandOp(id) { state.expandedOpIds[id] = !state.expandedOpIds[id]; renderAll(); }
function openGradeActionModal(tipo, opId) {
  const op = state.ops.find(o => o.id === opId);
  if (!op) return;
  const titleEl = document.getElementById('grade-action-title');
  const subEl = document.getElementById('grade-action-sub');
  const bodyEl = document.getElementById('grade-action-body');
  if (!titleEl || !subEl || !bodyEl) return;

  subEl.textContent = `${op.id} • ${op.produto}`;
  if (tipo === 'data') {
    titleEl.textContent = 'Alterar Data Prevista';
    bodyEl.innerHTML = `
      <div class="f-group">
        <label>Data Prevista Atual</label>
        <input type="text" readonly class="f-inp" value="${formatDateBR(op.dataProgramada)}" style="background:#f8fafc;">
      </div>
      <div class="f-group" style="margin-top:8px;">
        <label>Nova Data Prevista</label>
        <input type="date" name="novaData" class="f-inp" value="${op.dataProgramada || ''}">
      </div>
    `;
  } else if (tipo === 'prioridade') {
    titleEl.textContent = 'Alterar Prioridade';
    bodyEl.innerHTML = `
      <div class="f-group">
        <label>Nova Prioridade</label>
        <select name="novaPrioridade" class="f-sel">
          ${PRIORITY_LIST.map(p => `<option value="${p}" ${op.prioridade === p ? 'selected' : ''}>${p}</option>`).join('')}
        </select>
      </div>
    `;
  } else if (tipo === 'cancelar') {
    titleEl.textContent = 'Cancelar OP Programada';
    bodyEl.innerHTML = `
      <div class="notice-warn" style="margin-bottom:0;">
        Confirma o cancelamento / retorno para <strong>Prevista</strong> da OP <strong>${op.id}</strong>?
      </div>
    `;
  } else {
    titleEl.textContent = 'Alterar Status';
    bodyEl.innerHTML = `
      <div class="f-group">
        <label>Novo Status</label>
        <select name="novoStatus" class="f-sel">
          <option value="P" ${op.tipoOp === 'P' ? 'selected' : ''}>Prevista</option>
          <option value="F" ${op.tipoOp !== 'P' ? 'selected' : ''}>Firme</option>
        </select>
      </div>
    `;
  }
  document.getElementById('grade-action-modal').classList.add('open');
}
function closeGradeActionModal() {
  document.getElementById('grade-action-modal').classList.remove('open');
}
function submitGradeActionPlaceholder(e) {
  e.preventDefault();
  closeGradeActionModal();
  showToast('Popup validado (sem ação configurada ainda).');
}

