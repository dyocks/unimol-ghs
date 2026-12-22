// Início: Command Center da Planta

function renderInicioCommandCenter() {
  const totalOps = state.ops.length;
  const progOps = state.ops.filter(o => o.reator && o.dataProgramada);
  const emProdOps = state.ops.filter(o => o.status === 'Em Produção' || o.status === 'Em CQ');
  const comRes = state.ops.filter(o => Number(o.qtdReservas || 0) > 0).length;
  const pctFefo = totalOps > 0 ? Math.round((comRes / totalOps) * 100) : 0;
  const volProg = progOps.reduce((s, o) => s + Number(o.volume || 0), 0);
  const volTotal = state.ops.reduce((s, o) => s + Number(o.volume || 0), 0);
  const avgOcc = REACTORS.length > 0
    ? Math.round(REACTORS.reduce((s, r) => s + getReactorMetrics(r.id).occ, 0) / REACTORS.length)
    : 0;
  const stats = getUnscheduledStats();
  const blk = state.fiscalItems.filter(i => i.status === 'BLOQUEADO').length;
  const pctAbast = totalOps > 0 ? Math.min(100, Math.round(((comRes + emProdOps.length) / Math.max(1, totalOps)) * 100)) : 0;
  const opFoco = emProdOps[0] || progOps[0] || state.ops[0] || null;

  const barData = REACTORS.slice(0, 6).map(r => ({ id: r.id, occ: getReactorMetrics(r.id).occ }));
  const planPts = [
    Math.round(volTotal * 0.45), Math.round(volTotal * 0.58), Math.round(volTotal * 0.62),
    Math.round(volTotal * 0.78), Math.round(volTotal * 0.85), Math.round(volTotal)
  ];
  const realPts = planPts.map((v, i) => Math.round(v * (0.68 + i * 0.04)));
  const maxP = Math.max(1, ...planPts);
  const toSvgPts = (arr) => arr.map((v, i) => `${16 + i * 44},${76 - Math.round((v / maxP) * 58)}`).join(' ');

  return `
    <section class="cmd-hero">
      <div class="cmd-grid-top">
        <div class="cmd-glass">
          <div class="cmd-title">
            <span>Visão Geral da Planta</span>
            <span class="pill pr-normal">Hoje</span>
          </div>
          <div class="cmd-stat-row">
            <div style="display:flex; align-items:center; gap:9px;">
              <div class="cmd-stat-ico" style="background:#e0f2fe; color:#0369a1;">OP</div>
              <div><div style="font-size:0.78rem; font-weight:700;">OPs em Aberto</div><div class="ghs-card-sub">${emProdOps.length} em execução</div></div>
            </div>
            <strong style="font-size:1.1rem; color:#0f172a;">${totalOps}</strong>
          </div>
          <div class="cmd-stat-row">
            <div style="display:flex; align-items:center; gap:9px;">
              <div class="cmd-stat-ico" style="background:#dcfce7; color:#15803d;">SC0</div>
              <div><div style="font-size:0.78rem; font-weight:700;">Aderência FEFO</div><div class="ghs-card-sub">${comRes} OPs com reserva</div></div>
            </div>
            <strong style="font-size:1.1rem; color:#16a34a;">${pctFefo}%</strong>
          </div>
          <div class="cmd-stat-row">
            <div style="display:flex; align-items:center; gap:9px;">
              <div class="cmd-stat-ico" style="background:#ede9fe; color:#6d28d9;">R</div>
              <div><div style="font-size:0.78rem; font-weight:700;">Reatores Ativos</div><div class="ghs-card-sub">Ocupação média ${avgOcc}%</div></div>
            </div>
            <strong style="font-size:1.1rem; color:#0f172a;">${REACTORS.length}</strong>
          </div>
          <div class="cmd-stat-row">
            <div style="display:flex; align-items:center; gap:9px;">
              <div class="cmd-stat-ico" style="background:#fef3c7; color:#b45309;">KG</div>
              <div><div style="font-size:0.78rem; font-weight:700;">Volume Programado</div><div class="ghs-card-sub">Carteira alocada</div></div>
            </div>
            <strong style="font-size:0.98rem; color:#0072B2;">${formatNumber(volProg)}</strong>
          </div>
        </div>

        <div class="cmd-glass cmd-float-center">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <strong style="font-size:0.80rem; color:#0f172a;">Abastecimento WMS → Buffers</strong>
            <span class="pill st-prog">Tempo real</span>
          </div>
          <div class="ghs-card-sub" style="margin-bottom:8px;">Separação FEFO (Arm. 01 → 81–86)</div>
          <div style="display:flex; align-items:center; gap:10px;">
            <div class="prog-track" style="flex:1; height:9px; margin-top:0;"><div class="prog-fill" style="width:${pctAbast}%; background:linear-gradient(90deg,#f97316,#0072B2);"></div></div>
            <strong style="font-size:1.05rem; color:#0f172a;">${pctAbast}%</strong>
          </div>
        </div>

        <div class="cmd-glass">
          <div class="cmd-title">
            <span>Alertas da Operação</span>
            <span class="pill pr-alta">${stats.overdueToday + blk}</span>
          </div>
          <div class="cmd-alert-item" onclick="setActiveTab('sala')">
            <span class="pill pr-alta">!</span>
            <div><div style="font-size:0.78rem; font-weight:700;">OPs Vencidas / Sem Reator</div><div class="ghs-card-sub">${stats.overdueToday} vencendo hoje/atrasadas • ${stats.total} não programadas</div></div>
          </div>
          <div class="cmd-alert-item" onclick="setActiveTab('fiscal')">
            <span class="pill pr-media">ERP</span>
            <div><div style="font-size:0.78rem; font-weight:700;">Cobertura Fiscal (ERP × WMS)</div><div class="ghs-card-sub">${blk} bloqueios aguardando conciliação</div></div>
          </div>
          <div class="cmd-alert-item" onclick="setActiveTab('kardex')">
            <span class="pill st-cq">FEFO</span>
            <div><div style="font-size:0.78rem; font-weight:700;">Kardex por Lote (SB2 × SD4/SC0)</div><div class="ghs-card-sub">Confronto Físico × Virtual por armazém</div></div>
          </div>
          <div class="cmd-mini-3">
            <div><div class="kpi-lbl">OPs Críticas</div><div style="font-size:1.05rem; font-weight:800;" class="c-red">${stats.overdueToday}</div></div>
            <div><div class="kpi-lbl">Divergências</div><div style="font-size:1.05rem; font-weight:800;" class="c-amber">${blk}</div></div>
            <div><div class="kpi-lbl">Uso Reatores</div><div style="font-size:1.05rem; font-weight:800;" class="c-green">${avgOcc}%</div></div>
          </div>
        </div>
      </div>

      <div class="cmd-grid-bottom">
        <div class="cmd-glass">
          <div class="cmd-title" style="margin-bottom:6px;"><span>Fluxo Fábrica × Buffers</span><span class="ghs-card-sub">KG/L</span></div>
          <div style="border-radius:10px; height:64px; margin-bottom:10px; background:linear-gradient(120deg, rgba(224,242,254,0.7), rgba(241,245,249,0.7)), url('img/planta_cockpit.jpg') center/cover;"></div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
            <div><div class="kpi-lbl">Nos Buffers</div><div style="font-size:1.02rem; font-weight:800; color:#0072B2;">${formatNumber(volProg)}</div><div class="prog-track"><div class="prog-fill" style="width:${volTotal ? Math.round((volProg/volTotal)*100) : 0}%; background:#0072B2;"></div></div></div>
            <div><div class="kpi-lbl">Em Carteira</div><div style="font-size:1.02rem; font-weight:800; color:#16a34a;">${formatNumber(Math.max(0, volTotal - volProg))}</div><div class="prog-track"><div class="prog-fill" style="width:${volTotal ? Math.round(((volTotal-volProg)/volTotal)*100) : 0}%; background:#16a34a;"></div></div></div>
          </div>
        </div>

        <div class="cmd-glass" style="cursor:${opFoco ? 'pointer' : 'default'};" ${opFoco ? `onclick="openDrawer('${opFoco.id}')"` : ''}>
          <div class="cmd-title" style="margin-bottom:6px;">
            <span>OP em Destaque</span>
            ${opFoco ? `<span class="pill ${statusClass(opFoco.status)}">${opFoco.status}</span>` : ''}
          </div>
          ${opFoco ? `
            <div class="op-code" style="font-size:0.90rem;">${opFoco.id}</div>
            <div style="font-size:0.80rem; font-weight:700; color:#0f172a; margin:3px 0 8px 0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${opFoco.produto}</div>
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px; font-size:0.74rem; color:#475569;">
              <div>Reator: <strong>${opFoco.reator || '--'}</strong></div>
              <div>Buffer: <strong>${opFoco.armazem || '--'}</strong></div>
              <div>Volume: <strong>${formatNumber(opFoco.volume)}</strong></div>
              <div>Entrega: <strong>${formatShortDate(opFoco.vencimento)}</strong></div>
            </div>
          ` : '<div class="ghs-card-sub">Nenhuma OP carregada.</div>'}
        </div>

        <div class="cmd-glass">
          <div class="cmd-title" style="margin-bottom:4px;"><span>Planejado × Realizado</span><span class="ghs-card-sub">Semana</span></div>
          <svg viewBox="0 0 260 90" style="width:100%; height:88px;">
            <line x1="12" y1="76" x2="248" y2="76" stroke="#e2e8f0" stroke-width="1"/>
            <polyline fill="none" stroke="#0072B2" stroke-width="2.5" points="${toSvgPts(planPts)}"/>
            <polyline fill="none" stroke="#f97316" stroke-width="2.5" points="${toSvgPts(realPts)}"/>
          </svg>
          <div style="display:flex; gap:12px; font-size:0.72rem; font-weight:700; color:#475569;">
            <span><span style="color:#0072B2;">●</span> Planejado</span>
            <span><span style="color:#f97316;">●</span> Realizado</span>
          </div>
        </div>

        <div class="cmd-glass">
          <div class="cmd-title" style="margin-bottom:6px;"><span>Ocupação por Reator</span><span class="ghs-card-sub">${avgOcc}% méd</span></div>
          <div style="display:flex; align-items:flex-end; justify-content:space-between; gap:8px; height:84px; padding-top:6px;">
            ${barData.map(b => `
              <div style="flex:1; display:flex; flex-direction:column; align-items:center; gap:4px; height:100%; justify-content:flex-end;">
                <div style="width:100%; max-width:22px; height:${Math.max(10, Math.round((b.occ / 100) * 60))}px; border-radius:6px 6px 2px 2px; background:${b.occ >= 80 ? 'linear-gradient(180deg,#f97316,#fb923c)' : 'linear-gradient(180deg,#2563eb,#60a5fa)'};" title="${b.id}: ${b.occ}%"></div>
                <span style="font-size:0.65rem; font-weight:700; color:#475569;">${b.id.replace('REAT','R')}</span>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    </section>
  `;
}

