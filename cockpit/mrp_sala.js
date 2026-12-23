// MRP Planejamento: Sala de Controle

function renderSalaDeControle() {
  let list = [...state.ops];
  if (state.salaReactorFilter !== 'ALL') list = list.filter(o => o.reator === state.salaReactorFilter);
  list.sort((a, b) => a.vencimento.localeCompare(b.vencimento));
  const sel = state.ops.find(o => o.id === state.selectedOpId) || list[0] || state.ops[0];
  if (sel) state.selectedOpId = sel.id;

  return `
    <section>
      <div class="sec-head">
        <span class="sec-label">Ocupação dos Reatores (${REACTORS.length} • Buffer SZ3)</span>
        <button class="btn-ghs btn-ghs-sm ${state.salaReactorFilter === 'ALL' ? 'btn-ghs-primary' : ''}" onclick="setSalaReactorFilter('ALL')">Todos os Reatores</button>
      </div>
      <div class="reat-grid-3">
        ${REACTORS.map(r => {
          const m = getReactorMetrics(r.id);
          const opsReat = state.ops.filter(o => o.reator === r.id && o.status !== 'Concluída');
          const topOp = opsReat.find(o => o.status === 'Em Produção' || o.status === 'Em CQ') || opsReat[0] || null;
          const isCip = (topOp && (topOp.status === 'Pausada / Limpeza' || topOp.status === 'Pausada / CIP')) || String(r.status || '').toUpperCase().includes('LIMPEZA') || String(r.status || '').toUpperCase().includes('CIP');
          const isLivre = opsReat.length === 0;
          const stLabel = isCip ? 'Limpeza' : isLivre ? 'Livre' : 'Operando';
          const stClass = isCip ? 'st-cip' : isLivre ? 'pr-normal' : 'st-conc';
          const tankColor = isCip ? '#f97316' : isLivre ? '#cbd5e1' : m.occ >= 95 ? '#ef4444' : m.occ >= 80 ? '#f59e0b' : '#10b981';
          const pctColor = isCip ? '#ea580c' : isLivre ? '#64748b' : m.occ >= 95 ? '#dc2626' : m.occ >= 80 ? '#d97706' : '#059669';
          const pctFill = isLivre ? 8 : Math.max(20, m.occ);
          return `
            <button type="button" class="reat-card ${state.salaReactorFilter === r.id ? 'active' : ''}" onclick="setSalaReactorFilter('${state.salaReactorFilter === r.id ? 'ALL' : r.id}')">
              <div class="reat-card-top">
                <div style="display:flex; align-items:center; gap:12px; min-width:0; flex:1;">
                  <div class="reat-tank" style="border-color:${isLivre ? '#cbd5e1' : tankColor};" title="Ocupação: ${m.occ}%">
                    <div class="reat-tank-fill" style="height:${pctFill}%; background:${tankColor};"></div>
                  </div>
                  <div style="min-width:0; flex:1;">
                    <div class="reat-name" title="${r.id} — ${r.type}">${r.id}${r.type && r.type !== r.id ? ' • ' + r.type : ''}</div>
                    <div class="kpi-sub">${formatNumber(r.capacity)} kg • Buf ${r.buffer || '--'}</div>
                    <div style="margin-top:5px;"><span class="pill ${stClass}">${stLabel}</span></div>
                  </div>
                </div>
                <div style="text-align:right; flex-shrink:0;">
                  <div style="font-size:0.98rem; font-weight:800; color:${pctColor};">${m.occ}%</div>
                  <div class="kpi-sub">${m.count} OP(s)</div>
                </div>
              </div>
              <div class="reat-card-foot">
                ${topOp
                  ? `<strong style="color:#0f172a;">${topOp.id}</strong> • ${topOp.produto}`
                  : `<span style="color:#94a3b8;">Sem OP programada</span>`}
              </div>
            </button>
          `;
        }).join('')}
      </div>
    </section>
  `;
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
  op.turno = fd.get('turno');
  op.prioridade = fd.get('prioridade');
  op.tipoOp = tp;
  op.status = tp === 'P' ? 'Prevista' : 'Firme';
  op.operador = fd.get('operador'); op.observacoes = fd.get('observacoes');
  if (ctx === 'drawer') closeDrawer();
  await syncOpProtheus(op);
  showToast(`${op.id} atualizada (${op.status}).`);
  renderAll();
}

