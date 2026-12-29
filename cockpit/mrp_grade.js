// MRP Planejamento: Grade Op's

function matchDueKey(op, dueKey) {
  if (!dueKey || dueKey === 'ALL') return true;
  if (!op.vencimento) return false;
  const d = diffDays(op.vencimento, TODAY);
  if (dueKey === 'hoje') return d <= 0;
  if (dueKey === 'semana') return d >= 0 && d <= 7;
  if (dueKey === 'mes') return op.vencimento.startsWith(TODAY.slice(0, 7));
  return true;
}

function getCockpitFilteredList() {
  const q = state.cockpitSearch.trim().toLowerCase();
  const dueFilter = state.cockpitDueFilter || 'ALL';
  const filtered = state.ops.filter(o =>
    (state.cockpitStatusFilter === 'ALL' ? o.status !== 'Concluída' : o.status === state.cockpitStatusFilter) &&
    (dueFilter === 'ALL' || (o.status !== 'Concluída' && matchDueKey(o, dueFilter))) &&
    (!q || o.id.toLowerCase().includes(q) || o.produto.toLowerCase().includes(q) || o.lote.toLowerCase().includes(q) || (o.reator || '').toLowerCase().includes(q))
  );
  return sortCockpitList(filtered);
}

function sortCockpitList(arr) {
  const col = state.cockpitSortCol;
  if (!col) return arr;
  const dir = state.cockpitSortDir === 'desc' ? -1 : 1;
  const prioRank = { 'Alta': 1, 'Média': 2, 'Normal': 3 };
  return [...arr].sort((a, b) => {
    if (col === 'volume') {
      return (Number(a.volume || 0) - Number(b.volume || 0)) * dir;
    }
    if (col === 'reservaEmp') {
      const rank = (o) => {
        if (Number(o.qtdEmpenhos || 0) > 0) return isOpEmpenhoParcial(o) ? 2 : 1;
        if (Number(o.qtdReservas || 0) > 0) return isOpReservaParcial(o) ? 4 : 3;
        return 5;
      };
      return (rank(a) - rank(b)) * dir;
    }
    if (col === 'prioridade') {
      return ((prioRank[a.prioridade] || 9) - (prioRank[b.prioridade] || 9)) * dir;
    }
    const va = String(a[col] || '');
    const vb = String(b[col] || '');
    if (col === 'vencimento' || col === 'dataProgramada') {
      if (!va && !vb) return 0;
      if (!va) return 1;
      if (!vb) return -1;
      return va.localeCompare(vb) * dir;
    }
    return va.localeCompare(vb, 'pt-BR', { numeric: true, sensitivity: 'base' }) * dir;
  });
}

function isUsuarioRodrigoAmaral() {
  const u = String(sessionStorage.getItem('pcp_reat_user') || (typeof getUsuarioLogado === 'function' ? getUsuarioLogado() : '') || '').trim().toLowerCase();
  return u === 'rodrigo.amaral';
}

function fecharModalConfirmEstorno() {
  const m = document.getElementById('estornar-op-confirm-modal');
  if (m) m.classList.remove('open');
}

function executarEstornoOpInteira(opId) {
  fecharModalConfirmEstorno();
  if (!isUsuarioRodrigoAmaral()) {
    showToast('Acesso restrito ao usuário rodrigo.amaral.');
    return;
  }
  if (twebReady && typeof twebchannel !== 'undefined') {
    showToast(`Estornando e encerrando OP ${opId}...`);
    twebchannel.jsToAdvpl('ESTORNAR_OP', JSON.stringify({ op: opId }));
    return;
  }
  showToast('Abra pelo Protheus (U_PCPREAT) para estornar a OP.');
}

