// MRP Planejamento: Sala de Controle

function getReactorProdMetrics(reactorId) {
  const r = REACTORS.find(x => x.id === reactorId);
  const cap = r ? Number(r.capacity || 0) : 0;
  const ops = state.ops.filter(o => o.reator === reactorId && (o.status === 'Em Produção' || o.status === 'Em CQ'));
  const fila = state.ops.filter(o => o.reator === reactorId && o.status === 'Programada');
  const previstas = state.ops.filter(o => o.reator === reactorId && o.status === 'Prevista');
  const volOp = ops.reduce((a, o) => {
    const saldo = Math.max(0, Number(o.volume || 0) - Number(o.produzido || 0)) || Number(o.volume || 0);
    return a + saldo;
  }, 0);
  const volFila = fila.reduce((a, o) => a + Number(o.volume || 0), 0);
  const volPrev = previstas.reduce((a, o) => a + Number(o.volume || 0), 0);
  const batOp = (cap > 0 && volOp > 0) ? Math.ceil(volOp / cap) : 0;
  const occ = cap > 0 ? Math.min(100, Math.round((volOp / cap) * 100)) : 0;
  return {
    cap, ops, count: ops.length, volOp, batOp,
    fila, filaCount: fila.length, volFila,
    previstas, prevCount: previstas.length, volPrev,
    occ
  };
}

function renderSalaDeControle() {
  const orderGroups = ['Reatores', 'Tanques'];
  const groups = new Map();
  REACTORS.forEach(r => {
    const g = classifyReactorType(r);
    if (!orderGroups.includes(g)) return;
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push(r);
  });

  const sortedGroupNames = Array.from(groups.keys()).sort((a, b) => orderGroups.indexOf(a) - orderGroups.indexOf(b));

  return sortedGroupNames.map(gName => {
    const reatoresGrupo = groups.get(gName) || [];
    const isCollapsed = !!(state.salaCollapsedGroups && state.salaCollapsedGroups[gName]);
    return `
      <section>
        <div class="sec-head" style="cursor:pointer;" onclick="toggleSalaGroup('${gName}')">
          <span class="sec-label">${gName} (${reatoresGrupo.length})</span>
          <button type="button" class="btn-ghs btn-ghs-sm" style="width:30px; padding:0; justify-content:center; font-weight:800;" title="${isCollapsed ? 'Expandir' : 'Recolher'}">${isCollapsed ? '+' : '−'}</button>
        </div>
        ${isCollapsed ? '' : `
        <div class="reat-grid-3">
          ${reatoresGrupo.map(r => {
            const m = getReactorProdMetrics(r.id);
            const opsReat = m.ops;
            const topOp = opsReat.find(o => o.status === 'Em Produção') || opsReat[0] || null;
            const isLivre = opsReat.length === 0;
            const isCQ = !isLivre && opsReat.every(o => o.status === 'Em CQ');
            const stLabel = isLivre ? 'Livre' : isCQ ? 'Em CQ' : 'Operando';
            const stClass = isLivre ? 'pr-normal' : isCQ ? 'st-cq' : 'st-conc';
            const tankColor = isLivre ? '#cbd5e1' : isCQ ? '#7c3aed' : m.occ >= 95 ? '#ef4444' : m.occ >= 80 ? '#f59e0b' : '#10b981';
            const pctColor = isLivre ? '#64748b' : isCQ ? '#6d28d9' : m.occ >= 95 ? '#dc2626' : m.occ >= 80 ? '#d97706' : '#059669';
            const pctFill = isLivre ? 8 : Math.max(20, m.occ);
            return `
              <button type="button" class="reat-card" onclick="openReactorOpsModal('${r.id}')">
                <div class="reat-card-top">
                  <div style="display:flex; align-items:center; gap:12px; min-width:0; flex:1;">
                    <div class="reat-tank" style="border-color:${isLivre ? '#cbd5e1' : tankColor};" title="Ocupação: ${m.occ}%">
                      <div class="reat-tank-fill" style="height:${pctFill}%; background:${tankColor};"></div>
                    </div>
                    <div style="min-width:0; flex:1;">
                      <div class="reat-name" title="${r.id} — ${r.type}">${r.id}${r.type && r.type !== r.id ? ' • ' + r.type : ''}</div>
                      <div class="kpi-sub" style="white-space:normal; overflow:visible;">${r.capacity > 0 ? formatNumber(r.capacity) + ' kg • ' : ''}Buffer: ${r.buffer || '--'}</div>
                      <div style="margin-top:5px;"><span class="pill ${stClass}">${stLabel}</span></div>
                    </div>
                  </div>
                  <div style="text-align:right; flex-shrink:0;">
                    <div style="font-size:0.98rem; font-weight:800; color:${pctColor};">${m.occ}%</div>
                    <div class="kpi-sub">${m.count} OP(s)</div>
                  </div>
                </div>
                <div class="reat-card-foot">
                  <div class="reat-stat-row ${m.count > 0 ? 'reat-stat-op' : 'reat-stat-empty'}">
                    <span class="reat-stat-lbl"><span class="reat-stat-dot"></span>Operando</span>
                    <span class="reat-stat-val">${m.count} OP(s) • ${formatDec(m.volOp)} KG${m.batOp > 1 ? `<span class="reat-bat-badge">${m.batOp} bat.</span>` : m.batOp === 1 ? '<span class="reat-bat-badge ok">1 bat.</span>' : ''}</span>
                  </div>
                  <div class="reat-stat-row ${m.filaCount > 0 ? 'reat-stat-fila' : 'reat-stat-empty'}">
                    <span class="reat-stat-lbl"><span class="reat-stat-dot"></span>Em Fila (Firmes)</span>
                    <span class="reat-stat-val">${m.filaCount} OP(s) • ${formatDec(m.volFila)} KG</span>
                  </div>
                  <div class="reat-stat-row ${m.prevCount > 0 ? 'reat-stat-prev' : 'reat-stat-empty'}">
                    <span class="reat-stat-lbl"><span class="reat-stat-dot"></span>Previstas</span>
                    <span class="reat-stat-val">${m.prevCount} OP(s) • ${formatDec(m.volPrev)} KG</span>
                  </div>
                </div>
              </button>
            `;
          }).join('')}
        </div>
        `}
      </section>
    `;
  }).join('');
}

