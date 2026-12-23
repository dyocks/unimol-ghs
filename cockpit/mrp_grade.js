// MRP Planejamento: Grade ERP

function matchDueKey(op, dueKey) {
  if (!dueKey || dueKey === 'ALL') return true;
  if (!op.vencimento) return false;
  const d = diffDays(op.vencimento, TODAY);
  if (dueKey === 'hoje') return d <= 0;
  if (dueKey === 'semana') return d >= 0 && d <= 7;
  if (dueKey === 'mes') return op.vencimento.startsWith(TODAY.slice(0, 7));
  return true;
}

function renderCockpitERP() {
  const byStatus = (k) => k === 'ALL' ? state.ops.filter(o => o.status !== 'Concluída') : state.ops.filter(o => o.status === k);
  const dueStats = (k) => {
    const arr = byStatus(k);
    return {
      hoje: arr.filter(o => matchDueKey(o, 'hoje')).length,
      semana: arr.filter(o => matchDueKey(o, 'semana')).length,
      mes: arr.filter(o => matchDueKey(o, 'mes')).length
    };
  };
  const cnt = (s) => state.ops.filter(o => o.status === s).length;
  const cards = [
    { k: 'ALL', l: 'Total OPs', v: state.ops.length, c: '', showDue: true, showMes: false },
    { k: 'Prevista', l: 'Previstas', v: cnt('Prevista'), c: 'c-red', showDue: true, showMes: true },
    { k: 'Programada', l: 'Programadas', v: cnt('Programada'), c: 'c-blue', showDue: true, showMes: false },
    { k: 'Em Produção', l: 'Em Produção', v: cnt('Em Produção'), c: 'c-indigo', showDue: true, showMes: false },
    { k: 'Em CQ', l: 'Em CQ', v: cnt('Em CQ'), c: 'c-violet', showDue: true, showMes: false },
    { k: 'Concluída', l: 'Concluídas', v: cnt('Concluída'), c: 'c-green', showDue: false, showMes: false }
  ];
  const q = state.cockpitSearch.trim().toLowerCase();
  const dueFilter = state.cockpitDueFilter || 'ALL';
  const list = state.ops.filter(o =>
    (state.cockpitStatusFilter === 'ALL' || o.status === state.cockpitStatusFilter) &&
    (dueFilter === 'ALL' || (o.status !== 'Concluída' && matchDueKey(o, dueFilter))) &&
    (!q || o.id.toLowerCase().includes(q) || o.produto.toLowerCase().includes(q) || o.lote.toLowerCase().includes(q) || (o.reator || '').toLowerCase().includes(q))
  );

  return `
    <div class="kpi-grid-6">
      ${cards.map(c => {
        const ds = c.showDue ? dueStats(c.k) : null;
        const isSel = state.cockpitStatusFilter === c.k;
        return `
          <div class="kpi-btn ${isSel ? 'active' : ''}" onclick="setCockpitStatusFilter('${c.k}')" style="flex-direction:row; justify-content:space-between; align-items:center; gap:8px;">
            <div style="display:flex; flex-direction:column; gap:4px; min-width:0;">
              <span class="kpi-lbl">${c.l}</span>
              <span class="kpi-val ${c.c}">${c.v}</span>
            </div>
            ${ds ? `
              <div style="display:flex; flex-direction:column; gap:3px; align-items:flex-end; font-size:0.68rem; font-weight:700; flex-shrink:0;">
                <span onclick="event.stopPropagation();setCockpitCardDue('${c.k}','hoje')" style="padding:1px 6px; border-radius:6px; cursor:pointer; background:${isSel && dueFilter==='hoje' ? '#dc2626' : '#fef2f2'}; color:${isSel && dueFilter==='hoje' ? '#fff' : '#dc2626'}; border:1px solid #fecaca;">Hoje: ${ds.hoje}</span>
                <span onclick="event.stopPropagation();setCockpitCardDue('${c.k}','semana')" style="padding:1px 6px; border-radius:6px; cursor:pointer; background:${isSel && dueFilter==='semana' ? '#0072B2' : '#f0f9ff'}; color:${isSel && dueFilter==='semana' ? '#fff' : '#0072B2'}; border:1px solid #bae6fd;">Sem: ${ds.semana}</span>
                ${c.showMes ? `<span onclick="event.stopPropagation();setCockpitCardDue('${c.k}','mes')" style="padding:1px 6px; border-radius:6px; cursor:pointer; background:${isSel && dueFilter==='mes' ? '#475569' : '#f8fafc'}; color:${isSel && dueFilter==='mes' ? '#fff' : '#475569'}; border:1px solid #cbd5e1;">Mês: ${ds.mes}</span>` : ''}
              </div>
            ` : ''}
          </div>
        `;
      }).join('')}
    </div>

    <div class="ghs-card">
      <div class="ghs-card-head">
        <input type="text" class="f-inp" style="max-width:340px;" value="${state.cockpitSearch}" oninput="setCockpitSearch(this.value)" placeholder="Buscar por OP, produto, lote ou reator...">
        <span class="ghs-card-sub">
          Exibindo ${list.length} de ${state.ops.length} OPs
          ${dueFilter !== 'ALL' ? ` • Vencimento: <strong>${dueFilter.toUpperCase()}</strong> <a href="#" onclick="setCockpitCardDue('${state.cockpitStatusFilter}','ALL');return false;" style="color:#0072B2;">(Limpar)</a>` : ''}
        </span>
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

function setCockpitStatusFilter(s) { state.cockpitStatusFilter = s; state.cockpitDueFilter = 'ALL'; renderAll(); }
function setCockpitCardDue(s, d) {
  const same = (state.cockpitStatusFilter === s && state.cockpitDueFilter === d);
  state.cockpitStatusFilter = s;
  state.cockpitDueFilter = same ? 'ALL' : d;
  renderAll();
}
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

