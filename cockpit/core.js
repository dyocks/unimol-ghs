// Núcleo do Cockpit: estado, formatadores, sidebar PO-UI, TWebChannel e REST

const TODAY = new Date().toISOString().slice(0, 10);

const REST_ENVS = {
  homol: { label: 'Homologação (:10307)', base: 'https://unimolbrasil207533.protheus.cloudtotvs.com.br:10307/rest' },
  prod:  { label: 'Produção (:10257)',    base: 'https://unimolbrasil207532.protheus.cloudtotvs.com.br:10257/rest' }
};

let REACTORS = [];
let OPERATORS = [];
const STATUS_LIST = ['Prevista', 'Programada', 'Em Produção', 'Em CQ', 'Concluída'];
const PRIORITY_LIST = ['Alta', 'Média', 'Normal'];

const KARDEX_DB = {};

const state = {
  activeTab: 'inicio',
  salaDueFilter: 'all',
  salaReactorFilter: 'ALL',
  salaCollapsedGroups: {},
  selectedOpId: '',
  cockpitStatusFilter: 'ALL',
  cockpitDueFilter: 'ALL',
  cockpitSearch: '',
  cockpitSortCol: '',
  cockpitSortDir: 'asc',
  expandedOpIds: {},
  ganttScale: 'semana',
  ganttOffset: 0,
  ganttCollapsedReactors: {},
  calView: 'semana',
  calReactorFilter: 'ALL',
  fiscalStatusFilter: 'ALL',
  fiscalSearch: '',
  fiscalArmazemFilter: 'ALL',
  expandedFiscalIds: {},
  resStatusFilter: 'ALL',
  resSearch: '',
  resSelectedOpId: '',
  resOpDetail: null,
  resLoading: false,
  romaneioItems: [],
  romaneioLoading: false,
  romaneioLoaded: false,
  romaneioReatorFilter: 'ALL',
  romaneioDateFilter: '',
  romaneioSearch: '',
  romaneioExpanded: {},
  romaneioWmsLotes: {},
  romaneioSelLote: {},
  docaItens: [],
  docaSols: [],
  docaLoading: false,
  docaLoaded: false,
  kardexProduto: '',
  kardexProdutoDesc: '',
  kardexProdData: null,
  kardexLoading: false,
  kardexArmazem: 'TODOS',
  kardexDtIni: '2026-10-28',
  kardexDtFim: '2026-12-31',
  kardexTipos: { ENTRADA: true, SAIDA: true, EMPENHO: true, RESERVA: true },
  kardexExpandedLotes: {},
  kardexShowResumo: true,
  drawerOpId: null,
  fiscalLoaded: false,
  fiscalLoading: false,
  opersLoaded: false,
  fiscalItems: [],
  ops: []
};

function formatNumber(n) { return Number(n || 0).toLocaleString('pt-BR', { maximumFractionDigits: 6 }); }
function formatDec(n) { return Number(n || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 6 }); }
function formatDateBR(iso) { if (!iso) return '—'; const p = iso.split('-'); return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : iso; }
function formatShortDate(iso) { if (!iso) return '—'; const p = iso.split('-'); return `${p[2]}/${p[1]}`; }
function diffDays(a, b) { return Math.round((new Date(a + 'T00:00:00') - new Date(b + 'T00:00:00')) / 86400000); }

function statusClass(s) {
  return {
    'Prevista': 'st-naoprog', 'Programada': 'st-prog',
    'Em Produção': 'st-prod', 'Em CQ': 'st-cq',
    'Concluída': 'st-conc'
  }[s] || 'st-prog';
}
function ganttBarClass(s) {
  return { 'Em Produção': 'bg-prod', 'Programada': 'bg-prog', 'Em CQ': 'bg-cq', 'Concluída': 'bg-conc' }[s] || 'bg-prog';
}
function isOpEmpenhoParcial(op) {
  if (!op) return false;
  const emp = Number(op.qtdEmpenhos || 0);
  if (emp <= 0) return false;
  if (op.empenhoParcial) return true;
  const est = Number(op.qtdEstrutura || 0);
  return est > 0 && emp < est;
}
function isOpReservaParcial(op) {
  if (!op) return false;
  const res = Number(op.qtdReservas || 0);
  if (res <= 0) return false;
  if (op.reservaParcial) return true;
  const est = Number(op.qtdEstrutura || 0);
  const emp = Number(op.qtdEmpenhos || 0);
  return est > 0 && (res + emp) < est;
}
function canFirmarOp(op) {
  if (!op) return false;
  const emp100 = Number(op.qtdEmpenhos || 0) > 0 && !isOpEmpenhoParcial(op);
  const res100 = Number(op.qtdReservas || 0) > 0 && !isOpReservaParcial(op);
  return emp100 || res100;
}
function getOpReservaBadge(op) {
  if (!op) return '';
  const emp = Number(op.qtdEmpenhos || 0);
  const res = Number(op.qtdReservas || 0);
  const est = Number(op.qtdEstrutura || 0);
  const parcial = isOpEmpenhoParcial(op);
  const resParcial = isOpReservaParcial(op);
  const empBadge = emp > 0
    ? (parcial
        ? `<span class="pill" style="background:#fffbeb; color:#b45309; border-color:#fde68a;" title="${emp} de ${est || '?'} componente(s) empenhado(s)">Empenhado Parcialmente (${emp}${est > 0 ? '/' + est : ''})</span>`
        : `<span class="pill st-conc" title="100% empenhado (${emp} item(ns) SD4)">Empenhada (${emp})</span>`)
    : '';
  const resBadge = res > 0
    ? (resParcial
        ? `<span class="pill" style="background:#fff7ed; color:#c2410c; border-color:#fed7aa;" title="${res} reserva(s) SC0 — faltam itens/saldos">Reservado Parcialmente (${res}${est > 0 ? '/' + est : ''})</span>`
        : `<span class="pill st-prog" title="100% reservado (${res} reserva(s) SC0)">Reservada (${res})</span>`)
    : '';
  if (empBadge || resBadge) {
    return [empBadge, resBadge].filter(Boolean).join(' ');
  }
  if (op.status === 'Concluída') {
    return `<span class="ghs-card-sub">—</span>`;
  }
  return `<span class="pill st-naoprog" title="Sem reserva SC0 nem empenho SD4">Precisa Empenho</span>`;
}
function prioClass(p) {
  return p === 'Alta' ? 'pr-alta' : p === 'Média' ? 'pr-media' : 'pr-normal';
}
function getDueBadge(v) {
  const d = diffDays(v, TODAY);
  if (d < 0) return `<span class="pill pr-alta">Vencida (${formatShortDate(v)})</span>`;
  if (d === 0) return `<span class="pill pr-alta">Hoje (${formatShortDate(v)})</span>`;
  if (d <= 3) return `<span class="pill pr-media">${formatShortDate(v)} (${d}d)</span>`;
  return `<span class="pill pr-normal">${formatShortDate(v)}</span>`;
}

