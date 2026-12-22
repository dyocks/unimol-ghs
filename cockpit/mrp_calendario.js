// MRP Planejamento: Calendário + Carteira

function renderCalendarioCarteira() {
  const unsched = state.ops.filter(o => o.status === 'Não Programada').sort((a, b) => a.vencimento.localeCompare(b.vencimento));
  const sched = state.ops.filter(o => o.dataProgramada && (state.calReactorFilter === 'ALL' || o.reator === state.calReactorFilter));
  const days = ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26'];

  return `
    <div class="split-4-8">
      <div class="ghs-card">
        <div class="ghs-card-head"><div><div class="ghs-card-title">Carteira a Programar (${unsched.length})</div><div class="ghs-card-sub">Ordenadas por vencimento</div></div></div>
        <div class="form-pad" style="max-height:560px; overflow-y:auto;">
          ${unsched.map(op => `
            <div style="padding:10px 12px; border:1.5px solid var(--border); border-radius:10px;">
              <div style="display:flex; justify-content:space-between;"><span class="op-code">${op.id}</span>${getDueBadge(op.vencimento)}</div>
              <div class="op-name" style="margin-top:4px;">${op.produto}</div>
              <div class="ghs-card-sub" style="margin-top:2px;">Lote ${op.lote} • ${formatNumber(op.volume)} kg/L</div>
              <div style="display:flex; justify-content:space-between; align-items:center; margin-top:8px;">
                <span class="pill ${prioClass(op.prioridade)}">${op.prioridade}</span>
                <button class="btn-ghs btn-ghs-primary btn-ghs-sm" onclick="openDrawer('${op.id}')">Programar</button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="ghs-card">
        <div class="ghs-card-head">
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button class="btn-ghs btn-ghs-sm ${state.calReactorFilter === 'ALL' ? 'btn-ghs-primary' : ''}" onclick="setCalReactorFilter('ALL')">Todos</button>
            ${REACTORS.map(r => `<button class="btn-ghs btn-ghs-sm ${state.calReactorFilter === r.id ? 'btn-ghs-primary' : ''}" onclick="setCalReactorFilter('${r.id}')">${r.id}</button>`).join('')}
          </div>
          <div class="seg-group">
            ${['dia', 'semana', 'mes'].map(v => `<button class="seg-btn ${state.calView === v ? 'active' : ''}" onclick="setCalView('${v}')">${v === 'dia' ? 'Dia' : v === 'semana' ? 'Semana' : 'Mês'}</button>`).join('')}
          </div>
        </div>
        <div class="tbl-wrap">
          <table class="ghs-table">
            <thead><tr><th>Turno</th>${days.map(d => `<th>${formatShortDate(d)}${d === TODAY ? ' (Hoje)' : ''}</th>`).join('')}</tr></thead>
            <tbody>
              ${['1º Turno', '2º Turno'].map(t => `
                <tr>
                  <td><strong>${t}</strong></td>
                  ${days.map(d => `<td style="vertical-align:top;">${sched.filter(o => o.dataProgramada === d && o.turno === t).map(op => `
                    <div onclick="openDrawer('${op.id}')" style="padding:6px 8px; border-radius:8px; margin-bottom:6px; cursor:pointer;" class="${statusClass(op.status)}">
                      <div style="font-size:0.74rem; font-weight:800;">${op.id} • ${op.reator}</div>
                      <div style="font-size:0.72rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:130px;">${op.produto}</div>
                    </div>`).join('')}</td>`).join('')}
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}
function setCalView(v) { state.calView = v; renderAll(); }
function setCalReactorFilter(r) { state.calReactorFilter = r; renderAll(); }