function toggleSalaGroup(gName) {
  if (!state.salaCollapsedGroups) state.salaCollapsedGroups = {};
  state.salaCollapsedGroups[gName] = !state.salaCollapsedGroups[gName];
  renderAll();
}

const _reactorExpandedParents = {};

function buildReactorOpsTable(opsList, reactorId, cap, secKey) {
  const sorted = [...opsList].sort((a, b) => a.id.localeCompare(b.id));
  const grupos = new Map();
  sorted.forEach(op => {
    const numOp = op.id.slice(0, 6);
    if (!grupos.has(numOp)) grupos.set(numOp, []);
    grupos.get(numOp).push(op);
  });
  const rowsHtml = Array.from(grupos.entries()).map(([numOp, arr]) => {
    const pai = arr.find(o => o.id.slice(8, 11) === '001') || arr[0];
    const filhas = arr.filter(o => o.id !== pai.id);
    const hasFilhas = filhas.length > 0;
    const expKey = `${secKey}_${numOp}`;
    const exp = !!_reactorExpandedParents[expKey];
    const renderRow = (op, isFilha) => {
      const saldo = Math.max(0, Number(op.volume || 0) - Number(op.produzido || 0)) || Number(op.volume || 0);
      const batInfo = (cap > 0 && saldo > cap)
        ? `<div class="ghs-card-sub">Batelada: ${formatNumber(cap)} kg (${Math.ceil(saldo / cap)} bat.)</div>`
        : '';
      return `
      <tr ondblclick="openProtheusOpForm('${op.id}')" style="cursor:pointer; ${isFilha ? 'background:#f8fafc;' : ''}" title="Duplo clique para editar a OP">
        <td style="width:42px; text-align:center;">
          ${!isFilha && hasFilhas
            ? `<button type="button" class="btn-ghs btn-ghs-sm" style="width:26px; height:24px; padding:0; justify-content:center; font-weight:800;" onclick="event.stopPropagation();toggleReactorOpGroup('${reactorId}','${expKey}')" title="${exp ? 'Recolher filhas' : 'Expandir filhas'}">${exp ? '−' : '+'}</button>`
            : isFilha ? '<span style="color:#94a3b8; font-weight:800;">↳</span>' : ''}
        </td>
        <td>
          <strong class="op-code">${op.id}</strong>
          ${!isFilha && hasFilhas ? `<span class="pill pr-normal" style="margin-left:6px;">+${filhas.length}</span>` : ''}
        </td>
        <td><strong>${op.produto}</strong></td>
        <td>${op.lote}</td>
        <td class="num">${formatNumber(op.volume)} kg/L${batInfo}</td>
        <td>${getDueBadge(op.vencimento)}</td>
        <td>${formatDateBR(op.dataProgramada)}</td>
        <td>${op.operadorNome || (op.operador && op.operador !== 'Não definido' ? op.operador : '—')}</td>
        <td>${op.turno || '1º Turno'}</td>
        <td><span class="pill ${statusClass(op.status)}">${op.status}</span></td>
        <td>${getOpReservaBadge(op)}</td>
      </tr>
    `;
    };
    return renderRow(pai, false) + (exp ? filhas.map(f => renderRow(f, true)).join('') : '');
  }).join('');

  return `
    <table class="ghs-table">
      <thead>
        <tr>
          <th></th><th>OP</th><th>Produto</th><th>Lote</th><th class="num">Volume</th>
          <th>Entrega</th><th>Previsão Ini</th><th>Operador</th><th>Turno</th><th>Status</th><th>Reserva / Emp.</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>
  `;
}

