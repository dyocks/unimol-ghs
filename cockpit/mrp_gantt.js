// MRP Planejamento: Gantt por Reator

function renderGantt() {
  const sched = state.ops.filter(o => o.reator && o.dataProgramada);
  const cip = sched.reduce((s, o) => s + Number(o.cipH || 0), 0);
  const avg = Math.round(REACTORS.reduce((s, r) => s + getReactorMetrics(r.id).occ, 0) / REACTORS.length);
  const cols = state.ganttScale === 'dia'
    ? [{ k: '1º Turno', l: '06h–14h (1º Turno)' }, { k: '2º Turno', l: '14h–22h (2º Turno)' }]
    : state.ganttScale === 'semana'
      ? [
          { k: '2026-12-21', l: 'Seg 21/12' }, { k: '2026-12-22', l: 'Ter 22/12 (Hoje)' },
          { k: '2026-12-23', l: 'Qua 23/12' }, { k: '2026-12-24', l: 'Qui 24/12' },
          { k: '2026-12-25', l: 'Sex 25/12' }, { k: '2026-12-26', l: 'Sáb 26/12' }
        ]
      : [{ k: 'W1', l: '01–07 Dez' }, { k: 'W2', l: '08–14 Dez' }, { k: 'W3', l: '15–21 Dez' }, { k: 'W4', l: '22–28 Dez' }, { k: 'W5', l: '29–31 Dez' }];

  const getCell = (rid, ck) => sched.filter(op => {
    if (op.reator !== rid) return false;
    if (state.ganttScale === 'dia') return op.dataProgramada === TODAY && op.turno === ck;
    if (state.ganttScale === 'semana') return op.dataProgramada === ck;
    const d = parseInt(op.dataProgramada.split('-')[2], 10);
    if (ck === 'W1') return d <= 7; if (ck === 'W2') return d <= 14; if (ck === 'W3') return d <= 21; if (ck === 'W4') return d <= 28; return d >= 29;
  });

  return `
    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
      <div style="display:flex; gap:12px; flex-wrap:wrap;">
        <div class="kpi-btn"><span class="kpi-lbl">Ocupação Média</span><span class="kpi-val c-blue">${avg}%</span></div>
        <div class="kpi-btn"><span class="kpi-lbl">OPs Programadas</span><span class="kpi-val">${sched.length}</span></div>
        <div class="kpi-btn"><span class="kpi-lbl">Horas de Limpeza</span><span class="kpi-val c-amber">${cip}h</span></div>
      </div>
      <div class="seg-group">
        ${['dia', 'semana', 'mes'].map(s => `<button class="seg-btn ${state.ganttScale === s ? 'active' : ''}" onclick="setGanttScale('${s}')">${s === 'dia' ? 'Dia' : s === 'semana' ? 'Semana' : 'Mês'}</button>`).join('')}
      </div>
    </div>
    <div class="ghs-card">
      <div class="tbl-wrap">
        <table class="ghs-table">
          <thead><tr><th style="width:150px;">Reator</th>${cols.map(c => `<th>${c.l}</th>`).join('')}</tr></thead>
          <tbody>
            ${REACTORS.map(r => `
              <tr>
                <td><strong>${r.id}</strong><div class="ghs-card-sub">Buf ${r.buffer} • ${formatNumber(r.capacity)} L</div></td>
                ${cols.map(c => `<td style="vertical-align:top;">${getCell(r.id, c.k).map(op => `
                  <div class="gantt-block" onclick="openDrawer('${op.id}')">
                    ${op.cipH > 0 ? `<div class="gantt-cip cip-hatch" title="Limpeza ${op.cipH}h">LIMP</div>` : ''}
                    <div class="gantt-body ${ganttBarClass(op.status)}">
                      <div style="display:flex; justify-content:space-between; font-size:0.72rem; font-weight:800;"><span>${op.id}</span><span>${op.duracaoH}h</span></div>
                      <div style="font-size:0.74rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${op.produto}</div>
                    </div>
                  </div>`).join('')}</td>`).join('')}
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}
function setGanttScale(s) { state.ganttScale = s; renderAll(); }