function getUnscheduledStats() {
  const u = state.ops.filter(o => o.status === 'Prevista');
  let overdueToday = 0, upTo3 = 0, week = 0, month = 0;
  u.forEach(op => {
    const d = diffDays(op.vencimento, TODAY);
    if (d <= 0) overdueToday++;
    if (d > 0 && d <= 3) upTo3++;
    if (d >= 0 && d <= 7) week++;
    if (op.vencimento && op.vencimento.startsWith('2026-12')) month++;
  });
  return { total: u.length, overdueToday, upTo3, week, month };
}

function getReactorMetrics(reactorId) {
  const r = REACTORS.find(x => x.id === reactorId);
  const cap = r ? Number(r.capacity || 0) : 0;
  const act = state.ops.filter(o => o.reator === reactorId && (o.status === 'Em Produção' || o.status === 'Em CQ'));
  const vol = act.reduce((a, o) => {
    const saldo = Math.max(0, Number(o.volume || 0) - Number(o.produzido || 0)) || Number(o.volume || 0);
    return a + (cap > 0 && saldo > cap ? cap : saldo);
  }, 0);
  const occ = cap > 0 ? Math.min(100, Math.round((vol / cap) * 100)) : 0;
  return { count: act.length, occ, capacity: cap, buffer: r ? r.buffer : '', status: r ? r.status : 'Disponível' };
}

function showToast(msg) {
  const box = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = 'toast-item';
  el.textContent = msg;
  box.appendChild(el);
  setTimeout(() => el.remove(), 2600);
}

function renderTabs() {
  const blk = state.fiscalItems.filter(i => i.status === 'BLOQUEADO').length;
  const bEl = document.getElementById('menu-badge-fiscal');
  if (bEl) {
    bEl.textContent = blk;
    bEl.style.display = blk > 0 ? 'inline-flex' : 'none';
  }
}

function switchTab(id) {
  state.activeTab = id;
  if (id === 'checklist' || id === 'receita') {
    const sb = document.getElementById('po-sidebar');
    if (sb && sb.classList.contains('expanded')) {
      sb.classList.remove('expanded');
      const icon = document.getElementById('po-toggle-icon');
      if (icon) {
        icon.innerHTML = '<line x1="3" y1="7" x2="11" y2="7"/><line x1="3" y1="12" x2="11" y2="12"/><line x1="3" y1="17" x2="11" y2="17"/><polyline points="15 8 20 12 15 16"/><line x1="12" y1="12" x2="20" y2="12"/>';
      }
    }
  }
  renderAll();
  if (id === 'fiscal' && !state.fiscalLoaded && !state.fiscalLoading) {
    loadFiscalProtheus();
  }
  if (id === 'romaneio' && !state.romaneioLoaded && !state.romaneioLoading) {
    loadRomaneioProtheus();
  }
  if ((id === 'doca' || id === 'doca_prod' || id === 'doca_buffer' || id === 'doca_pend' || id === 'doca_lab') && !state.docaLoaded && !state.docaLoading) {
    loadDoca44Protheus();
  }
  if (id === 'cq_transf' && !state.cqTrfLoading) {
    loadQualTransfCQ();
  }
}
function setActiveTab(id) { switchTab(id); }