function openReactorOpsModal(reactorId) {
  const r = REACTORS.find(x => x.id === reactorId);
  const m = getReactorProdMetrics(reactorId);
  const totalOps = m.count + m.filaCount + m.prevCount;
  document.getElementById('reactor-ops-title').textContent = `${reactorId}${r && r.type && r.type !== reactorId ? ' • ' + r.type : ''} (${totalOps} OPs)`;
  document.getElementById('reactor-ops-sub').textContent = `Buffer: ${r ? r.buffer || '--' : '--'} • Ocupação: ${m.occ}% • Operando: ${m.count} | Fila: ${m.filaCount} | Previstas: ${m.prevCount} • Duplo clique para editar`;
  const body = document.getElementById('reactor-ops-body');
  if (totalOps === 0) {
    body.innerHTML = '<div style="padding:36px; text-align:center; color:#64748b;">Nenhuma OP em Produção, em Fila ou Prevista neste equipamento.</div>';
  } else {
    const sections = [
      { key: 'op', title: 'Operando (Em Produção / Em CQ)', list: m.ops, vol: m.volOp, cls: 'reat-stat-op' },
      { key: 'fila', title: 'Em Fila (Firmes)', list: m.fila, vol: m.volFila, cls: 'reat-stat-fila' },
      { key: 'prev', title: 'Previstas (Não Firmes)', list: m.previstas, vol: m.volPrev, cls: 'reat-stat-prev' }
    ].filter(s => s.list.length > 0);

    body.innerHTML = sections.map(s => `
      <div style="margin-bottom:14px;">
        <div class="reat-stat-row ${s.cls}" style="border-radius:0; padding:8px 14px; font-size:0.8rem;">
          <span class="reat-stat-lbl"><span class="reat-stat-dot"></span>${s.title}</span>
          <span class="reat-stat-val">${s.list.length} OP(s) • ${formatDec(s.vol)} KG</span>
        </div>
        ${buildReactorOpsTable(s.list, reactorId, m.cap, s.key)}
      </div>
    `).join('');
  }
  document.getElementById('reactor-ops-modal').classList.add('open');
}

function toggleReactorOpGroup(reactorId, expKey) {
  _reactorExpandedParents[expKey] = !_reactorExpandedParents[expKey];
  openReactorOpsModal(reactorId);
}

function closeReactorOpsModal() {
  document.getElementById('reactor-ops-modal').classList.remove('open');
}

function addBusinessDaysIso(isoDate, dias) {
  if (!isoDate) return '';
  const d = new Date(isoDate + 'T12:00:00');
  let rem = Math.max(0, Number(dias || 0));
  if (rem === 0) {
    while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  }
  while (rem > 0) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() !== 0 && d.getDay() !== 6) rem--;
  }
  return d.toISOString().slice(0, 10);
}

function recalcLeadtimeEntrega(dtIni, ltDias) {
  const entEl = document.querySelector('#op-prot-form input[name="vencimento"]');
  if (entEl && dtIni) entEl.value = addBusinessDaysIso(dtIni, ltDias);
}

