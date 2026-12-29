// Logística: Kardex por Lote (SBJ/SD1/SD2/SD3/SD4/SC0/SB2)

function getKardexComputedData() {
  const prod = state.kardexProdData || KARDEX_DB[state.kardexProduto];
  if (!prod) return null;
  const filtered = prod.movimentos.filter(m => {
    const isPosicao = (m.tipo === 'EMPENHO' || m.tipo === 'RESERVA');
    return (state.kardexArmazem === 'TODOS' || m.armazem === state.kardexArmazem) &&
      (isPosicao || !state.kardexDtIni || m.data >= state.kardexDtIni) &&
      (isPosicao || !state.kardexDtFim || m.data <= state.kardexDtFim) &&
      !!state.kardexTipos[m.tipo];
  });
  const map = new Map();
  const salIniMap = prod.saldosIniciais || {};
  Object.keys(salIniMap).forEach(k => {
    if (Number(salIniMap[k] || 0) !== 0) {
      map.set(k, { lote: k, validade: '', saldoInicial: Number(salIniMap[k] || 0), itens: [] });
    }
  });
  filtered.forEach(m => {
    const key = (m.lote && String(m.lote).trim() !== '') ? String(m.lote).trim() : 'OUTRAS';
    if (!map.has(key)) map.set(key, { lote: key, validade: m.validade || '', saldoInicial: Number(salIniMap[key] || 0), itens: [] });
    const g = map.get(key);
    if (!g.validade && m.validade) g.validade = m.validade;
    g.itens.push(m);
  });
  const lotes = Array.from(map.values()).sort((a, b) => a.lote === 'OUTRAS' ? 1 : b.lote === 'OUTRAS' ? -1 : a.lote.localeCompare(b.lote));
  let tIni = 0, tEnt = 0, tSai = 0, tEmp = 0, tRes = 0;
  const kardexRankIntraDia = (m) => {
    const tipo = String(m.tipo || '').toUpperCase();
    const orig = String(m.origem || '').toUpperCase();
    if (tipo === 'EMPENHO') return 4;
    if (tipo === 'RESERVA') return 5;
    if (tipo === 'ENTRADA' && /\bDE\d?\b|\(DE/.test(orig)) return 3; // entrada de transferência vem após a saída (RE*)
    if (tipo === 'ENTRADA') return 1; // NF entrada / produção
    if (tipo === 'SAIDA') return 2;   // saídas / transferências RE*
    return 6;
  };
  lotes.forEach(g => {
    g.itens.sort((a, b) =>
      String(a.data || '9999-99-99').localeCompare(String(b.data || '9999-99-99')) ||
      kardexRankIntraDia(a) - kardexRankIntraDia(b) ||
      String(a.documento || '').localeCompare(String(b.documento || ''), 'pt-BR', { numeric: true }) ||
      Number(a.seq || 0) - Number(b.seq || 0) ||
      Number(a.ordem || 0) - Number(b.ordem || 0)
    );
    let sEnt = 0, sSai = 0, sEmp = 0, sRes = 0, ac = g.saldoInicial;
    g.itens = g.itens.map(it => {
      sEnt += it.entrada; sSai += it.saida; sEmp += it.empenho; sRes += it.reserva;
      ac += (it.entrada - it.saida);
      return { ...it, saldoAcumulado: ac };
    });
    g.totalEntrada = sEnt; g.totalSaida = sSai; g.totalEmpenho = sEmp; g.totalReserva = sRes;
    g.saldoFisico = g.saldoInicial + sEnt - sSai;
    g.saldoDisponivel = g.saldoFisico - sEmp - sRes;
    tIni += g.saldoInicial; tEnt += sEnt; tSai += sSai; tEmp += sEmp; tRes += sRes;
  });
  const fis = tIni + tEnt - tSai;
  const armMap = new Map();
  (prod.sb2Resumo || []).forEach(r => {
    const a = String(r.armazem || '').trim();
    if (!a) return;
    armMap.set(a, {
      armazem: a,
      sb2Fisico: Number(r.fisico || 0),
      sb2Empenho: Number(r.empenho || 0),
      sb2Reserva: Number(r.reserva || 0),
      sb2Disponivel: Number(r.disponivel || 0),
      sd4Empenho: 0,
      sc0Reserva: 0
    });
  });
  (prod.movimentos || []).forEach(m => {
    if (state.kardexArmazem !== 'TODOS' && m.armazem !== state.kardexArmazem) return;
    const a = String(m.armazem || '').trim() || '--';
    if (!armMap.has(a)) {
      armMap.set(a, { armazem: a, sb2Fisico: 0, sb2Empenho: 0, sb2Reserva: 0, sb2Disponivel: 0, sd4Empenho: 0, sc0Reserva: 0 });
    }
    const row = armMap.get(a);
    if (m.tipo === 'EMPENHO') row.sd4Empenho += Number(m.empenho || 0);
    if (m.tipo === 'RESERVA') row.sc0Reserva += Number(m.reserva || 0);
  });
  const resumoArmazens = Array.from(armMap.values())
    .filter(r => r.sb2Fisico !== 0 || r.sb2Empenho !== 0 || r.sb2Reserva !== 0 || r.sd4Empenho !== 0 || r.sc0Reserva !== 0)
    .sort((a, b) => a.armazem.localeCompare(b.armazem));
  return { prod, filtered, lotes, resumoArmazens, totais: { saldoInicial: tIni, entrada: tEnt, saida: tSai, empenho: tEmp, reserva: tRes, comprometido: tEmp + tRes, fisico: fis, disponivel: fis - tEmp - tRes } };
}

function renderKardexPorLote() {
  const data = state.kardexProduto ? getKardexComputedData() : null;
  const lotes = data ? data.lotes : [];
  const prod = data ? data.prod : { codigo: state.kardexProduto, descricao: state.kardexProdutoDesc, um: 'KG' };
  const totais = data ? data.totais : { saldoInicial: 0, entrada: 0, saida: 0, empenho: 0, reserva: 0, comprometido: 0, fisico: 0, disponivel: 0 };
  const neg = totais.disponivel < 0;
  const allExp = lotes.length > 0 && lotes.every(l => !!state.kardexExpandedLotes[l.lote]);

  return `
    <div class="print-only">
      <strong>PCP Químico • Kardex por Lote</strong> — ${prod.codigo} (${prod.descricao || ''}) | Armazém: ${state.kardexArmazem} | Período: ${formatDateBR(state.kardexDtIni)} a ${formatDateBR(state.kardexDtFim)}
    </div>

    <section class="ghs-card no-print">
      <div class="form-pad">
        <div style="display:grid; grid-template-columns:2.8fr 1fr 1fr 1fr auto; gap:10px; align-items:end;">
          <div class="f-group">
            <label>Produto (Código obrigatório) *</label>
            <div style="display:flex; align-items:center; gap:8px;">
              <input type="text" id="kardexProdInput" class="f-inp" style="width:195px; flex:0 0 auto;" placeholder="Código..." value="${state.kardexProduto || ''}" onkeydown="if(event.key==='Enter'){event.preventDefault();consultarKardex();}" oninput="state.kardexProduto=this.value.trim()">
              <span class="ghs-card-sub" style="flex:1; min-width:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${state.kardexProdutoDesc || ''}">${state.kardexProdutoDesc || ''}</span>
              <button type="button" class="btn-ghs" style="flex:0 0 auto;" onclick="abrirSeletorSB1()">Buscar</button>
            </div>
          </div>
          <div class="f-group">
            <label>Armazém</label>
            <select class="f-sel" onchange="setKardexFilter('kardexArmazem', this.value)">
              ${['TODOS', '01', '02', '03', '04', '10', '81', '82', '83', '84', '98'].map(a => `<option value="${a}" ${state.kardexArmazem === a ? 'selected' : ''}>${a === 'TODOS' ? 'Todos' : 'Armazém ' + a}</option>`).join('')}
            </select>
          </div>
          <div class="f-group"><label>Data Inicial</label><input type="date" class="f-inp" value="${state.kardexDtIni}" onchange="setKardexFilter('kardexDtIni', this.value)"></div>
          <div class="f-group"><label>Data Final</label><input type="date" class="f-inp" value="${state.kardexDtFim}" onchange="setKardexFilter('kardexDtFim', this.value)"></div>
          <button type="button" class="btn-ghs btn-ghs-primary" style="height:36px;" onclick="consultarKardex()">Consultar</button>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; padding-top:8px; border-top:1px solid var(--border);">
          <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
            <span class="sec-hint">Exibir:</span>
            <button class="chip-toggle chip-ent ${state.kardexTipos.ENTRADA ? 'on' : ''}" onclick="toggleKardexTipo('ENTRADA')">Entradas</button>
            <button class="chip-toggle chip-sai ${state.kardexTipos.SAIDA ? 'on' : ''}" onclick="toggleKardexTipo('SAIDA')">Saídas</button>
            <button class="chip-toggle chip-emp ${state.kardexTipos.EMPENHO ? 'on' : ''}" onclick="toggleKardexTipo('EMPENHO')">Empenhos (SD4)</button>
            <button class="chip-toggle chip-res ${state.kardexTipos.RESERVA ? 'on' : ''}" onclick="toggleKardexTipo('RESERVA')">Reservas (SC0)</button>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
            <button type="button" class="btn-ghs btn-ghs-sm" style="border-color:#fb923c; color:#c2410c; background:#fff7ed; font-weight:700;" onclick="executarRefazEstoque('SALDO')" title="Abrir Refaz Saldos oficial do Protheus (MATA300)">Refaz Saldo</button>
            <button type="button" class="btn-ghs btn-ghs-sm" style="border-color:#fbbf24; color:#92400e; background:#fffbeb; font-weight:700;" onclick="executarRefazEstoque('EMPENHOS')" title="Abrir Refaz Empenhos oficial do Protheus (MATA215)">Refaz Empenhos</button>
            <button type="button" class="btn-ghs btn-ghs-sm" style="border-color:#a78bfa; color:#5b21b6; background:#f5f3ff; font-weight:700;" onclick="executarRefazEstoque('TERCEIROS')" title="Abrir Refaz Poder de Terceiro oficial do Protheus (MATA216)">Refaz Poder de 3º</button>
            <button class="btn-ghs btn-ghs-sm" onclick="toggleAllKardexLotes(${!allExp})">${allExp ? 'Recolher Todos' : 'Expandir Todos'}</button>
            <button class="btn-ghs btn-ghs-sm" onclick="exportarKardexCSV()">Exportar CSV</button>
          </div>
        </div>
      </div>
    </section>

    ${!state.kardexProduto ? `
      <section class="ghs-card" style="padding:36px; text-align:center; color:#64748b;">
        <strong>Informe ou busque o código do produto acima</strong> e clique em <strong>Consultar</strong> para carregar o Kardex por Lote.
      </section>
    ` : state.kardexLoading ? `
      <section class="ghs-card" style="padding:36px; text-align:center; color:#0072B2;">
        Consultando movimentações do produto <strong>${state.kardexProduto}</strong> no Protheus...
      </section>
    ` : !data ? `
      <section class="ghs-card" style="padding:36px; text-align:center; color:#64748b;">
        Clique em <strong>Consultar</strong> para carregar o Kardex do produto <strong>${state.kardexProduto}</strong>.
      </section>
    ` : `
    <section class="kpi-grid-5">
      <div class="kpi-btn"><span class="kpi-lbl">Saldo Inicial (SBJ)</span><span class="kpi-val">${formatDec(totais.saldoInicial)}</span><span class="kpi-sub">${prod.um}</span></div>
      <div class="kpi-btn"><span class="kpi-lbl">Entradas (SD1/SD3)</span><span class="kpi-val c-green">${formatDec(totais.entrada)}</span><span class="kpi-sub">${prod.um}</span></div>
      <div class="kpi-btn"><span class="kpi-lbl">Saídas (SD2/SD3)</span><span class="kpi-val c-red">${formatDec(totais.saida)}</span><span class="kpi-sub">${prod.um}</span></div>
      <div class="kpi-btn"><span class="kpi-lbl">Empenho + Reserva</span><span class="kpi-val c-amber">${formatDec(totais.comprometido)}</span><span class="kpi-sub">SD4: ${formatDec(totais.empenho)} • SC0: ${formatDec(totais.reserva)}</span></div>
      <div class="kpi-btn ${neg ? 'active-danger' : ''}"><span class="kpi-lbl">Saldo Disponível</span><span class="kpi-val ${neg ? 'c-red' : 'c-blue'}">${formatDec(totais.disponivel)}</span><span class="kpi-sub">Físico: ${formatDec(totais.fisico)} ${prod.um}</span></div>
    </section>

    ${data.resumoArmazens && data.resumoArmazens.length > 0 ? (() => {
      const rows = data.resumoArmazens;
      const tot = rows.reduce((acc, r) => ({
        sb2Fisico: acc.sb2Fisico + r.sb2Fisico,
        sb2Empenho: acc.sb2Empenho + r.sb2Empenho,
        sd4Empenho: acc.sd4Empenho + r.sd4Empenho,
        sb2Reserva: acc.sb2Reserva + r.sb2Reserva,
        sc0Reserva: acc.sc0Reserva + r.sc0Reserva,
        sb2Disponivel: acc.sb2Disponivel + r.sb2Disponivel
      }), { sb2Fisico: 0, sb2Empenho: 0, sd4Empenho: 0, sb2Reserva: 0, sc0Reserva: 0, sb2Disponivel: 0 });
      const difTotEmp = tot.sb2Empenho - tot.sd4Empenho;
      const difTotRes = tot.sb2Reserva - tot.sc0Reserva;
      return `
        <section class="ghs-card">
          <div class="ghs-card-head">
            <div>
              <div class="ghs-card-title">Resumo por Armazém: Saldos em Estoque (SB2) × Kardex (SD4 / SC0)</div>
              <div class="ghs-card-sub">Confronto direto por armazém para localizar divergências entre SB2 e SD4/SC0</div>
            </div>
            <button type="button" class="btn-ghs btn-ghs-sm" onclick="state.kardexShowResumo=!state.kardexShowResumo;renderAll()">${state.kardexShowResumo ? 'Ocultar' : 'Mostrar'}</button>
          </div>
          ${state.kardexShowResumo ? `
            <div class="tbl-wrap">
              <table class="ghs-table">
                <thead>
                  <tr>
                    <th>Armazém</th>
                    <th class="num">Físico (SB2)</th>
                    <th class="num">Empenho Físico (SB2)</th>
                    <th class="num">Empenho Virtual (SD4)</th>
                    <th class="num">Dif. Emp.</th>
                    <th class="num">Reserva Física (SB2)</th>
                    <th class="num">Reserva Virtual (SC0)</th>
                    <th class="num">Dif. Res.</th>
                    <th class="num">Disponível (SB2)</th>
                  </tr>
                </thead>
                <tbody>
                  ${rows.map(r => {
                    const dEmp = r.sb2Empenho - r.sd4Empenho;
                    const dRes = r.sb2Reserva - r.sc0Reserva;
                    return `
                      <tr>
                        <td><strong>${r.armazem}</strong></td>
                        <td class="num">${formatDec(r.sb2Fisico)}</td>
                        <td class="num c-amber">${formatDec(r.sb2Empenho)}</td>
                        <td class="num c-amber">${formatDec(r.sd4Empenho)}</td>
                        <td class="num ${Math.abs(dEmp) > 0.009 ? 'c-red' : 'c-green'}"><strong>${formatDec(dEmp)}</strong></td>
                        <td class="num c-violet">${formatDec(r.sb2Reserva)}</td>
                        <td class="num c-violet">${formatDec(r.sc0Reserva)}</td>
                        <td class="num ${Math.abs(dRes) > 0.009 ? 'c-red' : 'c-green'}"><strong>${formatDec(dRes)}</strong></td>
                        <td class="num ${r.sb2Disponivel < 0 ? 'c-red' : 'c-blue'}"><strong>${formatDec(r.sb2Disponivel)}</strong></td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
                <tfoot>
                  <tr>
                    <td><strong>TOTAL</strong></td>
                    <td class="num"><strong>${formatDec(tot.sb2Fisico)}</strong></td>
                    <td class="num c-amber"><strong>${formatDec(tot.sb2Empenho)}</strong></td>
                    <td class="num c-amber"><strong>${formatDec(tot.sd4Empenho)}</strong></td>
                    <td class="num ${Math.abs(difTotEmp) > 0.009 ? 'c-red' : 'c-green'}"><strong>${formatDec(difTotEmp)}</strong></td>
                    <td class="num c-violet"><strong>${formatDec(tot.sb2Reserva)}</strong></td>
                    <td class="num c-violet"><strong>${formatDec(tot.sc0Reserva)}</strong></td>
                    <td class="num ${Math.abs(difTotRes) > 0.009 ? 'c-red' : 'c-green'}"><strong>${formatDec(difTotRes)}</strong></td>
                    <td class="num ${tot.sb2Disponivel < 0 ? 'c-red' : 'c-blue'}"><strong>${formatDec(tot.sb2Disponivel)}</strong></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          ` : ''}
        </section>
      `;
    })() : ''}

    <section>
      ${lotes.length === 0 ? '<div class="ghs-card" style="padding:28px; text-align:center; color:#64748b;">Nenhuma movimentação encontrada para os filtros informados.</div>' : lotes.map(g => {
        const isOutras = g.lote === 'OUTRAS';
        const col = !state.kardexExpandedLotes[g.lote];
        return `
          <div class="lote-card ${isOutras ? 'outras' : ''}">
            <div class="lote-head ${col ? 'collapsed' : ''}" onclick="toggleKardexLote('${g.lote}')">
              <div>
                <strong>${isOutras ? 'OUTRAS (Sem Lote)' : 'Lote: ' + g.lote}</strong>
                <span class="ghs-card-sub" style="margin-left:10px;">Validade: ${formatDateBR(g.validade)}</span>
              </div>
              <div class="lote-badges">
                <span class="lote-stat">Ini: ${formatDec(g.saldoInicial)}</span>
                <span class="lote-stat">Físico: ${formatDec(g.saldoFisico)}</span>
                <span class="lote-stat c-amber">SD4: ${formatDec(g.totalEmpenho)}</span>
                <span class="lote-stat c-violet">SC0: ${formatDec(g.totalReserva)}</span>
                <span class="lote-stat ${g.saldoDisponivel < 0 ? 'c-red' : 'c-blue'}">Disp: ${formatDec(g.saldoDisponivel)}</span>
              </div>
            </div>
            <div class="lote-body tbl-wrap ${col ? 'hidden' : ''}">
              <table class="ghs-table">
                <thead>
                  <tr><th>Arm.</th><th>Data</th><th>Validade</th><th>OP</th><th>Documento</th><th>Origem</th><th>Tipo</th><th class="num">Entrada</th><th class="num">Saída</th><th class="num">SD4</th><th class="num">SC0</th><th class="num">Acumulado</th></tr>
                </thead>
                <tbody>
                  ${g.itens.map(it => `
                    <tr>
                      <td><strong>${it.armazem}</strong></td>
                      <td>${formatDateBR(it.data)}</td>
                      <td>${formatDateBR(it.validade)}</td>
                      <td class="op-code">${it.op || '—'}</td>
                      <td class="mono">${it.documento}</td>
                      <td>${it.origem}</td>
                      <td><span class="pill ${it.tipo === 'ENTRADA' ? 'st-conc' : it.tipo === 'SAIDA' ? 'st-naoprog' : it.tipo === 'EMPENHO' ? 'st-cip' : 'st-cq'}">${it.tipo}</span></td>
                      <td class="num c-green">${formatDec(it.entrada)}</td>
                      <td class="num c-red">${formatDec(it.saida)}</td>
                      <td class="num c-amber">${formatDec(it.empenho)}</td>
                      <td class="num c-violet">${formatDec(it.reserva)}</td>
                      <td class="num"><strong>${formatDec(it.saldoAcumulado)}</strong></td>
                    </tr>
                  `).join('')}
                </tbody>
                <tfoot>
                  <tr>
                    <td colspan="7">Totais ${g.lote} (Físico: ${formatDec(g.saldoFisico)} | Disponível: ${formatDec(g.saldoDisponivel)} ${prod.um})</td>
                    <td class="num c-green">${formatDec(g.totalEntrada)}</td>
                    <td class="num c-red">${formatDec(g.totalSaida)}</td>
                    <td class="num c-amber">${formatDec(g.totalEmpenho)}</td>
                    <td class="num c-violet">${formatDec(g.totalReserva)}</td>
                    <td class="num ${g.saldoDisponivel < 0 ? 'c-red' : 'c-blue'}">${formatDec(g.saldoDisponivel)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        `;
      }).join('')}
    </section>
    `}
  `;
}
let _timerSB1 = null;
function abrirSeletorSB1() {
  document.getElementById('modal-sb1').classList.add('open');
  const inp = document.getElementById('inputBuscaSB1');
  if (inp) { inp.focus(); executarBuscaSB1(); }
}
function fecharSeletorSB1() {
  document.getElementById('modal-sb1').classList.remove('open');
}
function dispararBuscaSB1() {
  clearTimeout(_timerSB1);
  _timerSB1 = setTimeout(() => executarBuscaSB1(), 280);
}
async function executarBuscaSB1() {
  const q = (document.getElementById('inputBuscaSB1')?.value || '').trim();
  const box = document.getElementById('listaResultadosSB1');
  box.innerHTML = '<div style="padding:20px; text-align:center; color:#64748b; font-size:0.82rem;">Consultando SB1...</div>';
  if (twebReady && typeof twebchannel !== 'undefined') {
    twebchannel.jsToAdvpl('BUSCAR_PROD', JSON.stringify({ q }));
    return;
  }
  const auth = getAuthHeaderReat();
  if (!auth) {
    const local = Object.values(KARDEX_DB).filter(p => !q || p.codigo.toLowerCase().includes(q.toLowerCase()) || p.descricao.toLowerCase().includes(q.toLowerCase()));
    renderListaSB1(local);
    return;
  }
  try {
    const resp = await fetch(`${getApiBaseReat()}/produtos?q=${encodeURIComponent(q)}`, {
      headers: { 'Authorization': auth, 'Accept': 'application/json' }
    });
    const data = await resp.json();
    renderListaSB1(data.produtos || []);
  } catch (e) {
    box.innerHTML = `<div style="padding:20px; text-align:center; color:#dc2626; font-size:0.82rem;">Erro: ${e.message}</div>`;
  }
}
function renderListaSB1(lista) {
  const box = document.getElementById('listaResultadosSB1');
  if (!box) return;
  if (!Array.isArray(lista) || lista.length === 0) {
    box.innerHTML = '<div style="padding:20px; text-align:center; color:#64748b; font-size:0.82rem;">Nenhum produto encontrado.</div>';
    return;
  }
  box.innerHTML = lista.map(p => `
    <div onclick="selecionarProdutoSB1('${String(p.codigo).replace(/'/g, "\\'")}', '${String(p.descricao || '').replace(/'/g, "\\'")}')" style="padding:10px 12px; border-bottom:1px solid var(--border); cursor:pointer; display:flex; justify-content:space-between; align-items:center; gap:10px;" onmouseover="this.style.background='#f0f9ff'" onmouseout="this.style.background='#fff'">
      <div>
        <div class="op-code">${p.codigo}</div>
        <div style="font-size:0.80rem; font-weight:700; color:#0f172a;">${p.descricao || ''}</div>
      </div>
      <span class="pill pr-normal">${p.tipo || 'MP'} • ${p.um || 'KG'}</span>
    </div>
  `).join('');
}
function selecionarProdutoSB1(cod, desc) {
  if (window.__sb1Target === 'newop') {
    window.__sb1Target = '';
    const inp = document.getElementById('newop-prod-cod');
    const lbl = document.getElementById('newop-prod-desc');
    if (inp) inp.value = cod;
    if (lbl) lbl.textContent = desc || '';
    fecharSeletorSB1();
    return;
  }
  state.kardexProduto = cod;
  state.kardexProdutoDesc = desc || '';
  state.kardexExpandedLotes = {};
  fecharSeletorSB1();
  consultarKardex();
}
function executarRefazEstoque(tipo) {
  const labels = {
    SALDO: 'Refaz Saldos (MATA300)',
    EMPENHOS: 'Refaz Empenhos (MATA215)',
    TERCEIROS: 'Refaz Poder de Terceiro (MATA216)'
  };
  const label = labels[tipo] || tipo;
  if (twebReady && typeof twebchannel !== 'undefined') {
    showToast(`Abrindo ${label}...`);
    twebchannel.jsToAdvpl('REFAZ_ESTQ', JSON.stringify({
      tipo,
      produto: state.kardexProduto || ''
    }));
    return;
  }
  showToast(`Abra pelo Protheus (U_PCPREAT) para executar ${label}.`);
}

async function consultarKardex() {
  const inp = document.getElementById('kardexProdInput');
  if (inp) state.kardexProduto = inp.value.trim();
  if (!state.kardexProduto) {
    showToast('Informe o código do produto (obrigatório).');
    return;
  }
  state.kardexExpandedLotes = {};
  if (twebReady && typeof twebchannel !== 'undefined') {
    state.kardexLoading = true;
    renderAll();
    twebchannel.jsToAdvpl('LOAD_KARDEX', JSON.stringify({
      produto: state.kardexProduto,
      armazem: state.kardexArmazem,
      dtIni: state.kardexDtIni,
      dtFim: state.kardexDtFim
    }));
    return;
  }
  const auth = getAuthHeaderReat();
  if (!auth) {
    state.kardexProdData = KARDEX_DB[state.kardexProduto] || null;
    renderAll();
    return;
  }
  state.kardexLoading = true;
  renderAll();
  try {
    const url = `${getApiBaseReat()}/kardex?produto=${encodeURIComponent(state.kardexProduto)}&armazem=${encodeURIComponent(state.kardexArmazem)}&dtIni=${encodeURIComponent(state.kardexDtIni)}&dtFim=${encodeURIComponent(state.kardexDtFim)}`;
    const resp = await fetch(url, { headers: { 'Authorization': auth, 'Accept': 'application/json' } });
    const data = await resp.json();
    applyKardexData(data);
  } catch (e) {
    state.kardexLoading = false;
    renderAll();
    showToast(`Erro ao consultar Kardex: ${e.message}`);
  }
}
function openKardexPopup(cod, desc) {
  const modal = document.getElementById('kardex-popup-modal');
  const title = document.getElementById('kardex-popup-title');
  const sub = document.getElementById('kardex-popup-sub');
  const body = document.getElementById('kardex-popup-body');
  if (!modal || !body) return;
  state.kardexProduto = String(cod || '').trim();
  state.kardexProdutoDesc = String(desc || '').trim();
  state.kardexExpandedLotes = {};
  if (title) title.textContent = `Kardex por Lote — ${state.kardexProduto}`;
  if (sub) sub.textContent = state.kardexProdutoDesc || 'Análise detalhada sem sair da OP';
  modal.classList.add('open');
  body.innerHTML = `<div style="padding:36px; text-align:center; color:#64748b;">Consultando Kardex do produto ${state.kardexProduto}...</div>`;
  consultarKardex();
}

function closeKardexPopup() {
  const modal = document.getElementById('kardex-popup-modal');
  if (modal) modal.classList.remove('open');
}

function refreshKardexPopupIfOpen() {
  const modal = document.getElementById('kardex-popup-modal');
  const body = document.getElementById('kardex-popup-body');
  if (modal && modal.classList.contains('open') && body) {
    body.innerHTML = renderKardexPorLote();
  }
}

function applyKardexData(data) {
  state.kardexLoading = false;
  if (!data || data.status !== 'OK' || !data.prod) {
    state.kardexProdData = null;
    renderAll();
    showToast((data && data.msg) || 'Produto sem dados de Kardex.');
    return;
  }
  state.kardexProdData = data.prod;
  state.kardexProdutoDesc = data.prod.descricao || '';
  state.kardexExpandedLotes = {};
  renderAll();
}
function setKardexFilter(f, v) {
  state[f] = v;
  if (state.kardexProduto) consultarKardex(); else renderAll();
}
function toggleKardexTipo(t) { state.kardexTipos[t] = !state.kardexTipos[t]; renderAll(); }
function toggleKardexLote(k) { state.kardexExpandedLotes[k] = !state.kardexExpandedLotes[k]; renderAll(); }
function toggleAllKardexLotes(exp) { const d = getKardexComputedData(); if (d) d.lotes.forEach(g => state.kardexExpandedLotes[g.lote] = exp); renderAll(); }
function exportarKardexCSV() {
  const d = getKardexComputedData();
  if (!d || !d.lotes.length) return showToast('Nenhum dado para exportar.');
  const f = v => Number(v || 0).toFixed(2).replace('.', ',');
  const lines = ['Produto;Descricao;Lote;Armazem;Data;Validade;OP;Documento;Origem;Tipo;Entrada;Saida;SD4;SC0;Acumulado'];
  d.lotes.forEach(g => g.itens.forEach(i => lines.push([d.prod.codigo, d.prod.descricao, g.lote, i.armazem, formatDateBR(i.data), formatDateBR(i.validade), i.op || '', i.documento, i.origem, i.tipo, f(i.entrada), f(i.saida), f(i.empenho), f(i.reserva), f(i.saldoAcumulado)].join(';'))));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' }));
  a.download = `kardex_${d.prod.codigo.replace(/[^a-zA-Z0-9_-]/g, '_')}.csv`;
  a.click();
  showToast('CSV exportado.');
}