function estornarOpInteira(opId) {
  if (!isUsuarioRodrigoAmaral()) {
    showToast('Acesso restrito ao usuário rodrigo.amaral.');
    return;
  }
  const safeOp = String(opId || '').replace(/[^a-zA-Z0-9_-]/g, '');
  let modal = document.getElementById('estornar-op-confirm-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'estornar-op-confirm-modal';
    modal.className = 'modal-wrap';
    modal.style.zIndex = '1050';
    modal.innerHTML = `
      <div class="modal-card" style="max-width:480px; width:92vw; border-radius:12px; overflow:hidden;">
        <div class="ghs-card-head" style="background:#7f1d1d; color:#fff;">
          <div>
            <div class="ghs-card-title" style="color:#fff;">Estornar e Encerrar OP</div>
            <div class="ghs-card-sub" style="color:#fecaca;">Ação irreversível • Exclusivo rodrigo.amaral</div>
          </div>
          <button type="button" class="btn-ghs btn-ghs-sm" onclick="fecharModalConfirmEstorno()">Fechar</button>
        </div>
        <div style="padding:18px 20px; display:flex; flex-direction:column; gap:12px; font-size:0.9rem; color:#1e293b;">
          <div id="estornar-op-confirm-msg"></div>
          <div style="background:#fef2f2; border:1px solid #fecaca; border-radius:8px; padding:10px 14px; font-size:0.84rem; color:#7f1d1d;">
            <div style="font-weight:700; margin-bottom:6px;">Isso irá:</div>
            <ul style="margin:0; padding-left:18px; line-height:1.6;">
              <li>Derrubar todas as reservas (SC0 / MATA430)</li>
              <li>Derrubar todos os empenhos (SD4 / SB2 / SB8)</li>
              <li>Cancelar solicitações WMS e MATA311</li>
              <li>Estornar apontamentos (SH6 / SD3)</li>
              <li>Finalizar a OP na SC2</li>
            </ul>
          </div>
          <div style="display:flex; justify-content:flex-end; gap:8px; margin-top:4px;">
            <button type="button" class="btn-ghs" onclick="fecharModalConfirmEstorno()">Cancelar</button>
            <button type="button" id="estornar-op-confirm-ok" class="btn-ghs" style="background:#991b1b; border-color:#991b1b; color:#fff; font-weight:700;">Confirmar Estorno</button>
          </div>
        </div>
      </div>
    `;
    modal.addEventListener('click', (e) => {
      if (e.target === modal) fecharModalConfirmEstorno();
    });
    document.body.appendChild(modal);
  }
  const msgEl = document.getElementById('estornar-op-confirm-msg');
  if (msgEl) {
    msgEl.innerHTML = `ATENÇÃO: Deseja <strong>ESTORNAR E ENCERRAR FORÇADAMENTE</strong> a OP <strong>${safeOp}</strong>?`;
  }
  const okBtn = document.getElementById('estornar-op-confirm-ok');
  if (okBtn) {
    okBtn.onclick = () => executarEstornoOpInteira(safeOp);
  }
  modal.classList.add('open');
}

function renderCockpitRowsHtml(list) {
  if (list.length === 0) {
    return '<tr><td colspan="10" style="text-align:center; padding:28px; color:#64748b;">Nenhuma OP encontrada para o filtro selecionado.</td></tr>';
  }
  return list.map(op => `
    <tr onclick="openProtheusOpForm('${op.id}')" style="cursor:pointer;" title="Clique para editar a OP">
      <td><div class="op-code">${op.id}</div><div class="ghs-card-sub">${op.lote}</div></td>
      <td><strong>${op.produto}</strong></td>
      <td class="num">${formatNumber(op.volume)} kg/L</td>
      <td>${getDueBadge(op.vencimento)}</td>
      <td><strong>${op.reator || '—'}</strong></td>
      <td>${formatDateBR(op.dataProgramada)}</td>
      <td><span class="pill ${prioClass(op.prioridade)}">${op.prioridade}</span></td>
      <td><span class="pill ${statusClass(op.status)}">${op.status}</span></td>
      <td onclick="event.stopPropagation();openOpResPopup('${op.id}')" style="cursor:pointer;" title="Clique para ver os itens reservados e empenhados desta OP">${getOpReservaBadge(op)}</td>
      <td>
        ${op.status === 'Prevista' ? `
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button type="button" class="btn-ghs btn-ghs-sm" onclick="event.stopPropagation();openGradeActionModal('data','${op.id}')">Alterar Data Prevista</button>
            <button type="button" class="btn-ghs btn-ghs-sm" onclick="event.stopPropagation();openGradeActionModal('prioridade','${op.id}')">Alterar Prioridade</button>
            <button type="button" class="btn-ghs btn-ghs-sm" onclick="event.stopPropagation();openGradeActionModal('status','${op.id}')">Alterar Status</button>
            <button type="button" class="btn-ghs btn-ghs-sm" style="border-color:#fca5a5; color:#dc2626;" onclick="event.stopPropagation();openGradeActionModal('encerrar','${op.id}')">Encerrar</button>
          </div>
        ` : op.status === 'Programada' ? `
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button type="button" class="btn-ghs btn-ghs-sm" style="border-color:#fca5a5; color:#dc2626;" onclick="event.stopPropagation();openGradeActionModal('cancelar','${op.id}')">Cancelar</button>
            ${isUsuarioRodrigoAmaral() ? `<button type="button" class="btn-ghs btn-ghs-sm" style="background:#7f1d1d; border-color:#7f1d1d; color:#fff;" onclick="event.stopPropagation();estornarOpInteira('${op.id}')" title="Derruba reservas, empenhos, WMS, apontamentos e encerra a OP (exclusivo rodrigo.amaral)">Estornar OP</button>` : ''}
          </div>
        ` : (op.status !== 'Concluída' && isUsuarioRodrigoAmaral()) ? `
          <button type="button" class="btn-ghs btn-ghs-sm" style="background:#7f1d1d; border-color:#7f1d1d; color:#fff;" onclick="event.stopPropagation();estornarOpInteira('${op.id}')" title="Derruba reservas, empenhos, WMS, apontamentos e encerra a OP (exclusivo rodrigo.amaral)">Estornar OP</button>
        ` : '<span class="ghs-card-sub">—</span>'}
      </td>
    </tr>
  `).join('');
}