function onProtheusReatorChange(reatorId) {
  const bufEl = document.getElementById('op-prot-buf');
  const r = REACTORS.find(x => x.id === reatorId);
  if (bufEl && r) bufEl.value = r.buffer || '';
}

function openProtheusOpForm(opId) {
  const op = state.ops.find(o => o.id === opId);
  if (!op) return;
  loadOpersProtheus();
  const modal = document.getElementById('op-protheus-modal');
  modal.dataset.opId = opId;
  document.getElementById('op-prot-sub').textContent = `${op.id} • ${op.produto}`;
  const numOp = op.id.slice(0, 6);
  const itemOp = op.id.slice(6, 8) || '01';
  const seqOp = op.id.slice(8, 11) || '001';
  const ltDias = Number(op.leadtimeDias || 0);
  const isConcluida = (op.status === 'Concluída');
  const canSwapReactor = !isConcluida && !op.checklistFeito;
  const disAttr = isConcluida ? 'disabled' : '';
  const roStyle = isConcluida ? 'background:#f8fafc; color:#475569;' : '';
  document.getElementById('op-prot-title').textContent = isConcluida
    ? 'Ordens de Produção - VISUALIZAR (ENCERRADA)'
    : 'Ordens de Produção - ALTERAR';
  document.getElementById('op-prot-form').innerHTML = `
    <div style="display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); gap:10px;">
      <div class="f-group"><label>Número da OP</label><input type="text" readonly class="f-inp" style="background:#f8fafc;" value="${numOp}"></div>
      <div class="f-group"><label>Item</label><input type="text" readonly class="f-inp" style="background:#f8fafc;" value="${itemOp}"></div>
      <div class="f-group"><label>Sequência</label><input type="text" readonly class="f-inp" style="background:#f8fafc;" value="${seqOp}"></div>
      <div class="f-group"><label>Armazém (Buffer)</label><input type="text" id="op-prot-buf" readonly class="f-inp" style="background:#f8fafc;" value="${op.armazem || ''}"></div>
      <div class="f-group" style="grid-column:span 2;"><label>Produto</label><input type="text" readonly class="f-inp" style="background:#f8fafc;" value="${op.produtoCod || ''} — ${op.produto}"></div>
      <div class="f-group"><label>Quantidade</label><input type="text" readonly class="f-inp" style="background:#f8fafc;" value="${formatNumber(op.volume)}"></div>
      <div class="f-group"><label>Lote UNIMOL</label><input type="text" readonly class="f-inp" style="background:#f8fafc;" value="${op.lote || ''}"></div>
      <div class="f-group">
        <label>Previsão Início</label>
        <input type="date" name="dataProgramada" class="f-inp" ${disAttr} style="${roStyle}" value="${op.dataProgramada || ''}" onchange="recalcLeadtimeEntrega(this.value, ${ltDias})">
      </div>
      <div class="f-group">
        <label>Entrega (LeadTime: ${ltDias}d úteis)</label>
        <input type="date" name="vencimento" class="f-inp" ${disAttr} style="${roStyle}" value="${op.vencimento || ''}">
      </div>
      <div class="f-group">
        <label>Reator ${isConcluida ? '(Bloqueado)' : canSwapReactor ? '' : '(Checklist OK)'}</label>
        ${canSwapReactor ? `
          <select name="reator" class="f-sel" onchange="onProtheusReatorChange(this.value)">
            ${op.reator && !REACTORS.some(r => r.id === op.reator) ? `<option value="${op.reator}" selected>${op.reator} (Atual)</option>` : ''}
            ${REACTORS.map(r => `<option value="${r.id}" ${op.reator === r.id ? 'selected' : ''}>${r.id} • ${r.type} (Buf ${r.buffer || '--'})</option>`).join('')}
          </select>
        ` : `<input type="text" readonly class="f-inp" style="background:#f8fafc;" value="${op.reator || ''}">`}
      </div>
      <div class="f-group"><label>Status</label><input type="text" readonly class="f-inp" style="background:#f8fafc;" value="${op.status}"></div>
      <div class="f-group">
        <label>Prioridade</label>
        <select name="prioridade" class="f-sel" ${disAttr} style="${roStyle}">
          ${PRIORITY_LIST.map(p => `<option value="${p}" ${op.prioridade === p ? 'selected' : ''}>${p}</option>`).join('')}
        </select>
      </div>
      <div class="f-group">
        <label>Turno</label>
        <select name="turno" class="f-sel" ${disAttr} style="${roStyle}">
          <option value="1º Turno" ${op.turno === '1º Turno' ? 'selected' : ''}>1º Turno</option>
          <option value="2º Turno" ${op.turno === '2º Turno' ? 'selected' : ''}>2º Turno</option>
          <option value="3º Turno" ${op.turno === '3º Turno' ? 'selected' : ''}>3º Turno</option>
        </select>
      </div>
      <div class="f-group" style="grid-column:span 2;">
        <label>Operador</label>
        <select name="operador" class="f-sel" ${disAttr} style="${roStyle}">
          <option value="">-- Não definido --</option>
          ${OPERATORS.map(o => {
            const oid = typeof o === 'object' ? o.id : o;
            const oname = typeof o === 'object' ? o.nome : o;
            return `<option value="${oid}" ${op.operador === oid ? 'selected' : ''}>${oname} (${oid})</option>`;
          }).join('')}
        </select>
      </div>
      <div class="f-group" style="grid-column:span 4;">
        <label>Observação</label>
        <textarea name="observacoes" rows="2" class="f-txt" ${isConcluida ? 'readonly' : ''} style="${roStyle}">${op.observacoes || ''}</textarea>
      </div>
      <div class="f-group" style="grid-column:span 4;">
        <div style="padding:8px 12px; border-radius:8px; border:1px solid ${isConcluida ? '#bbf7d0' : '#e2e8f0'}; background:${isConcluida ? '#f0fdf4' : '#f8fafc'}; font-size:0.78rem; color:${isConcluida ? '#166534' : '#475569'}; display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px;">
          ${isConcluida
            ? `<span><strong>Fechada / Encerrada por:</strong> ${op.ultAlteracaoUsr || 'Não registrado'}</span><span><strong>Data do Fechamento:</strong> ${op.dataEncerramento ? formatDateBR(op.dataEncerramento) : (op.ultAlteracaoData || '—')}</span>`
            : `<span><strong>Última alteração:</strong> ${op.ultAlteracaoUsr || 'Nenhuma alteração registrada'}</span><span><strong>Data:</strong> ${op.ultAlteracaoData || '—'}</span>`
          }
        </div>
      </div>
    </div>
    <div style="display:flex; justify-content:flex-end; gap:8px; margin-top:12px; padding-top:10px; border-top:1px solid var(--border);">
      <button type="button" class="btn-ghs" onclick="closeProtheusOpForm()">${isConcluida ? 'Fechar' : 'Cancelar'}</button>
      ${isConcluida ? '' : '<button type="submit" class="btn-ghs btn-ghs-primary">Salvar na OP</button>'}
    </div>
  `;
  modal.classList.add('open');
}