function openDrawer(id) {
  const op = state.ops.find(o => o.id === id);
  if (!op) return;
  document.getElementById('drawer-op-code').textContent = `${op.id} • ${op.lote}`;
  document.getElementById('drawer-op-title').textContent = op.produto;
  document.getElementById('drawer-body').innerHTML = renderOpAdminForm(op, 'drawer');
  document.getElementById('drawer-backdrop').classList.add('open');
  document.getElementById('op-drawer').classList.add('open');
}
function closeDrawer() {
  document.getElementById('drawer-backdrop').classList.remove('open');
  document.getElementById('op-drawer').classList.remove('open');
}
function openNewOpModal() {
  const modal = document.getElementById('new-op-modal');
  if (!modal) return;
  const dt = document.getElementById('newop-data');
  if (dt && !dt.value) dt.value = TODAY;
  const selR = document.getElementById('newop-reator');
  if (selR) {
    selR.innerHTML = `<option value="">-- Sem reator definido --</option>` +
      REACTORS.map(r => `<option value="${r.id}">${r.id}${r.buffer ? ' (Buffer ' + r.buffer + ')' : ''}${r.type && r.type !== r.id ? ' — ' + r.type : ''}</option>`).join('');
  }
  const selO = document.getElementById('newop-operador');
  if (selO) {
    selO.innerHTML = `<option value="">-- Não definido --</option>` +
      OPERATORS.map(o => {
        const id = typeof o === 'object' ? (o.id || o.nome) : o;
        const nome = typeof o === 'object' ? (o.nome || o.id) : o;
        return `<option value="${id}">${nome}</option>`;
      }).join('');
  }
  const resBox = document.getElementById('new-op-result');
  if (resBox) { resBox.style.display = 'none'; resBox.innerHTML = ''; }
  const btn = document.getElementById('newop-submit-btn');
  if (btn) {
    btn.disabled = false;
    btn.style.display = '';
    btn.style.opacity = '';
    btn.style.cursor = '';
    btn.textContent = 'Criar OP + Filhas + Reservas/WMS';
  }
  const ov = document.getElementById('newop-loading-overlay');
  if (ov) ov.style.display = 'none';
  modal.classList.add('open');
}
function closeNewOpModal() {
  window.__sb1Target = '';
  document.getElementById('new-op-modal').classList.remove('open');
}
function handleCreateOp(e) {
  e.preventDefault();
  const fd = new FormData(e.target);
  const payload = {
    produto: String(fd.get('produto') || '').trim().toUpperCase(),
    quantidade: Number(fd.get('volume') || 0),
    dataPrevista: String(fd.get('vencimento') || TODAY),
    reator: String(fd.get('reator') || '').trim().toUpperCase(),
    prioridade: String(fd.get('prioridade') || 'Média'),
    operador: String(fd.get('operador') || '').trim(),
    observacoes: String(fd.get('observacoes') || '').trim()
  };
  if (!payload.produto || payload.quantidade <= 0) {
    showToast('Informe o código do produto e uma quantidade maior que zero.');
    return;
  }
  const btn = document.getElementById('newop-submit-btn');
  const resBox = document.getElementById('new-op-result');
  const ov = document.getElementById('newop-loading-overlay');
  if (btn) {
    btn.disabled = true;
    btn.style.opacity = '0.55';
    btn.style.cursor = 'not-allowed';
    btn.textContent = 'Criando...';
  }
  if (ov) ov.style.display = 'flex';
  if (resBox) {
    resBox.style.display = 'none';
    resBox.innerHTML = '';
  }
  if (twebReady && typeof twebchannel !== 'undefined') {
    twebchannel.jsToAdvpl('CRIAR_OP', JSON.stringify(payload));
    return;
  }
  if (ov) ov.style.display = 'none';
  if (btn) {
    btn.disabled = false;
    btn.style.opacity = '';
    btn.style.cursor = '';
    btn.textContent = 'Criar OP + Filhas + Reservas/WMS';
  }
  if (resBox) {
    resBox.style.display = 'block';
    resBox.style.borderColor = '#fecaca';
    resBox.style.background = '#fef2f2';
    resBox.innerHTML = '<strong style="color:#b91c1c;">Abra o Cockpit pela rotina U_PCPREAT dentro do Protheus para criar OPs.</strong>';
  }
}
function applyCriarOpRes(rawRes) {
  const res = fixMojibakeDeep(rawRes || {});
  const btn = document.getElementById('newop-submit-btn');
  const resBox = document.getElementById('new-op-result');
  const ov = document.getElementById('newop-loading-overlay');
  if (ov) ov.style.display = 'none';
  if (!resBox) return;
  resBox.style.display = 'block';
  if (res.status !== 'OK') {
    if (btn) {
      btn.disabled = false;
      btn.style.opacity = '';
      btn.style.cursor = '';
      btn.textContent = 'Criar OP + Filhas + Reservas/WMS';
    }
    resBox.style.borderColor = '#fecaca';
    resBox.style.background = '#fef2f2';
    resBox.innerHTML = `<strong style="color:#b91c1c;">Erro ao criar OP:</strong> ${res.msg || 'Erro interno.'}`;
    showToast(res.msg || 'Erro ao criar OP.');
    return;
  }
  // Sucesso: somente o botão Fechar permanece habilitado
  if (btn) {
    btn.disabled = true;
    btn.style.display = 'none';
  }
  resBox.style.borderColor = '#86efac';
  resBox.style.background = '#f0fdf4';
  const filhas = Array.isArray(res.opsFilhas) ? res.opsFilhas : [];
  const acoes = Array.isArray(res.acoes) ? res.acoes : [];
  const pends = Array.isArray(res.pendencias) ? res.pendencias : [];
  const reservas = acoes.filter(a => String(a).startsWith('RESERVA |'));
  const transfs  = acoes.filter(a => String(a).startsWith('TRANSF |'));
  const pisInfo  = acoes.filter(a => String(a).startsWith('PI |'));
  const outrasAc = acoes.filter(a => !String(a).startsWith('RESERVA |') && !String(a).startsWith('TRANSF |') && !String(a).startsWith('PI |'));
  const semSaldo = pends.filter(p => String(p).startsWith('SEM SALDO |'));
  const errosPnd = pends.filter(p => !String(p).startsWith('SEM SALDO |'));
  const stripTag = (s) => fixMojibakeStr(String(s)).replace(/^[A-Z ]+\|\s*/, '').replace(/â€”|â€"|â€“/g, '—');
  resBox.innerHTML = `
    <div style="color:#166534; font-weight:800; margin-bottom:6px;">✔ OP ${res.opMae} criada com sucesso!</div>
    <div style="margin-bottom:4px;"><strong>OPs Filhas (${filhas.length}):</strong> ${filhas.length > 0 ? filhas.join(', ') : 'Nenhuma necessária (saldo disponível ou sem sub-estrutura).'}</div>
    <div style="margin-bottom:8px;">
      <span class="pill st-conc" style="margin-right:6px;">Reservas SC0: ${res.reservasOk || 0}</span>
      <span class="pill st-prog" style="margin-right:6px;">Transferências Solicitadas: ${res.wmsSolicitacoes || 0}</span>
      ${pisInfo.length > 0 ? `<span class="pill pr-normal" style="margin-right:6px;">PI (não reservado): ${pisInfo.length}</span>` : ''}
      ${semSaldo.length > 0 ? `<span class="pill pr-alta">Sem Saldo: ${semSaldo.length}</span>` : ''}
    </div>
    ${reservas.length > 0 ? `<div style="margin-top:6px; padding:6px 8px; border-radius:6px; background:#f0fdf4; border:1px solid #bbf7d0; font-size:0.74rem; color:#166534;"><strong>✔ Reservas criadas (SC0):</strong><br>${reservas.map(a => `• ${stripTag(a)}`).join('<br>')}</div>` : ''}
    ${transfs.length > 0 ? `<div style="margin-top:6px; padding:6px 8px; border-radius:6px; background:#eff6ff; border:1px solid #bfdbfe; font-size:0.74rem; color:#1e40af;"><strong>⇄ Transferências solicitadas:</strong><br>${transfs.map(a => `• ${stripTag(a)}`).join('<br>')}</div>` : ''}
    ${pisInfo.length > 0 ? `<div style="margin-top:6px; padding:6px 8px; border-radius:6px; background:#f8fafc; border:1px solid #cbd5e1; font-size:0.74rem; color:#334155;"><strong>ℹ Produtos Intermediários (PI) — sem reserva automática:</strong><br>${pisInfo.map(a => `• ${stripTag(a)}`).join('<br>')}</div>` : ''}
    ${outrasAc.length > 0 ? `<div style="margin-top:6px; font-size:0.74rem; color:#334155;"><strong>Outras ações:</strong><br>${outrasAc.map(a => `• ${stripTag(a)}`).join('<br>')}</div>` : ''}
    ${semSaldo.length > 0 ? `<div style="margin-top:6px; padding:6px 8px; border-radius:6px; background:#fef2f2; border:1px solid #fecaca; font-size:0.74rem; color:#991b1b;"><strong>✕ Sem saldo em nenhum armazém:</strong><br>${semSaldo.map(p => `• ${stripTag(p)}`).join('<br>')}</div>` : ''}
    ${errosPnd.length > 0 ? `<div style="margin-top:6px; padding:6px 8px; border-radius:6px; background:#fffbeb; border:1px solid #fde68a; font-size:0.74rem; color:#92400e;"><strong>⚠ Avisos / Erros:</strong><br>${errosPnd.map(p => `• ${stripTag(p)}`).join('<br>')}</div>` : ''}
  `;
  showToast(res.msg || `OP ${res.opMae} criada!`);
  loadPainelProtheus();
}

function togglePoSidebar() {
  const sb = document.getElementById('po-sidebar');
  if (!sb) return;
  const exp = sb.classList.toggle('expanded');
  const icon = document.getElementById('po-toggle-icon');
  if (icon) {
    icon.innerHTML = exp
      ? '<line x1="13" y1="7" x2="21" y2="7"/><line x1="13" y1="12" x2="21" y2="12"/><line x1="13" y1="17" x2="21" y2="17"/><polyline points="9 8 4 12 9 16"/><line x1="12" y1="12" x2="4" y2="12"/>'
      : '<line x1="3" y1="7" x2="11" y2="7"/><line x1="3" y1="12" x2="11" y2="12"/><line x1="3" y1="17" x2="11" y2="17"/><polyline points="15 8 20 12 15 16"/><line x1="12" y1="12" x2="20" y2="12"/>';
  }
}
function togglePoGroup(id, defaultTab) {
  const sb = document.getElementById('po-sidebar');
  if (sb && !sb.classList.contains('expanded')) {
    sb.classList.add('expanded');
  }
  const grp = document.getElementById(id);
  const chev = document.getElementById('chev-' + id);
  if (grp) {
    const open = grp.classList.toggle('open');
    if (chev) chev.textContent = open ? '▾' : '▸';
  } else if (defaultTab) {
    setActiveTab(defaultTab);
  }
}
function filterPoMenu(q) {
  const term = (q || '').trim().toLowerCase();
  document.querySelectorAll('#po-menu-list .po-item').forEach(el => {
    const lbl = (el.getAttribute('data-label') || el.textContent || '').toLowerCase();
    el.style.display = (!term || lbl.includes(term)) ? '' : 'none';
  });
  document.querySelectorAll('#po-menu-list .po-subitem').forEach(el => {
    const txt = (el.textContent || '').toLowerCase();
    el.style.display = (!term || txt.includes(term)) ? '' : 'none';
  });
}

function renderAll() {
  renderTabs();
  document.querySelectorAll('#po-menu-list .po-subitem').forEach(el => {
    el.classList.toggle('active', el.getAttribute('data-tab') === state.activeTab);
  });
  const iniBtn = document.getElementById('menu-grp-ini');
  const mrpBtn = document.getElementById('menu-grp-mrp');
  const logBtn = document.getElementById('menu-grp-log');
  const qualBtn = document.getElementById('menu-grp-qual');
  const isIni = state.activeTab === 'inicio';
  const isLog = state.activeTab === 'fiscal' || state.activeTab === 'kardex';
  const isQual = state.activeTab === 'cq_transf';
  if (iniBtn) iniBtn.classList.toggle('active', isIni);
  if (mrpBtn) mrpBtn.classList.toggle('active', !isIni && !isLog && !isQual);
  if (logBtn) logBtn.classList.toggle('active', isLog);
  if (qualBtn) qualBtn.classList.toggle('active', isQual);
  const c = document.getElementById('app-content');
  const isGhsEmbed = state.activeTab === 'checklist' || state.activeTab === 'receita';
  c.style.padding = isGhsEmbed ? '0' : '';
  c.style.overflow = isGhsEmbed ? 'hidden' : '';
  if (state.activeTab === 'inicio') c.innerHTML = renderInicioCommandCenter();
  else if (state.activeTab === 'sala') c.innerHTML = renderSalaDeControle();
  else if (state.activeTab === 'cockpit') c.innerHTML = renderCockpitERP();
  else if (state.activeTab === 'gantt') c.innerHTML = renderGantt();
  else if (state.activeTab === 'calendario') c.innerHTML = renderCalendarioCarteira();
  else if (state.activeTab === 'reservas') c.innerHTML = renderReservasEmpenhos();
  else if (state.activeTab === 'romaneio') c.innerHTML = renderRomaneio();
  else if (state.activeTab === 'doca') c.innerHTML = renderDoca44('all');
  else if (state.activeTab === 'doca_prod') c.innerHTML = renderDoca44('prod');
  else if (state.activeTab === 'doca_buffer') c.innerHTML = renderDoca44('buffer');
  else if (state.activeTab === 'doca_pend') c.innerHTML = renderDoca44('pend');
  else if (state.activeTab === 'doca_lab') c.innerHTML = renderDoca44('lab');
  else if (state.activeTab === 'checklist') c.innerHTML = `<iframe id="iframe-ghs-checklist" src="checklist.html?embed=1&v=20261228_2" style="width:100%;height:100%;border:0;display:block;background:#f1f5f9;"></iframe>`;
  else if (state.activeTab === 'receita') c.innerHTML = `<iframe id="iframe-ghs-receita" src="receita.html?embed=1&v=20261228_2" style="width:100%;height:100%;border:0;display:block;background:#f1f5f9;"></iframe>`;
  else if (state.activeTab === 'fiscal') c.innerHTML = renderCoberturaFiscal();
  else if (state.activeTab === 'kardex') c.innerHTML = renderKardexPorLote();
  else if (state.activeTab === 'cq_transf') c.innerHTML = renderQualTransfCQ();
  if (typeof refreshKardexPopupIfOpen === 'function') refreshKardexPopupIfOpen();
}

// Bridge postMessage <-> TWebChannel/REST para os iframes GHS (Checklist e Receita)
function fixMojibakeStr(str) {
  if (typeof str !== 'string' || !str) return str;
  let s = str;
  if (/[ÃÂâ]/.test(s)) {
    const win1252Map = {
      0x20AC: 0x80, 0x201A: 0x82, 0x0192: 0x83, 0x201E: 0x84, 0x2026: 0x85,
      0x2020: 0x86, 0x2021: 0x87, 0x02C6: 0x88, 0x2030: 0x89, 0x0160: 0x8A,
      0x2039: 0x8B, 0x0152: 0x8C, 0x017D: 0x8E, 0x2018: 0x91, 0x2019: 0x92,
      0x201C: 0x93, 0x201D: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97,
      0x02DC: 0x98, 0x2122: 0x99, 0x0161: 0x9A, 0x203A: 0x9B, 0x0153: 0x9C,
      0x017E: 0x9E, 0x0178: 0x9F
    };
    try {
      const bytes = new Uint8Array(s.length);
      for (let i = 0; i < s.length; i++) {
        const code = s.charCodeAt(i);
        bytes[i] = win1252Map[code] !== undefined ? win1252Map[code] : (code & 0xFF);
      }
      const dec = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      if (dec) return dec;
    } catch (e) {
      // Fallback caso o Protheus/TWebEngine tenha trocado byte C1 (ex.: Á = 0xC3 0x81) por espaço ou outro byte
      s = s.replace(/Ã /g, 'Á')
           .replace(/Ã“/g, 'Ó')
           .replace(/Ã³/g, 'ó')
           .replace(/Ã¡/g, 'á')
           .replace(/Ã©/g, 'é')
           .replace(/Ã­/g, 'í')
           .replace(/Ãº/g, 'ú')
           .replace(/Ã£/g, 'ã')
           .replace(/Ãµ/g, 'õ')
           .replace(/Ã§/g, 'ç')
           .replace(/Ã‡/g, 'Ç')
           .replace(/Ãƒ/g, 'Ã')
           .replace(/Ã•/g, 'Õ')
           .replace(/Ãª/g, 'ê')
           .replace(/Ã¢/g, 'â')
           .replace(/Ã´/g, 'ô')
           .replace(/Ã€/g, 'À')
           .replace(/Ã‰/g, 'É')
           .replace(/ÃM/g, 'ÍM')
           .replace(/TERPOLÃMERO/gi, 'TERPOLÍMERO')
           .replace(/â€”/g, '—')
           .replace(/â€"/g, '—')
           .replace(/â€“/g, '–')
           .replace(/â†’/g, '→')
           .replace(/ÃŠ/g, 'Ê')
           .replace(/Ãš/g, 'Ú')
           .replace(/Â(?=\s|\u00A0|$)/g, '');
    }
  }
  return s;
}
function fixMojibakeDeep(val) {
  if (typeof val === 'string') return fixMojibakeStr(val);
  if (Array.isArray(val)) return val.map(fixMojibakeDeep);
  if (val && typeof val === 'object') {
    const out = {};
    for (const k of Object.keys(val)) out[k] = fixMojibakeDeep(val[k]);
    return out;
  }
  return val;
}
const __ghsBridgeQueues = {};
function ghsResolveBridge(codeType, data) {
  const q = __ghsBridgeQueues[codeType];
  if (!q || q.length === 0) return false;
  const item = q.shift();
  try {
    item.source.postMessage({ type: 'GHS_BRIDGE_RES', id: item.id, ok: true, data: fixMojibakeDeep(data) }, '*');
  } catch (e) {}
  return true;
}
function ghsParseRouteToTweb(rawUrl, method, rawBody) {
  const u = new URL(rawUrl, window.location.href);
  const path = u.pathname.toLowerCase();
  const bodyObj = rawBody ? (typeof rawBody === 'string' ? JSON.parse(rawBody) : rawBody) : {};
  // Checklist (WSCHKREAT)
  if (path.endsWith('/reatores'))         return { cmd: 'CHK_REATORES', resType: 'CHK_REATORES_DATA', payload: {} };
  if (path.endsWith('/armazens'))         return { cmd: 'CHK_ARMAZENS', resType: 'CHK_ARMAZENS_DATA', payload: {} };
  if (path.endsWith('/checklists_lista')) return { cmd: 'CHK_LISTA',    resType: 'CHK_LISTA_DATA',    payload: {} };
  if (path.endsWith('/checklist'))        return { cmd: 'CHK_GET',      resType: 'CHK_ITENS_DATA',    payload: { reator: u.searchParams.get('reator') || '' } };
  if (path.endsWith('/checklist_manut'))  return { cmd: 'CHK_SAVE',     resType: 'CHK_SAVE_RES',      payload: bodyObj };
  if (path.endsWith('/checklist_del'))    return { cmd: 'CHK_DEL',      resType: 'CHK_DEL_RES',       payload: bodyObj };
  if (path.endsWith('/checklist_dup'))    return { cmd: 'CHK_DUP',      resType: 'CHK_DUP_RES',       payload: bodyObj };
  // Receita (WSPCPQUIM)
  if (path.endsWith('/unidades'))          return { cmd: 'REC_UNIDADES',  resType: 'REC_UNIDADES_DATA', payload: {} };
  if (path.endsWith('/sb1'))               return { cmd: 'REC_SB1',       resType: 'REC_SB1_DATA',      payload: { busca: u.searchParams.get('busca') || '', modo: u.searchParams.get('modo') || 'PA_PI_BN_PD', pai: u.searchParams.get('pai') || '' } };
  if (path.endsWith('/receitas_lista'))    return { cmd: 'REC_LISTA',     resType: 'REC_LISTA_DATA',    payload: {} };
  if (path.endsWith('/receita'))           return { cmd: 'REC_GET',       resType: 'REC_ITENS_DATA',    payload: { produto: u.searchParams.get('produto') || '' } };
  if (path.endsWith('/receita_manut'))     return { cmd: 'REC_SAVE',      resType: 'REC_SAVE_RES',      payload: bodyObj };
  if (path.endsWith('/receita_del'))       return { cmd: 'REC_DEL',       resType: 'REC_DEL_RES',       payload: bodyObj };
  if (path.endsWith('/receita_dup'))       return { cmd: 'REC_DUP',       resType: 'REC_DUP_RES',       payload: bodyObj };
  if (path.endsWith('/receita_auditoria')) return { cmd: 'REC_AUDITORIA', resType: 'REC_AUD_DATA',      payload: { produto: u.searchParams.get('produto') || '' } };
  return null;
}
window.addEventListener('message', async (ev) => {
  const msg = ev && ev.data;
  if (!msg || msg.type !== 'GHS_BRIDGE_REQ' || !ev.source) return;
  const route = ghsParseRouteToTweb(msg.url, msg.method, msg.body);
  if (!route) {
    ev.source.postMessage({ type: 'GHS_BRIDGE_RES', id: msg.id, ok: false, error: 'Rota não mapeada no Cockpit: ' + msg.url }, '*');
    return;
  }
  if (twebReady && typeof twebchannel !== 'undefined') {
    if (!__ghsBridgeQueues[route.resType]) __ghsBridgeQueues[route.resType] = [];
    __ghsBridgeQueues[route.resType].push({ id: msg.id, source: ev.source });
    twebchannel.jsToAdvpl(route.cmd, JSON.stringify(route.payload || {}));
    return;
  }
  // Fallback REST quando aberto fora do TWebEngine com sessão autenticada
  const auth = getAuthHeaderReat();
  if (!auth) {
    ev.source.postMessage({ type: 'GHS_BRIDGE_RES', id: msg.id, ok: false, error: 'Abra pela rotina U_PCPREAT dentro do Protheus.' }, '*');
    return;
  }
  try {
    const opts = {
      method: msg.method || 'GET',
      headers: { 'Authorization': auth, 'Content-Type': 'application/json', 'Accept': 'application/json', 'tenantId': '01,0101' }
    };
    if (msg.method === 'POST' && msg.body) opts.body = msg.body;
    const resp = await fetch(msg.url, opts);
    const buf = await resp.arrayBuffer();
    let txt = '';
    try { txt = new TextDecoder('utf-8', { fatal: true }).decode(buf); }
    catch (e) { txt = new TextDecoder('windows-1252').decode(buf); }
    ev.source.postMessage({ type: 'GHS_BRIDGE_RES', id: msg.id, ok: true, data: JSON.parse(txt) }, '*');
  } catch (err) {
    ev.source.postMessage({ type: 'GHS_BRIDGE_RES', id: msg.id, ok: false, error: err.message }, '*');
  }
});

function getProtheusEnv() {
  return sessionStorage.getItem('pcp_reat_env') || 'prod';
}
function getApiBaseReat() {
  const api = sessionStorage.getItem('pcp_reat_api');
  if (api) return api.replace(/\/+$/, '');
  const env = getProtheusEnv();
  return `${REST_ENVS[env].base}/WSPCPREAT`;
}
function getAuthHeaderReat() {
  const raw = sessionStorage.getItem('pcp_auth') || sessionStorage.getItem('pcp_auth_cred') || '';
  if (raw) return raw;
  const tok = sessionStorage.getItem('pcp_reat_token') || '';
  return tok ? `Bearer ${tok}` : '';
}
function setConnBadge(text, ok) {
  const badge = document.getElementById('conn-badge');
  if (!badge) return;
  badge.textContent = text;
  if (ok === true) {
    badge.style.background = '#ecfdf5';
    badge.style.color = '#047857';
    badge.style.borderColor = '#a7f3d0';
  } else if (ok === false) {
    badge.style.background = '#fef2f2';
    badge.style.color = '#b91c1c';
    badge.style.borderColor = '#fecaca';
  } else {
    badge.style.background = '#fffbeb';
    badge.style.color = '#b45309';
    badge.style.borderColor = '#fde68a';
  }
}
function updateAuthUI() {
  const user = sessionStorage.getItem('pcp_reat_user') || (typeof getUsuarioLogado === 'function' ? getUsuarioLogado() : '') || 'PCP';
  document.getElementById('userLabelTop').textContent = user;
  document.getElementById('avatarTop').textContent = user.substring(0, 2).toUpperCase();
}
function normalizeProtheusStatus(s) {
  if (s === 'Nao Programada' || s === 'Prevista') return 'Prevista';
  if (s === 'Em Producao') return 'Em Produção';
  if (s === 'Concluida') return 'Concluída';
  return s || 'Prevista';
}
function normalizeProtheusPrio(p) {
  if (p === 'Media') return 'Média';
  return p || 'Normal';
}
function classifyReactorType(r) {
  const txt = `${r.id || ''} ${r.type || ''}`.toUpperCase();
  if (txt.includes('HOMOGENEIZADOR')) return 'Homogeneizadores';
  if (txt.includes('TANQUE')) return 'Tanques';
  if (txt.includes('ENVASADORA')) return 'Envasadoras';
  if (txt.includes('ROLO') || txt.includes('ESCAMADOR')) return 'Rolo Escamador';
  if (txt.includes('REATOR')) return 'Reatores';
  return 'Outros Equipamentos';
}
function isAllowedReactor(r) {
  const grp = classifyReactorType(r);
  return grp === 'Reatores' || grp === 'Tanques';
}
let twebReady = false;
function cleanOperatorName(str) {
  let s = String(str || '');
  try {
    if (/[ÃÂ]/.test(s) && !/[^\x00-\xFF]/.test(s)) {
      const bytes = new Uint8Array([...s].map(ch => ch.charCodeAt(0)));
      const dec = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      if (dec) s = dec;
    }
  } catch (e) {
    s = s.replace(/Â(?=\s|\u00A0|$)/g, '');
  }
  s = s.replace(/GONÃALVES/gi, 'GONÇALVES');
  return s.replace(/\u00A0/g, ' ').replace(/\s+/g, ' ').trim();
}
function normalizeOperatorsList(list) {
  if (!Array.isArray(list)) return [];
  return list.map(o => typeof o === 'object' && o !== null
    ? { ...o, nome: cleanOperatorName(o.nome || o.id) }
    : cleanOperatorName(o)
  );
}
function applyPainelData(rawPainelData) {
  const data = fixMojibakeDeep(rawPainelData);
  if (!data || data.status !== 'OK') {
    setConnBadge('ERRO AO CARREGAR ERP', false);
    showToast((data && data.msg) || 'Erro ao carregar dados do Protheus.');
    return;
  }
  if (data.usuario) sessionStorage.setItem('pcp_reat_user', data.usuario);
  if (Array.isArray(data.reatores) && data.reatores.length > 0) {
    REACTORS = data.reatores.map(r => ({
      id: r.id,
      buffer: r.buffer || '',
      capacity: Number(r.capacity || 0),
      type: r.descri || r.id,
      status: 'Ativo'
    })).filter(isAllowedReactor);
  }
  if (Array.isArray(data.operadores)) {
    OPERATORS = normalizeOperatorsList(data.operadores);
  }
  if (Array.isArray(data.fiscalItems)) {
    state.fiscalItems = data.fiscalItems;
  }
  if (Array.isArray(data.ops)) {
    state.ops = data.ops.map(o => ({
      id: o.id,
      produtoCod: o.produtoCod || '',
      produto: o.produto || o.produtoCod || o.id,
      lote: o.lote || '-',
      volume: Number(o.volume || 0),
      produzido: Number(o.produzido || 0),
      armazem: o.armazem || '',
      tipoOp: o.tipoOp || 'P',
      reator: o.reator || null,
      dataProgramada: o.dataProgramada || '',
      vencimento: o.vencimento || TODAY,
      turno: String(o.turno || '').includes('2') ? '2º Turno' : String(o.turno || '').includes('3') ? '3º Turno' : '1º Turno',
      leadtimeDias: Number(o.leadtimeDias || 0),
      checklistFeito: !!o.checklistFeito,
      duracaoH: Number(o.duracaoH || 4),
      cipH: Number(o.cipH || 1),
      prioridade: normalizeProtheusPrio(o.prioridade),
      status: normalizeProtheusStatus(o.status),
      operador: (o.operador && !/n[aã\u00C3]o\s*de|definido/i.test(String(o.operador))) ? o.operador : '',
      operadorNome: o.operadorNome || '',
      observacoes: o.observacoes || '',
      qtdReservas: Number(o.qtdReservas || 0),
      qtdEmpenhos: Number(o.qtdEmpenhos || 0),
      qtdEstrutura: Number(o.qtdEstrutura || 0),
      empenhoParcial: !!o.empenhoParcial,
      reservaParcial: !!o.reservaParcial,
      ultAlteracaoUsr: cleanOperatorName(o.ultAlteracaoUsr || ''),
      ultAlteracaoData: o.ultAlteracaoData || '',
      dataEncerramento: o.dataEncerramento || '',
      materiasPrimas: Array.isArray(o.materiasPrimas) ? o.materiasPrimas : [],
      etapas: Array.isArray(o.etapas) ? o.etapas : []
    }));
    if (state.ops.length > 0 && !state.ops.some(o => o.id === state.selectedOpId)) {
      state.selectedOpId = state.ops[0].id;
    }
  }
  const verTag = data.operVer ? ` • ${OPERATORS.length} opers [${data.operVer}]` : ` • ${OPERATORS.length} opers`;
  setConnBadge(`PROTHEUS PRODUÇÃO • ${state.ops.length} OPs${verTag}`, true);
  updateAuthUI();
  renderAll();
}
async function loadFiscalProtheus() {
  state.fiscalLoading = true;
  if (state.activeTab === 'fiscal') renderAll();
  if (twebReady && typeof twebchannel !== 'undefined') {
    twebchannel.jsToAdvpl('LOAD_FISCAL', '{}');
    return;
  }
  const auth = getAuthHeaderReat();
  if (!auth) { state.fiscalLoading = false; return; }
  try {
    const resp = await fetch(`${getApiBaseReat()}/fiscal`, { headers: { 'Authorization': auth, 'Accept': 'application/json' } });
    applyFiscalData(await resp.json());
  } catch (err) {
    state.fiscalLoading = false;
    if (state.activeTab === 'fiscal') renderAll();
    showToast(`Erro ao carregar Cobertura Fiscal: ${err.message}`);
  }
}
function applyFiscalData(rawFiscalData) {
  const data = fixMojibakeDeep(rawFiscalData);
  state.fiscalLoading = false;
  state.fiscalLoaded = true;
  if (data && data.status === 'OK' && Array.isArray(data.fiscalItems)) {
    state.fiscalItems = data.fiscalItems;
  }
  renderAll();
}
async function loadOpersProtheus() {
  if (state.opersLoaded) return;
  if (twebReady && typeof twebchannel !== 'undefined') {
    twebchannel.jsToAdvpl('LOAD_OPERS', '{}');
    return;
  }
  const auth = getAuthHeaderReat();
  if (!auth) return;
  try {
    const resp = await fetch(`${getApiBaseReat()}/operadores`, { headers: { 'Authorization': auth, 'Accept': 'application/json' } });
    applyOpersData(await resp.json());
  } catch (e) {}
}
function applyOpersData(data) {
  state.opersLoaded = true;
  if (data && data.status === 'OK' && Array.isArray(data.operadores)) {
    OPERATORS = normalizeOperatorsList(data.operadores);
    const verTag = data.operVer ? ` [${data.operVer}]` : '';
    setConnBadge(`PROTHEUS PRODUÇÃO • ${state.ops.length} OPs • ${OPERATORS.length} opers${verTag}`, true);
    if (document.getElementById('op-protheus-modal')?.classList.contains('open')) {
      const opId = document.getElementById('op-protheus-modal').dataset.opId;
      if (opId) openProtheusOpForm(opId);
    }
  }
}
async function loadPainelProtheus() {
  state.opersLoaded = false;
  if (twebReady && typeof twebchannel !== 'undefined') {
    setConnBadge('CONECTANDO PRODUÇÃO...', null);
    twebchannel.jsToAdvpl('LOAD_PAINEL', '{}');
    return;
  }
  const auth = getAuthHeaderReat();
  if (!auth) {
    setConnBadge('ABRA PELO PROTHEUS (U_PCPREAT)', null);
    return;
  }
  setConnBadge('CONECTANDO PRODUÇÃO...', null);
  try {
    const resp = await fetch(`${getApiBaseReat()}/painel`, {
      headers: { 'Authorization': auth, 'Accept': 'application/json' }
    });
    if (resp.status === 401) {
      setConnBadge('SESSÃO NÃO AUTENTICADA', false);
      showToast('Abra pela rotina U_PCPREAT dentro do Protheus.');
      return;
    }
    const data = await resp.json();
    applyPainelData(data);
  } catch (err) {
    setConnBadge('ERRO AO CONECTAR ERP', false);
    showToast(`Erro ao consultar WSPCPREAT: ${err.message}`);
  }
}
async function syncOpProtheus(op, extra = {}) {
  const payload = {
    op: op.id,
    reator: op.reator || '',
    dataProgramada: op.dataProgramada || '',
    vencimento: op.vencimento || '',
    prioridade: op.prioridade || 'Normal',
    observacoes: op.observacoes || '',
    operador: (op.operador && !/n[aã\u00C3]o\s*de|definido/i.test(String(op.operador))) ? op.operador : '',
    tipoOp: op.tipoOp || (op.status === 'Prevista' ? 'P' : 'F'),
    turno: op.turno || '1º Turno'
  };
  if (extra && extra.encerrar) {
    payload.encerrar = true;
  }
  if (twebReady && typeof twebchannel !== 'undefined') {
    twebchannel.jsToAdvpl('PROGRAMAR_OP', JSON.stringify(payload));
    return;
  }
  const auth = getAuthHeaderReat();
  if (!auth) return;
  try {
    const resp = await fetch(`${getApiBaseReat()}/programar`, {
      method: 'POST',
      headers: {
        'Authorization': auth,
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify(payload)
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || data.status !== 'OK') {
      showToast(`Protheus não gravou ${op.id}: ${data.msg || resp.status}`);
      return;
    }
    if (data.local) op.armazem = data.local;
    if (data.ultAlteracaoUsr) op.ultAlteracaoUsr = cleanOperatorName(data.ultAlteracaoUsr);
    if (data.ultAlteracaoData) op.ultAlteracaoData = data.ultAlteracaoData;
    if (data.dataEncerramento !== undefined) op.dataEncerramento = data.dataEncerramento;
  } catch (err) {
    showToast(`Falha ao gravar no Protheus: ${err.message}`);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  const params = new URLSearchParams(window.location.search);
  const pEnv = params.get('env');
  const pUser = params.get('user');
  const pApi = params.get('api');
  const pAuth = params.get('auth');
  if (pEnv && REST_ENVS[pEnv]) sessionStorage.setItem('pcp_reat_env', pEnv);
  if (pUser) sessionStorage.setItem('pcp_reat_user', pUser);
  if (pApi) sessionStorage.setItem('pcp_reat_api', pApi);
  if (pAuth) sessionStorage.setItem('pcp_auth', pAuth);
  updateAuthUI();
  renderAll();

  if (params.get('tweb') === '1' && !window.__NO_TWEBCHANNEL__ && typeof twebchannel !== 'undefined') {
    setConnBadge('CONECTANDO PRODUÇÃO...', null);
    twebchannel.advplToJs = (codeType, content) => {
      try {
        if (codeType === 'PAINEL_DATA') {
          applyPainelData(JSON.parse(content));
        } else if (codeType === 'PROD_LISTA') {
          const res = JSON.parse(content);
          renderListaSB1(res.produtos || []);
        } else if (codeType === 'KARDEX_DATA') {
          applyKardexData(JSON.parse(content));
        } else if (codeType === 'REFAZ_ESTQ_RES') {
          const refRes = fixMojibakeDeep(JSON.parse(content));
          showToast(refRes.msg || (refRes.status === 'OK' ? 'Rotina concluída.' : 'Erro ao executar rotina.'));
          if (refRes.status === 'OK' && state.kardexProduto) {
            consultarKardex();
          }
        } else if (codeType === 'FISCAL_DATA') {
          applyFiscalData(JSON.parse(content));
        } else if (codeType === 'OPERS_DATA') {
          applyOpersData(JSON.parse(content));
        } else if (codeType === 'OP_RES_DATA') {
          applyOpResData(JSON.parse(content), false);
        } else if (codeType === 'RES_ACTION_RES') {
          applyOpResData(JSON.parse(content), true);
        } else if (codeType === 'ROMANEIO_DATA') {
          applyRomaneioData(JSON.parse(content), false);
        } else if (codeType === 'WMS_FEFO_DATA') {
          applyWmsFefoData(JSON.parse(content));
        } else if (codeType === 'ROM_TRANSF_RES') {
          applyRomaneioData(JSON.parse(content), true);
        } else if (codeType === 'SOL_TRANSF_RES') {
          const solRes = JSON.parse(content);
          applyOpResData(solRes, true);
          if (state.activeTab === 'doca' || state.activeTab === 'doca_prod' || state.activeTab === 'doca_buffer' || state.activeTab === 'doca_pend' || state.activeTab === 'doca_lab') {
            state.docaLastWmsOk = solRes.status === 'OK';
            state.docaLastWmsResp = solRes.wmsResp || solRes.msg || '';
            loadDoca44Protheus();
          }
        } else if (codeType === 'DOCA44_DATA') {
          applyDoca44Data(JSON.parse(content), false);
        } else if (codeType === 'VAL_DOCA44_RES') {
          applyDoca44Data(JSON.parse(content), true);
        } else if (
          codeType === 'CHK_REATORES_DATA' || codeType === 'CHK_ARMAZENS_DATA' ||
          codeType === 'CHK_LISTA_DATA'    || codeType === 'CHK_ITENS_DATA'    ||
          codeType === 'CHK_SAVE_RES'      || codeType === 'CHK_DEL_RES'       ||
          codeType === 'CHK_DUP_RES'       || codeType === 'REC_UNIDADES_DATA' ||
          codeType === 'REC_SB1_DATA'      || codeType === 'REC_LISTA_DATA'    ||
          codeType === 'REC_ITENS_DATA'    || codeType === 'REC_SAVE_RES'      ||
          codeType === 'REC_DEL_RES'       || codeType === 'REC_DUP_RES'       ||
          codeType === 'REC_AUD_DATA'
        ) {
          ghsResolveBridge(codeType, JSON.parse(content));
        } else if (codeType === 'CRIAR_OP_RES') {
          applyCriarOpRes(JSON.parse(content));
        } else if (codeType === 'ESTORNAR_OP_RES') {
          const estRes = fixMojibakeDeep(JSON.parse(content));
          showToast(estRes.msg || (estRes.status === 'OK' ? 'OP estornada e encerrada.' : 'Erro ao estornar OP.'));
          if (estRes.status === 'OK') loadPainelProtheus();
          else alert(estRes.msg || 'Erro ao estornar OP.');
        } else if (codeType === 'CQ_LISTA_DATA') {
          applyCqListaData(JSON.parse(content));
        } else if (codeType === 'CQ_TRANSF_RES') {
          applyCqTransfRes(JSON.parse(content));
        } else if (codeType === 'PROGRAMAR_RES') {
          const res = JSON.parse(content);
          if (res.status !== 'OK') {
            showToast(`Protheus não gravou: ${res.msg || 'Erro'}`);
          } else if (res.op) {
            const target = state.ops.find(o => o.id === res.op);
            if (target) {
              if (res.local) target.armazem = res.local;
              if (res.ultAlteracaoUsr) target.ultAlteracaoUsr = cleanOperatorName(res.ultAlteracaoUsr);
              if (res.ultAlteracaoData) target.ultAlteracaoData = res.ultAlteracaoData;
              if (res.dataEncerramento !== undefined) target.dataEncerramento = res.dataEncerramento;
            }
            if (res.msg) showToast(fixMojibakeStr(res.msg));
          }
        }
      } catch (e) {
        showToast(`Erro canal Protheus: ${e.message}`);
      }
    };
    twebchannel.connect(() => {
      twebReady = true;
      twebchannel.jsToAdvpl('LOAD_PAINEL', '{}');
    });
  } else {
    loadPainelProtheus();
  }
});
