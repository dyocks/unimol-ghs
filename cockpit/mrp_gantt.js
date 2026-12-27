// MRP Planejamento: Gantt por Reator

function addDaysIso(iso, days) {
  const d = new Date(iso + 'T12:00:00');
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function getMondayIso(iso) {
  const d = new Date(iso + 'T12:00:00');
  const day = d.getDay(); // 0=Dom, 1=Seg ... 6=Sab
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d.toISOString().slice(0, 10);
}

function getGanttColumns() {
  const offset = Number(state.ganttOffset || 0);
  const diasSem = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const mesesPt = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

  if (state.ganttScale === 'dia') {
    const dt = addDaysIso(TODAY, offset);
    const labelDt = `${formatShortDate(dt)}${dt === TODAY ? ' (Hoje)' : ''}`;
    return {
      periodLabel: formatDateBR(dt),
      cols: [
        { k: '1º Turno', l: `06h–14h • 1º Turno (${labelDt})`, dt },
        { k: '2º Turno', l: `14h–22h • 2º Turno (${labelDt})`, dt },
        { k: '3º Turno', l: `22h–06h • 3º Turno (${labelDt})`, dt }
      ]
    };
  }

  if (state.ganttScale === 'semana') {
    const monday = addDaysIso(getMondayIso(TODAY), offset * 7);
    const cols = [];
    for (let i = 0; i < 6; i++) {
      const dt = addDaysIso(monday, i);
      const dObj = new Date(dt + 'T12:00:00');
      const wd = diasSem[dObj.getDay()];
      cols.push({
        k: dt,
        l: `${wd} ${formatShortDate(dt)}${dt === TODAY ? ' (Hoje)' : ''}`
      });
    }
    return {
      periodLabel: `${formatShortDate(cols[0].k)} a ${formatShortDate(cols[cols.length - 1].k)}`,
      cols
    };
  }

  // Escala 'mes': calcula mês com offset e divide em semanas reais do mês
  const base = new Date(TODAY + 'T12:00:00');
  base.setDate(1);
  base.setMonth(base.getMonth() + offset);
  const year = base.getFullYear();
  const monthIdx = base.getMonth();
  const lastDay = new Date(year, monthIdx + 1, 0).getDate();
  const ym = `${year}-${String(monthIdx + 1).padStart(2, '0')}`;
  const mName = mesesPt[monthIdx];
  const ranges = [
    [1, 7],
    [8, 14],
    [15, 21],
    [22, 28]
  ];
  if (lastDay >= 29) ranges.push([29, lastDay]);

  const cols = ranges.map(([ini, fim], idx) => ({
    k: `W${idx + 1}`,
    start: `${ym}-${String(ini).padStart(2, '0')}`,
    end: `${ym}-${String(fim).padStart(2, '0')}`,
    l: `${String(ini).padStart(2, '0')}–${String(fim).padStart(2, '0')} ${mName}`
  }));

  return {
    periodLabel: `${mName}/${year}`,
    cols
  };
}

function renderGantt() {
  const sched = state.ops.filter(o => o.reator && o.dataProgramada && o.status !== 'Concluída');
  const cip = sched.reduce((s, o) => s + Number(o.cipH || 0), 0);
  const avg = REACTORS.length > 0
    ? Math.round(REACTORS.reduce((s, r) => s + getReactorMetrics(r.id).occ, 0) / REACTORS.length)
    : 0;
  const { periodLabel, cols } = getGanttColumns();

  const getCell = (rid, col) => sched.filter(op => {
    if (op.reator !== rid) return false;
    if (state.ganttScale === 'dia') return op.dataProgramada === col.dt && op.turno === col.k;
    if (state.ganttScale === 'semana') return op.dataProgramada === col.k;
    return op.dataProgramada >= col.start && op.dataProgramada <= col.end;
  });

  const allCollapsed = REACTORS.length > 0 && REACTORS.every(r => !!state.ganttCollapsedReactors[r.id]);

  return `
    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
      <div style="display:flex; gap:12px; flex-wrap:wrap;">
        <div class="kpi-btn"><span class="kpi-lbl">Ocupação Média</span><span class="kpi-val c-blue">${avg}%</span></div>
        <div class="kpi-btn"><span class="kpi-lbl">OPs Programadas</span><span class="kpi-val">${sched.length}</span></div>
        <div class="kpi-btn"><span class="kpi-lbl">Horas de Limpeza</span><span class="kpi-val c-amber">${cip}h</span></div>
      </div>
      <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
        <div style="display:flex; align-items:center; gap:6px; background:#fff; border:1.5px solid var(--border); border-radius:10px; padding:4px 8px;">
          <button type="button" class="btn-ghs btn-ghs-sm" onclick="stepGanttOffset(-1)" title="Período anterior">◀ Anterior</button>
          <span style="font-size:0.78rem; font-weight:800; color:#0f172a; min-width:110px; text-align:center;">${periodLabel}</span>
          <button type="button" class="btn-ghs btn-ghs-sm" onclick="resetGanttOffset()" title="Voltar para hoje">Hoje</button>
          <button type="button" class="btn-ghs btn-ghs-sm" onclick="stepGanttOffset(1)" title="Próximo período">Próxima ▶</button>
        </div>
        <button type="button" class="btn-ghs btn-ghs-sm" onclick="toggleAllGanttReactors(${!allCollapsed})" title="${allCollapsed ? 'Expandir todos os reatores' : 'Recolher todos os reatores'}">
          ${allCollapsed ? '+ Expandir Todos' : '− Recolher Todos'}
        </button>
        <div class="seg-group">
          ${['dia', 'semana', 'mes'].map(s => `<button class="seg-btn ${state.ganttScale === s ? 'active' : ''}" onclick="setGanttScale('${s}')">${s === 'dia' ? 'Dia' : s === 'semana' ? 'Semana' : 'Mês'}</button>`).join('')}
        </div>
      </div>
    </div>
    <div class="ghs-card">
      <div class="tbl-wrap">
        <table class="ghs-table">
          <thead><tr><th style="width:180px;">Reator / Tanque</th>${cols.map(c => `<th>${c.l}</th>`).join('')}</tr></thead>
          <tbody>
            ${REACTORS.map(r => {
              const isCol = !!(state.ganttCollapsedReactors && state.ganttCollapsedReactors[r.id]);
              const cellLists = cols.map(c => getCell(r.id, c));
              const totalInPeriod = cellLists.reduce((sum, arr) => sum + arr.length, 0);
              return `
                <tr>
                  <td style="vertical-align:top;">
                    <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:6px;">
                      <div>
                        <strong>${r.id}</strong>
                        <div class="ghs-card-sub">Buf ${r.buffer || '--'} • ${formatNumber(r.capacity)} L</div>
                      </div>
                      <button type="button" class="btn-ghs btn-ghs-sm" style="width:26px; height:24px; padding:0; justify-content:center; font-weight:800; flex-shrink:0;" onclick="toggleGanttReactor('${r.id}')" title="${isCol ? 'Expandir' : 'Recolher'}">${isCol ? '+' : '−'}</button>
                    </div>
                  </td>
                  ${isCol
                    ? `<td colspan="${cols.length}" style="vertical-align:middle; color:#64748b; font-size:0.78rem; background:#f8fafc;">
                        ${totalInPeriod > 0 ? `<strong>${totalInPeriod} OP(s)</strong> programada(s) neste período (clique em <strong>+</strong> para expandir)` : 'Sem OPs programadas neste período'}
                      </td>`
                    : cellLists.map(cellOps => `<td style="vertical-align:top;">${cellOps.map(op => `
                        <div class="gantt-block" onclick="openDrawer('${op.id}')">
                          ${op.cipH > 0 ? `<div class="gantt-cip cip-hatch" title="Limpeza ${op.cipH}h">LIMP</div>` : ''}
                          <div class="gantt-body ${ganttBarClass(op.status)}">
                            <div style="display:flex; justify-content:space-between; font-size:0.72rem; font-weight:800;"><span>${op.id}</span><span>${op.duracaoH}h</span></div>
                            <div style="font-size:0.74rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${op.produto}</div>
                          </div>
                        </div>`).join('')}</td>`).join('')}
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function setGanttScale(s) { state.ganttScale = s; state.ganttOffset = 0; renderAll(); }
function stepGanttOffset(delta) { state.ganttOffset = Number(state.ganttOffset || 0) + delta; renderAll(); }
function resetGanttOffset() { state.ganttOffset = 0; renderAll(); }
function toggleGanttReactor(rid) {
  if (!state.ganttCollapsedReactors) state.ganttCollapsedReactors = {};
  state.ganttCollapsedReactors[rid] = !state.ganttCollapsedReactors[rid];
  renderAll();
}
function toggleAllGanttReactors(collapse) {
  if (!state.ganttCollapsedReactors) state.ganttCollapsedReactors = {};
  REACTORS.forEach(r => { state.ganttCollapsedReactors[r.id] = !!collapse; });
  renderAll();
}

