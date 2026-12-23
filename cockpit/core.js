// Núcleo do Cockpit: estado, formatadores, sidebar PO-UI, TWebChannel e REST

const TODAY = '2026-12-22';

const REST_ENVS = {
  homol: { label: 'Homologação (:10307)', base: 'https://unimolbrasil207533.protheus.cloudtotvs.com.br:10307/rest' },
  prod:  { label: 'Produção (:10257)',    base: 'https://unimolbrasil207532.protheus.cloudtotvs.com.br:10257/rest' }
};

let REACTORS = [
  { id: 'R-01', buffer: '81', capacity: 5000, type: 'Inox 316L • Resinas', status: 'Em Operação' },
  { id: 'R-02', buffer: '82', capacity: 5000, type: 'Inox 316L • Emulsões', status: 'Em CQ' },
  { id: 'R-03', buffer: '83', capacity: 3000, type: 'Aço Carbono • Solventes', status: 'Programado' },
  { id: 'R-04', buffer: '84', capacity: 3000, type: 'Inox 316L • Polímeros', status: 'Em Limpeza' },
  { id: 'R-05', buffer: '85', capacity: 2000, type: 'Vitrificado • Tensoativos', status: 'Disponível' },
  { id: 'R-06', buffer: '86', capacity: 1500, type: 'Alta Viscosidade • Aditivos', status: 'Programado' }
];

const OPERATORS = ['Carlos Silva', 'Fernanda Costa', 'Marcos Oliveira', 'Rafael Mendes', 'Juliana Rocha', 'André Santos'];
const STATUS_LIST = ['Não Programada', 'Programada', 'Em Produção', 'Em CQ', 'Pausada / Limpeza', 'Concluída'];
const PRIORITY_LIST = ['Alta', 'Média', 'Normal'];