function renderCockpitCountHtml(list) {
  const openCount = state.ops.filter(o => o.status !== 'Concluída').length;
  const totalBase = state.cockpitStatusFilter === 'ALL' ? openCount : state.ops.length;
  const dueFilter = state.cockpitDueFilter || 'ALL';
  return `Exibindo ${list.length} de ${totalBase} OPs${dueFilter !== 'ALL' ? ` • Vencimento: <strong>${dueFilter.toUpperCase()}</strong> <a href="#" onclick="setCockpitCardDue('${state.cockpitStatusFilter}','ALL');return false;" style="color:#0072B2;">(Limpar)</a>` : ''}`;
}

function renderCockpitERP() {
  const openOps = state.ops.filter(o => o.status !== 'Concluída');
  const byStatus = (k) => k === 'ALL' ? openOps : state.ops.filter(o => o.status === k);
  const dueStats = (k) => {
    const arr = byStatus(k);
    return {
      hoje: arr.filter(o => matchDueKey(o, 'hoje')).length,
      semana: arr.filter(o => matchDueKey(o, 'semana')).length,
      mes: arr.filter(o => matchDueKey(o, 'mes')).length
    };
  };
  const cnt = (s) => state.ops.filter(o => o.status === s).length;
  if (state.cockpitStatusFilter === 'Programada') state.cockpitStatusFilter = 'ALL';
  const cards = [
    { k: 'ALL', l: 'Total OPs', v: openOps.length, c: '', showDue: true, showMes: false },
    { k: 'Prevista', l: 'Previstas', v: cnt('Prevista'), c: 'c-red', showDue: true, showMes: true },
    { k: 'Em Produção', l: 'Em Produção', v: cnt('Em Produção'), c: 'c-indigo', showDue: true, showMes: false },
    { k: 'Em CQ', l: 'Em CQ', v: cnt('Em CQ'), c: 'c-violet', showDue: true, showMes: false },
    { k: 'Concluída', l: 'Concluídas', v: cnt('Concluída'), c: 'c-green', showDue: false, showMes: false }
  ];
  const dueFilter = state.cockpitDueFilter || 'ALL';
  const list = getCockpitFilteredList();

  const sortTh = (col, label, extraCls = '') => {
    const isAct = state.cockpitSortCol === col;
    const icon = isAct ? (state.cockpitSortDir === 'desc' ? '▼' : '▲') : '⇅';
    return `<th class="${extraCls}" onclick="toggleCockpitSort('${col}')" style="cursor:pointer; user-select:none; white-space:nowrap;" title="Ordenar por ${label}">${label} <span style="font-size:0.65rem; opacity:${isAct ? '1' : '0.45'}; color:${isAct ? '#0072B2' : 'inherit'};">${icon}</span></th>`;
  };

  return `
    <div class="kpi-grid-5">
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
        <input type="text" id="cockpit-search-inp" class="f-inp" style="max-width:340px;" value="${state.cockpitSearch.replace(/"/g, '&quot;')}" oninput="setCockpitSearch(this.value)" placeholder="Buscar por OP, produto, lote ou reator...">
        <div style="display:flex; align-items:center; gap:12px; flex-wrap:wrap;">
          <button type="button" class="btn-ghs btn-ghs-primary" onclick="openNewOpModal()">+ Nova OP</button>
          <span id="cockpit-count-info" class="ghs-card-sub">${renderCockpitCountHtml(list)}</span>
        </div>
      </div>
      <div class="tbl-wrap">
        <table class="ghs-table">
          <thead>
            <tr>
              ${sortTh('id', 'OP / Lote')}
              ${sortTh('produto', 'Produto')}
              ${sortTh('volume', 'Volume', 'num')}
              ${sortTh('vencimento', 'Vencimento')}
              ${sortTh('reator', 'Reator')}
              ${sortTh('dataProgramada', 'Data Prog.')}
              ${sortTh('prioridade', 'Prioridade')}
              ${sortTh('status', 'Status')}
              ${sortTh('reservaEmp', 'Reserva / Emp.')}
              <th>Ações</th>
            </tr>
          </thead>
          <tbody id="cockpit-tbody">
            ${renderCockpitRowsHtml(list)}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function toggleCockpitSort(col) {
  if (state.cockpitSortCol === col) {
    state.cockpitSortDir = state.cockpitSortDir === 'asc' ? 'desc' : 'asc';
  } else {
    state.cockpitSortCol = col;
    state.cockpitSortDir = 'asc';
  }
  renderAll();
}
function setCockpitStatusFilter(s) { state.cockpitStatusFilter = s; state.cockpitDueFilter = 'ALL'; renderAll(); }
function setCockpitCardDue(s, d) {
  const same = (state.cockpitStatusFilter === s && state.cockpitDueFilter === d);
  state.cockpitStatusFilter = s;
  state.cockpitDueFilter = same ? 'ALL' : d;
  renderAll();
}
function setCockpitSearch(v) {
  state.cockpitSearch = v;
  const tbody = document.getElementById('cockpit-tbody');
  const countEl = document.getElementById('cockpit-count-info');
  if (tbody && countEl) {
    const list = getCockpitFilteredList();
    tbody.innerHTML = renderCockpitRowsHtml(list);
    countEl.innerHTML = renderCockpitCountHtml(list);
  } else {
    renderAll();
  }
}
function toggleExpandOp(id) { state.expandedOpIds[id] = !state.expandedOpIds[id]; renderAll(); }

let _gradeActionCtx = null;

function openGradeActionModal(tipo, opId) {
  const op = state.ops.find(o => o.id === opId);
  if (!op) return;
  _gradeActionCtx = { tipo, opId };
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
        <input type="date" name="novaData" required class="f-inp" value="${op.dataProgramada || ''}">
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
  } else if (tipo === 'encerrar') {
    titleEl.textContent = 'Encerrar OP Prevista';
    bodyEl.innerHTML = `
      <div class="notice-warn" style="margin-bottom:0; border-color:#fecaca; background:#fef2f2; color:#991b1b;">
        Confirma o encerramento da OP Prevista <strong>${op.id}</strong> (${op.produto})?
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
  _gradeActionCtx = null;
  document.getElementById('grade-action-modal').classList.remove('open');
}
async function submitGradeAction(e) {
  e.preventDefault();
  if (!_gradeActionCtx) { closeGradeActionModal(); return; }
  const { tipo, opId } = _gradeActionCtx;
  const op = state.ops.find(o => o.id === opId);
  if (!op) { closeGradeActionModal(); return; }
  const fd = new FormData(e.target);

  if (tipo === 'data') {
    const novaData = String(fd.get('novaData') || '').trim();
    if (!novaData) { showToast('Informe a nova data prevista.'); return; }
    op.dataProgramada = novaData;
    showToast(`${op.id}: data prevista atualizada para ${formatDateBR(novaData)}.`);
  } else if (tipo === 'prioridade') {
    const novaPrio = String(fd.get('novaPrioridade') || 'Normal');
    op.prioridade = novaPrio;
    showToast(`${op.id}: prioridade alterada para ${novaPrio}.`);
  } else if (tipo === 'cancelar') {
    op.tipoOp = 'P';
    op.status = 'Prevista';
    showToast(`${op.id}: retornada para Prevista.`);
  } else if (tipo === 'encerrar') {
    if (op.status !== 'Prevista') {
      showToast('Somente OPs Previstas podem ser encerradas.');
      closeGradeActionModal();
      return;
    }
    op.status = 'Concluída';
    closeGradeActionModal();
    renderAll();
    showToast(`${op.id}: OP Prevista encerrada.`);
    await syncOpProtheus(op, { encerrar: true });
    return;
  } else if (tipo === 'status') {
    const novoTipo = String(fd.get('novoStatus') || 'P');
    if (op.status === 'Prevista' && novoTipo === 'F' && !canFirmarOp(op)) {
      showToast('Bloqueado: só é possível firmar OP Prevista 100% reservada ou 100% empenhada.');
      return;
    }
    op.tipoOp = novoTipo;
    if (novoTipo === 'P') {
      op.status = 'Prevista';
    } else if (op.status === 'Prevista' || op.status === 'Programada') {
      op.status = 'Em Produção';
    }
    showToast(`${op.id}: status alterado para ${op.status}.`);
  }

  closeGradeActionModal();
  renderAll();
  await syncOpProtheus(op);
}
function submitGradeActionPlaceholder(e) {
  return submitGradeAction(e);
}