function closeProtheusOpForm() {
  document.getElementById('op-protheus-modal').classList.remove('open');
}

async function handleSaveProtheusOp(e) {
  e.preventDefault();
  const modal = document.getElementById('op-protheus-modal');
  const op = state.ops.find(o => o.id === modal.dataset.opId);
  if (!op) return;
  if (op.status === 'Concluída') {
    showToast('OP encerrada/concluída não pode ser alterada.');
    closeProtheusOpForm();
    return;
  }
  const fd = new FormData(e.target);
  const dtIni = fd.get('dataProgramada');
  const dtEnt = fd.get('vencimento');
  const reat = fd.get('reator');
  if (dtIni !== null) op.dataProgramada = dtIni;
  if (dtEnt !== null) op.vencimento = dtEnt;
  if (reat) {
    op.reator = reat;
    const rObj = REACTORS.find(x => x.id === reat);
    if (rObj && rObj.buffer) op.armazem = rObj.buffer;
  }
  op.prioridade = fd.get('prioridade');
  op.turno = fd.get('turno');
  op.operador = fd.get('operador');
  op.observacoes = fd.get('observacoes');
  await syncOpProtheus(op);
  closeProtheusOpForm();
  showToast(`${op.id} atualizada no Protheus.`);
  if (op.reator && document.getElementById('reactor-ops-modal').classList.contains('open')) {
    openReactorOpsModal(op.reator);
  }
  renderAll();
}