const KARDEX_DB = {
  '117.20.000000.33.0.0003': {
    codigo: '117.20.000000.33.0.0003',
    descricao: 'ÁLCOOL ETÍLICO 96% (OCQ)',
    um: 'KG', tipo: 'MP', grupo: '33',
    saldosIniciais: { '03': 0, '25073602': 350.00, 'OUTRAS': 0 },
    movimentos: [
      { armazem: '98', lote: '03', data: '2026-12-21', validade: '2027-12-21', op: '', documento: '000000256', origem: 'NF ENTRADA', tipo: 'ENTRADA', entrada: 5000.00, saida: 0, empenho: 0, reserva: 0 },
      { armazem: '98', lote: '03', data: '2026-12-21', validade: '2027-12-21', op: '', documento: 'SK00NK', origem: 'MI (RE0)', tipo: 'SAIDA', entrada: 0, saida: 5000.00, empenho: 0, reserva: 0 },
      { armazem: '02', lote: '03', data: '2026-12-21', validade: '2027-12-21', op: '', documento: 'SK00NK', origem: 'MI (DE0)', tipo: 'ENTRADA', entrada: 5000.00, saida: 0, empenho: 0, reserva: 0 },
      { armazem: '02', lote: '03', data: '2026-12-21', validade: '2027-12-21', op: '', documento: '000002361', origem: 'MI (RE0)', tipo: 'SAIDA', entrada: 0, saida: 1321.87, empenho: 0, reserva: 0 },
      { armazem: '81', lote: '03', data: '2026-12-21', validade: '2027-12-21', op: '', documento: '000002361', origem: 'MI (DE0)', tipo: 'ENTRADA', entrada: 1321.87, saida: 0, empenho: 0, reserva: 0 },
      { armazem: '02', lote: '03', data: '2026-12-22', validade: '2027-12-21', op: '00039201002', documento: '00039201002', origem: 'RESERVA SC0', tipo: 'RESERVA', entrada: 0, saida: 0, empenho: 0, reserva: 146.874 },
      { armazem: '03', lote: '25073602', data: '2026-12-10', validade: '2027-01-21', op: '', documento: '000000198', origem: 'NF ENTRADA', tipo: 'ENTRADA', entrada: 1200.00, saida: 0, empenho: 0, reserva: 0 },
      { armazem: '03', lote: '25073602', data: '2026-12-15', validade: '2027-01-21', op: 'OP-2605', documento: 'MI004821', origem: 'MI (RE0)', tipo: 'SAIDA', entrada: 0, saida: 300.00, empenho: 0, reserva: 0 },
      { armazem: '03', lote: '25073602', data: '2026-12-19', validade: '2027-01-21', op: 'OP-2610', documento: 'OP-2610', origem: 'EMPENHO SD4', tipo: 'EMPENHO', entrada: 0, saida: 0, empenho: 400.00, reserva: 0 },
      { armazem: '02', lote: '', data: '2026-12-18', validade: '', op: '', documento: 'AJ000142', origem: 'MI (DE0)', tipo: 'ENTRADA', entrada: 120.00, saida: 0, empenho: 0, reserva: 0 }
    ]
  },
  'MP-00142': {
    codigo: 'MP-00142',
    descricao: 'ÁCIDO SULFÔNICO 96%',
    um: 'KG', tipo: 'MP', grupo: '33',
    saldosIniciais: { 'LT-AS96-881': 2500.00, 'OUTRAS': 0 },
    movimentos: [
      { armazem: '01', lote: 'LT-AS96-881', data: '2026-12-18', validade: '2027-09-30', op: '', documento: '048921', origem: 'NF ENTRADA', tipo: 'ENTRADA', entrada: 11100.00, saida: 0, empenho: 0, reserva: 0 },
      { armazem: '01', lote: 'LT-AS96-881', data: '2026-12-21', validade: '2027-09-30', op: 'OP-2605', documento: 'MI005102', origem: 'MI (RE0)', tipo: 'SAIDA', entrada: 0, saida: 1100.00, empenho: 0, reserva: 0 },
      { armazem: '01', lote: 'LT-AS96-881', data: '2026-12-22', validade: '2027-09-30', op: 'OP-2608', documento: 'OP-2608', origem: 'EMPENHO SD4', tipo: 'EMPENHO', entrada: 0, saida: 0, empenho: 1800.00, reserva: 0 },
      { armazem: '01', lote: 'LT-AS96-881', data: '2026-12-22', validade: '2027-09-30', op: 'OP-2609', documento: '000391044', origem: 'RESERVA SC0', tipo: 'RESERVA', entrada: 0, saida: 0, empenho: 0, reserva: 600.00 }
    ]
  },
  'MP-00219': {
    codigo: 'MP-00219',
    descricao: 'ÁLCOOL LAURÍLICO ETOXILADO',
    um: 'KG', tipo: 'MP', grupo: '33',
    saldosIniciais: { 'LT-ALE-402': 800.00, 'OUTRAS': 0 },
    movimentos: [
      { armazem: '03', lote: 'LT-ALE-402', data: '2026-12-20', validade: '2027-08-20', op: '', documento: '049104', origem: 'NF ENTRADA', tipo: 'ENTRADA', entrada: 4800.00, saida: 0, empenho: 0, reserva: 0 },
      { armazem: '03', lote: 'LT-ALE-402', data: '2026-12-21', validade: '2027-08-20', op: 'OP-2601', documento: 'MI005188', origem: 'MI (RE0)', tipo: 'SAIDA', entrada: 0, saida: 1400.00, empenho: 0, reserva: 0 },
      { armazem: '03', lote: 'LT-ALE-402', data: '2026-12-22', validade: '2027-08-20', op: 'OP-2601', documento: 'OP-2601', origem: 'EMPENHO SD4', tipo: 'EMPENHO', entrada: 0, saida: 0, empenho: 3100.00, reserva: 0 },
      { armazem: '04', lote: 'LT-ALE-402', data: '2026-12-22', validade: '2027-08-20', op: 'OP-2602', documento: '000390010', origem: 'RESERVA SC0', tipo: 'RESERVA', entrada: 0, saida: 0, empenho: 0, reserva: 1850.00 }
    ]
  }
};

const state = {
  activeTab: 'inicio',
  salaDueFilter: 'all',
  salaReactorFilter: 'ALL',
  selectedOpId: 'OP-2601',
  cockpitStatusFilter: 'ALL',
  cockpitSearch: '',
  expandedOpIds: {},
  ganttScale: 'semana',
  calView: 'semana',
  calReactorFilter: 'ALL',
  fiscalStatusFilter: 'ALL',
  fiscalSearch: '',
  fiscalArmazemFilter: 'ALL',
  expandedFiscalIds: {},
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
  fiscalItems: [
    { id: 'FIS-01', codigo: 'MP-00142', produto: 'Ácido Sulfônico 96%', lote: 'LT-AS96-881', armErp: '01', armWms: '01', saldoErp: 12500, saldoWms: 12500, nf: 'NF 048.921', dataNf: '2026-12-18', cfop: '1101', tes: '001', opVinculada: 'OP-2605', status: 'OK', diagnostico: 'Saldo físico no WMS 100% espelhado com o saldo fiscal no Protheus (SB2/SB8). NF escriturada e liberada.' },
    { id: 'FIS-02', codigo: 'MP-00219', produto: 'Álcool Laurílico Etoxilado', lote: 'LT-ALE-402', armErp: '03', armWms: '04', saldoErp: 4800, saldoWms: 4800, nf: 'NF 049.104', dataNf: '2026-12-20', cfop: '5905', tes: '504', opVinculada: 'OP-2601', status: 'BLOQUEADO', diagnostico: 'Divergência de armazém: lote no Armazém 03 (ERP) e no Armazém 04 (WMS). Regularizar via MATA261.' },
    { id: 'FIS-03', codigo: 'MP-00088', produto: 'Soda Cáustica Líquida 50%', lote: 'LT-SC50-910', armErp: '03', armWms: '03', saldoErp: 8200, saldoWms: 8200, nf: 'NF 049.012', dataNf: '2026-12-19', cfop: '1101', tes: '001', opVinculada: 'OP-2609', status: 'OK', diagnostico: 'Cobertura fiscal integral validada no Armazém 03.' },
    { id: 'FIS-04', codigo: 'MP-00305', produto: 'Lauril Éter Sulfato 27%', lote: 'LT-LES27-115', armErp: '04', armWms: '04', saldoErp: 6000, saldoWms: 4200, nf: 'NF 049.230', dataNf: '2026-12-21', cfop: '1906', tes: '112', opVinculada: 'OP-2604', status: 'ATENCAO', diagnostico: '1.800 kg em trânsito aguardando confirmação no WMS SaaS.' },
    { id: 'FIS-05', codigo: 'MP-00411', produto: 'Glicerina Bidestilada', lote: 'LT-GLI-339', armErp: '01', armWms: '01', saldoErp: 0, saldoWms: 3150, nf: 'Sem NF', dataNf: '', cfop: '—', tes: 'Pendente', opVinculada: 'OP-2607', status: 'BLOQUEADO', diagnostico: 'Saldo no WMS sem NF escriturada no ERP.' }
  ],
  ops: [
    { id: 'OP-2601', produto: 'Resina Alquídica Média 65%', lote: 'LT-2612-01', volume: 4500, reator: 'R-01', dataProgramada: '2026-12-22', vencimento: '2026-12-23', turno: '1º Turno', duracaoH: 6, cipH: 1.5, prioridade: 'Alta', status: 'Em Produção', operador: 'Carlos Silva', observacoes: 'Controle rigoroso de acidez a cada 90 min.', materiasPrimas: [{ nome: 'Anidrido Ftálico', qtd: '1.200 kg', ok: true }, { nome: 'Óleo de Soja', qtd: '2.100 kg', ok: true }], etapas: [{ nome: 'Carga', status: 'Concluída' }, { nome: 'Reação', status: 'Em Andamento' }, { nome: 'Ajuste CQ', status: 'Pendente' }, { nome: 'Envase', status: 'Pendente' }] },
    { id: 'OP-2602', produto: 'Emulsão Acrílica Estirenada', lote: 'LT-2612-02', volume: 4600, reator: 'R-02', dataProgramada: '2026-12-22', vencimento: '2026-12-22', turno: '1º Turno', duracaoH: 5, cipH: 1, prioridade: 'Alta', status: 'Em CQ', operador: 'Fernanda Costa', observacoes: 'Aguardando viscosidade Brookfield.', materiasPrimas: [{ nome: 'Acrilato Butila', qtd: '2.000 kg', ok: true }, { nome: 'Estireno', qtd: '1.500 kg', ok: true }], etapas: [{ nome: 'Carga', status: 'Concluída' }, { nome: 'Reação', status: 'Concluída' }, { nome: 'Ajuste CQ', status: 'Em Andamento' }, { nome: 'Envase', status: 'Pendente' }] },
    { id: 'OP-2603', produto: 'Solvente Desengraxante Industrial', lote: 'LT-2612-03', volume: 2800, reator: 'R-03', dataProgramada: '2026-12-22', vencimento: '2026-12-24', turno: '2º Turno', duracaoH: 4, cipH: 1, prioridade: 'Média', status: 'Programada', operador: 'Marcos Oliveira', observacoes: 'Verificar aterramento.', materiasPrimas: [{ nome: 'Aguarrás', qtd: '1.600 L', ok: true }], etapas: [{ nome: 'Carga', status: 'Pendente' }, { nome: 'Reação', status: 'Pendente' }, { nome: 'Ajuste CQ', status: 'Pendente' }, { nome: 'Envase', status: 'Pendente' }] },
    { id: 'OP-2604', produto: 'Polímero Aniônico Dispersante', lote: 'LT-2612-04', volume: 2700, reator: 'R-04', dataProgramada: '2026-12-22', vencimento: '2026-12-25', turno: '1º Turno', duracaoH: 7, cipH: 2, prioridade: 'Alta', status: 'Pausada / Limpeza', operador: 'Rafael Mendes', observacoes: 'Limpeza alcalina em andamento.', materiasPrimas: [{ nome: 'Lauril Éter Sulfato 27%', qtd: '900 kg', ok: false }], etapas: [{ nome: 'Carga', status: 'Pendente' }, { nome: 'Reação', status: 'Pendente' }, { nome: 'Ajuste CQ', status: 'Pendente' }, { nome: 'Envase', status: 'Pendente' }] },
    { id: 'OP-2605', produto: 'Tensoativo Base Sulfonado', lote: 'LT-2612-05', volume: 1900, reator: 'R-05', dataProgramada: '2026-12-21', vencimento: '2026-12-22', turno: '1º Turno', duracaoH: 5, cipH: 1.5, prioridade: 'Média', status: 'Concluída', operador: 'Juliana Rocha', observacoes: 'Liberado em IBCs.', materiasPrimas: [{ nome: 'Ácido Sulfônico 96%', qtd: '1.100 kg', ok: true }], etapas: [{ nome: 'Carga', status: 'Concluída' }, { nome: 'Reação', status: 'Concluída' }, { nome: 'Ajuste CQ', status: 'Concluída' }, { nome: 'Envase', status: 'Concluída' }] },
    { id: 'OP-2606', produto: 'Aditivo Antiespumante Siliconado', lote: 'LT-2612-06', volume: 1400, reator: null, dataProgramada: '', vencimento: '2026-12-21', turno: '1º Turno', duracaoH: 4, cipH: 1, prioridade: 'Alta', status: 'Não Programada', operador: 'Carlos Silva', observacoes: 'Pedido em atraso.', materiasPrimas: [{ nome: 'Fluido Silicone', qtd: '800 kg', ok: true }], etapas: [{ nome: 'Carga', status: 'Pendente' }, { nome: 'Reação', status: 'Pendente' }, { nome: 'Ajuste CQ', status: 'Pendente' }, { nome: 'Envase', status: 'Pendente' }] },
    { id: 'OP-2607', produto: 'Resina Epóxi Modificada', lote: 'LT-2612-07', volume: 1350, reator: null, dataProgramada: '', vencimento: '2026-12-22', turno: '2º Turno', duracaoH: 6, cipH: 2, prioridade: 'Alta', status: 'Não Programada', operador: 'André Santos', observacoes: 'Preferência R-06.', materiasPrimas: [{ nome: 'Glicerina Bidestilada', qtd: '400 kg', ok: false }], etapas: [{ nome: 'Carga', status: 'Pendente' }, { nome: 'Reação', status: 'Pendente' }, { nome: 'Ajuste CQ', status: 'Pendente' }, { nome: 'Envase', status: 'Pendente' }] },
    { id: 'OP-2608', produto: 'Emulsão Vinílica PVA Adesivo', lote: 'LT-2612-08', volume: 4200, reator: null, dataProgramada: '', vencimento: '2026-12-24', turno: '1º Turno', duracaoH: 5, cipH: 1, prioridade: 'Alta', status: 'Não Programada', operador: 'Fernanda Costa', observacoes: 'Programar após R-02.', materiasPrimas: [{ nome: 'Acetato de Vinila', qtd: '2.400 kg', ok: true }], etapas: [{ nome: 'Carga', status: 'Pendente' }, { nome: 'Reação', status: 'Pendente' }, { nome: 'Ajuste CQ', status: 'Pendente' }, { nome: 'Envase', status: 'Pendente' }] },
    { id: 'OP-2609', produto: 'Dispersante Poliacrílico 40%', lote: 'LT-2612-09', volume: 2800, reator: null, dataProgramada: '', vencimento: '2026-12-25', turno: '2º Turno', duracaoH: 5, cipH: 1, prioridade: 'Média', status: 'Não Programada', operador: 'Marcos Oliveira', observacoes: 'Neutralização com Soda 50%.', materiasPrimas: [{ nome: 'Soda Cáustica 50%', qtd: '800 kg', ok: true }], etapas: [{ nome: 'Carga', status: 'Pendente' }, { nome: 'Reação', status: 'Pendente' }, { nome: 'Ajuste CQ', status: 'Pendente' }, { nome: 'Envase', status: 'Pendente' }] },
    { id: 'OP-2610', produto: 'Solvente Aromático Blend 150', lote: 'LT-2612-10', volume: 2900, reator: null, dataProgramada: '', vencimento: '2026-12-27', turno: '1º Turno', duracaoH: 4, cipH: 1, prioridade: 'Média', status: 'Não Programada', operador: 'Rafael Mendes', observacoes: 'Controle ponto de fulgor.', materiasPrimas: [{ nome: 'Nafta Aromática', qtd: '1.900 L', ok: true }], etapas: [{ nome: 'Carga', status: 'Pendente' }, { nome: 'Reação', status: 'Pendente' }, { nome: 'Ajuste CQ', status: 'Pendente' }, { nome: 'Envase', status: 'Pendente' }] },
    { id: 'OP-2611', produto: 'Resina Poliéster Insaturada', lote: 'LT-2612-11', volume: 4400, reator: null, dataProgramada: '', vencimento: '2026-12-30', turno: '1º Turno', duracaoH: 8, cipH: 2, prioridade: 'Normal', status: 'Não Programada', operador: 'André Santos', observacoes: 'Reposição de estoque.', materiasPrimas: [{ nome: 'Propilenoglicol USP', qtd: '1.600 kg', ok: true }], etapas: [{ nome: 'Carga', status: 'Pendente' }, { nome: 'Reação', status: 'Pendente' }, { nome: 'Ajuste CQ', status: 'Pendente' }, { nome: 'Envase', status: 'Pendente' }] },
    { id: 'OP-2612', produto: 'Aditivo Nivelante Acrílico', lote: 'LT-2612-12', volume: 4000, reator: 'R-01', dataProgramada: '2026-12-23', vencimento: '2026-12-26', turno: '1º Turno', duracaoH: 5, cipH: 1, prioridade: 'Média', status: 'Programada', operador: 'Carlos Silva', observacoes: 'Filtração bag 25u.', materiasPrimas: [{ nome: 'Copolímero Acrílico', qtd: '2.400 kg', ok: true }], etapas: [{ nome: 'Carga', status: 'Pendente' }, { nome: 'Reação', status: 'Pendente' }, { nome: 'Ajuste CQ', status: 'Pendente' }, { nome: 'Envase', status: 'Pendente' }] }
  ]
};