function renderOpAdminForm(op, ctx) {
  return `
    <div class="ghs-card-head">
      <div style="width:100%;">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <span class="op-code">${op.id} • ${op.lote}</span>
          <span class="pill ${statusClass(op.status)}">${op.status}</span>
        </div>
        <div class="op-name" style="margin-top:4px;">${op.produto}</div>
        <div class="ghs-card-sub">Vol: ${formatNumber(op.volume)} kg/L • Venc: ${formatDateBR(op.vencimento)}</div>
      </div>
    </div>
    <form onsubmit="handleSaveOp(event, '${op.id}', '${ctx}')" class="form-pad">
      ${op.status === 'Prevista' ? '<div class="notice-warn">OP <strong>Prevista</strong>: ao definir <strong>Reator</strong> e <strong>Data Programada</strong>, a programação é gravada na OP.</div>' : ''}
      <div class="form-grid-2">
        <div class="f-group">
          <label>Reator (Informativo)</label>
          <input type="text" readonly value="${op.reator ? op.reator + (op.armazem ? ' (Buf ' + op.armazem + ')' : '') : 'Não definido'}" class="f-inp" style="background:#f8fafc; color:#475569;">
        </div>
        <div class="f-group">
          <label>Data Programada (Informativo)</label>
          <input type="text" readonly value="${formatDateBR(op.dataProgramada)}" class="f-inp" style="background:#f8fafc; color:#475569;">
        </div>
        <div class="f-group">
          <label>Turno</label>
          <select name="turno" class="f-sel">
            <option value="1º Turno" ${op.turno === '1º Turno' ? 'selected' : ''}>1º Turno</option>
            <option value="2º Turno" ${op.turno === '2º Turno' ? 'selected' : ''}>2º Turno</option>
            <option value="3º Turno" ${op.turno === '3º Turno' ? 'selected' : ''}>3º Turno</option>
          </select>
        </div>
        <div class="f-group">
          <label>Prioridade</label>
          <select name="prioridade" class="f-sel">
            ${PRIORITY_LIST.map(p => `<option value="${p}" ${op.prioridade === p ? 'selected' : ''}>${p}</option>`).join('')}
          </select>
        </div>
        <div class="f-group">
          <label>Status (Prevista / Firme)</label>
          <select name="tipoOp" class="f-sel">
            <option value="P" ${op.tipoOp === 'P' ? 'selected' : ''}>Prevista</option>
            <option value="F" ${op.tipoOp !== 'P' ? 'selected' : ''}>Firme</option>
          </select>
        </div>
        <div class="f-group">
          <label>Operador</label>
          <select name="operador" class="f-sel">
            <option value="">-- Não definido --</option>
            ${OPERATORS.map(o => {
              const oid = typeof o === 'object' ? o.id : o;
              const oname = typeof o === 'object' ? o.nome : o;
              return `<option value="${oid}" ${op.operador === oid ? 'selected' : ''}>${oname} (${oid})</option>`;
            }).join('')}
          </select>
        </div>
      </div>
      <div class="f-group">
        <label>Observações</label>
        <textarea name="observacoes" rows="3" class="f-txt">${op.observacoes || ''}</textarea>
      </div>
      <button type="submit" class="btn-ghs btn-ghs-primary" style="width:100%; justify-content:center; height:40px;">Salvar Alterações</button>
    </form>
  `;
}

function setSalaDueFilter(k) { state.salaDueFilter = k; renderAll(); }
function setSalaReactorFilter(r) { state.salaReactorFilter = r; renderAll(); }
function selectSalaOp(id) { state.selectedOpId = id; renderAll(); }
async function handleSaveOp(e, id, ctx) {
  e.preventDefault();
  const op = state.ops.find(o => o.id === id);
  if (!op) return;
  const fd = new FormData(e.target);
  const tp = fd.get('tipoOp') || op.tipoOp || 'P';
  if (op.status === 'Prevista' && tp === 'F' && !canFirmarOp(op)) {
    showToast('Bloqueado: só é possível firmar OP Prevista 100% reservada ou 100% empenhada.');
    return;
  }
  op.turno = fd.get('turno');
  op.prioridade = fd.get('prioridade');
  op.tipoOp = tp;
  op.status = tp === 'P' ? 'Prevista' : 'Em Produção';
  op.operador = fd.get('operador'); op.observacoes = fd.get('observacoes');
  if (ctx === 'drawer') closeDrawer();
  await syncOpProtheus(op);
  showToast(`${op.id} atualizada (${op.status}).`);
  renderAll();
}