function formatNumber(n) { return Number(n || 0).toLocaleString('pt-BR'); }
function formatDec(n) { return Number(n || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function formatDateBR(iso) { if (!iso) return '—'; const p = iso.split('-'); return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : iso; }
function formatShortDate(iso) { if (!iso) return '—'; const p = iso.split('-'); return `${p[2]}/${p[1]}`; }
function diffDays(a, b) { return Math.round((new Date(a + 'T00:00:00') - new Date(b + 'T00:00:00')) / 86400000); }

function statusClass(s) {
  return {
    'Não Programada': 'st-naoprog', 'Programada': 'st-prog',
    'Em Produção': 'st-prod', 'Em CQ': 'st-cq',
    'Pausada / Limpeza': 'st-cip', 'Concluída': 'st-conc'
  }[s] || 'st-prog';
}
function ganttBarClass(s) {
  return { 'Em Produção': 'bg-prod', 'Programada': 'bg-prog', 'Em CQ': 'bg-cq', 'Pausada / Limpeza': 'bg-cip', 'Concluída': 'bg-conc' }[s] || 'bg-prog';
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
  const u = state.ops.filter(o => o.status === 'Não Programada');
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
  const act = state.ops.filter(o => o.reator === reactorId && o.status !== 'Concluída');
  const hrs = act.reduce((a, o) => a + Number(o.duracaoH || 0) + Number(o.cipH || 0), 0);
  return { count: act.length, occ: Math.min(100, Math.round((hrs / 16) * 100)), capacity: r ? r.capacity : 0, buffer: r ? r.buffer : '', status: r ? r.status : 'Disponível' };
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

function switchTab(id) { state.activeTab = id; renderAll(); }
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
function openNewOpModal() { document.getElementById('new-op-modal').classList.add('open'); }
function closeNewOpModal() { document.getElementById('new-op-modal').classList.remove('open'); }
function handleCreateOp(e) {
  e.preventDefault();
  const fd = new FormData(e.target);
  const r = fd.get('reator') || null;
  const d = fd.get('dataProgramada') || '';
  const op = {
    id: `OP-${2601 + state.ops.length}`, produto: fd.get('produto'), lote: fd.get('lote'),
    volume: Number(fd.get('volume')), reator: r, dataProgramada: d, vencimento: fd.get('vencimento'),
    turno: fd.get('turno'), duracaoH: 5, cipH: 1, prioridade: fd.get('prioridade'),
    status: r && d ? 'Programada' : 'Não Programada', operador: fd.get('operador'),
    observacoes: fd.get('observacoes') || '', materiasPrimas: [{ nome: 'Matéria-Prima Base', qtd: '60%', ok: true }],
    etapas: [{ nome: 'Carga', status: 'Pendente' }, { nome: 'Reação', status: 'Pendente' }, { nome: 'Ajuste CQ', status: 'Pendente' }, { nome: 'Envase', status: 'Pendente' }]
  };
  state.ops.unshift(op); state.selectedOpId = op.id;
  e.target.reset(); closeNewOpModal();
  showToast(`${op.id} cadastrada.`);
  renderAll();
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
  const isIni = state.activeTab === 'inicio';
  const isLog = state.activeTab === 'fiscal' || state.activeTab === 'kardex';
  if (iniBtn) iniBtn.classList.toggle('active', isIni);
  if (mrpBtn) mrpBtn.classList.toggle('active', !isIni && !isLog);
  if (logBtn) logBtn.classList.toggle('active', isLog);
  const c = document.getElementById('app-content');
  if (state.activeTab === 'inicio') c.innerHTML = renderInicioCommandCenter();
  else if (state.activeTab === 'sala') c.innerHTML = renderSalaDeControle();
  else if (state.activeTab === 'cockpit') c.innerHTML = renderCockpitERP();
  else if (state.activeTab === 'gantt') c.innerHTML = renderGantt();
  else if (state.activeTab === 'calendario') c.innerHTML = renderCalendarioCarteira();
  else if (state.activeTab === 'fiscal') c.innerHTML = renderCoberturaFiscal();
  else if (state.activeTab === 'kardex') c.innerHTML = renderKardexPorLote();
}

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
  if (s === 'Nao Programada') return 'Não Programada';
  if (s === 'Em Producao') return 'Em Produção';
  if (s === 'Concluida') return 'Concluída';
  return s || 'Não Programada';
}
function normalizeProtheusPrio(p) {
  if (p === 'Media') return 'Média';
  return p || 'Normal';
}
let twebReady = false;
function applyPainelData(data) {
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
      capacity: Number(r.capacity || 3000),
      type: r.descri || r.id,
      status: 'Ativo'
    }));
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
      turno: o.turno || '1º Turno',
      duracaoH: Number(o.duracaoH || 4),
      cipH: Number(o.cipH || 1),
      prioridade: normalizeProtheusPrio(o.prioridade),
      status: normalizeProtheusStatus(o.status),
      operador: o.operador || 'Não definido',
      observacoes: o.observacoes || '',
      qtdReservas: Number(o.qtdReservas || 0),
      qtdEmpenhos: Number(o.qtdEmpenhos || 0),
      materiasPrimas: Array.isArray(o.materiasPrimas) ? o.materiasPrimas : [],
      etapas: Array.isArray(o.etapas) ? o.etapas : []
    }));
    if (state.ops.length > 0 && !state.ops.some(o => o.id === state.selectedOpId)) {
      state.selectedOpId = state.ops[0].id;
    }
  }
  setConnBadge(`PROTHEUS PRODUÇÃO • ${state.ops.length} OPs`, true);
  updateAuthUI();
  renderAll();
}
async function loadPainelProtheus() {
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
async function syncOpProtheus(op) {
  const payload = {
    op: op.id,
    reator: op.reator || '',
    dataProgramada: op.dataProgramada || '',
    prioridade: op.prioridade || 'Normal',
    observacoes: op.observacoes || ''
  };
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
        } else if (codeType === 'PROGRAMAR_RES') {
          const res = JSON.parse(content);
          if (res.status !== 'OK') {
            showToast(`Protheus não gravou: ${res.msg || 'Erro'}`);
          } else if (res.op && res.local) {
            const target = state.ops.find(o => o.id === res.op);
            if (target) target.armazem = res.local;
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
