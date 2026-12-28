// Cockpit MRP: Engenharia e Manutenção de Receitas (SZ7)
// Dual-mode: TWebChannel (U_PCPREAT) com fallback REST (/WSPCPQUIM)

(function () {
  const REC_EPIS = [
    { id: 'ep1', nome: 'Capacete', svg: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 13a9 9 0 0 1 18 0v2H3v-2z"/><path d="M2 17h20v2H2z"/></svg>' },
    { id: 'ep2', nome: 'Óculos',   svg: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><circle cx="7" cy="12" r="4"/><circle cx="17" cy="12" r="4"/><path d="M11 12h2"/></svg>' },
    { id: 'ep3', nome: 'Luvas',    svg: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 11V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2v5"/><path d="M14 10V4a2 2 0 0 0-2-2 2 2 0 0 0-2 2v8"/><path d="M10 10.5V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2v8"/><path d="M18 10a2 2 0 0 1 2 2v5a7 7 0 0 1-7 7h-2a7 7 0 0 1-7-7v-3a2 2 0 0 1 2-2h1"/></svg>' },
    { id: 'ep4', nome: 'Botas',    svg: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 18h16a1 1 0 0 0 1-1v-4a1 1 0 0 0-1-1h-6l-3-4H4v10z"/></svg>' },
    { id: 'ep5', nome: 'Máscara',  svg: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="8"/><path d="M9 15h6"/><path d="M9 12h6"/><path d="M12 9v6"/></svg>' }
  ];

  const recState = {
    initialized: false,
    loading: false,
    saving: false,
    produto: '',
    produtoDesc: '',
    reterPD: 'N',
    tempoMedio: 0,
    etapas: [],
    receitas: [],
    unidades: [],
    filtroCat: '',
    showCat: true,
    // Busca SB1
    sb1Open: false,
    sb1Ctx: null, // { tipo: 'PA' | 'COMP' | 'DUP', idx }
    sb1Modo: 'PA_PI_BN_PD',
    sb1Busca: '',
    sb1Resultados: [],
    sb1Loading: false,
    // Duplicar
    dupOpen: false,
    dupOrigem: '',
    dupDestino: '',
    // Auditoria
    audOpen: false,
    audRegistros: [],
    audLoading: false
  };

  function recEsc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function recGetApiBase() {
    const pcpApi = (sessionStorage.getItem('pcp_api') || '').trim();
    if (pcpApi) return pcpApi.replace(/\/+$/, '');
    const env = typeof getProtheusEnv === 'function' ? getProtheusEnv() : 'prod';
    return `${REST_ENVS[env].base}/WSPCPQUIM`;
  }

  async function recCall(twebCmd, restPath, payload, method = 'GET') {
    if (typeof twebReady !== 'undefined' && twebReady && typeof twebchannel !== 'undefined') {
      twebchannel.jsToAdvpl(twebCmd, JSON.stringify(payload || {}));
      return null;
    }
    const auth = typeof getAuthHeaderReat === 'function' ? getAuthHeaderReat() : '';
    if (!auth) {
      showToast('Abra pelo Protheus (U_PCPREAT) ou autentique no portal para acessar Receitas.');
      return null;
    }
    const opts = {
      method,
      headers: {
        'Authorization': auth,
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'tenantId': '01,0101'
      }
    };
    if (method === 'POST') opts.body = JSON.stringify(payload || {});
    const resp = await fetch(`${recGetApiBase()}${restPath}`, opts);
    const buf = await resp.arrayBuffer();
    let txt = '';
    try { txt = new TextDecoder('utf-8', { fatal: true }).decode(buf); }
    catch (e) { txt = new TextDecoder('windows-1252').decode(buf); }
    return JSON.parse(txt);
  }

  function recRerenderIfActive() {
    if (typeof state !== 'undefined' && state.activeTab === 'receita' && typeof renderAll === 'function') {
      renderAll();
    }
  }

  function recNovaEtapa(seqNum) {
    return {
      ordem: String(seqNum * 10).padStart(4, '0'),
      seq: String(seqNum),
      tipo: 'A',
      desc: '',
      aten: '',
      ep1: false, ep2: false, ep3: false, ep4: false, ep5: false,
      perc: '',
      comp: '',
      trt: '',
      compDesc: '',
      alert: '',
      preparacao: '',
      vzTempo: '',
      vzInt: '10',
      vzUnid: '',
      vzCol4: '',
      vzTotal: ''
    };
  }

  function recReordenar() {
    recState.etapas.forEach((et, i) => {
      et.ordem = String((i + 1) * 10).padStart(4, '0');
    });
  }

  function recDescProduto(cod) {
    const c = String(cod || '').trim();
    const r = recState.receitas.find(x => String(x.produto || '').trim() === c);
    return r ? (r.descricao || '') : '';
  }

  window.initReceitaCockpit = async function (forceReload) {
    if (recState.initialized && !forceReload) return;
    recState.initialized = true;
    recState.loading = true;
    recRerenderIfActive();
    try {
      const [r1, r2] = await Promise.all([
        recCall('REC_UNIDADES', '/unidades', {}),
        recCall('REC_LISTA', '/receitas_lista', {})
      ]);
      if (r1) window.applyRecUnidadesData(r1);
      if (r2) window.applyRecListaData(r2);
    } catch (e) {
      recState.loading = false;
      showToast(`Erro ao carregar dados de Receitas: ${e.message}`);
      recRerenderIfActive();
    }
  };

  window.applyRecUnidadesData = function (data) {
    if (data && data.status === 'OK' && Array.isArray(data.unidades)) {
      recState.unidades = data.unidades;
    }
    recRerenderIfActive();
  };

  window.applyRecListaData = function (data) {
    recState.loading = false;
    if (data && data.status === 'OK' && Array.isArray(data.receitas)) {
      recState.receitas = data.receitas;
    }
    recRerenderIfActive();
  };

  window.applyRecItensData = function (data) {
    recState.loading = false;
    if (!data || data.status !== 'OK') {
      showToast((data && data.mensagem) || 'Erro ao carregar receita.');
      recRerenderIfActive();
      return;
    }
    recState.produto = String(data.produto || recState.produto || '').trim();
    if (!recState.produtoDesc) recState.produtoDesc = recDescProduto(recState.produto);
    recState.reterPD = String(data.reterPD || 'N').toUpperCase() === 'S' ? 'S' : 'N';
    recState.tempoMedio = Number(data.tempoMedio || 0);
    recState.etapas = Array.isArray(data.receita) && data.receita.length > 0
      ? data.receita.map((et, i) => ({
          ordem: String(et.ordem || String((i + 1) * 10).padStart(4, '0')),
          seq: String(et.seq || String(i + 1)),
          tipo: String(et.tipo || 'A').toUpperCase(),
          desc: String(et.desc || ''),
          aten: String(et.atenOrig != null ? et.atenOrig : (et.aten || '')),
          ep1: !!et.ep1, ep2: !!et.ep2, ep3: !!et.ep3, ep4: !!et.ep4, ep5: !!et.ep5,
          perc: String(et.perc || ''),
          comp: String(et.comp || ''),
          trt: String(et.trt || ''),
          compDesc: String(et.compDesc || ''),
          alert: String(et.alert || ''),
          preparacao: String(et.preparacao || ''),
          vzTempo: String(et.vzTempo || ''),
          vzInt: String(et.vzInt || '10'),
          vzUnid: String(et.vzUnid || ''),
          vzCol4: String(et.vzCol4 || ''),
          vzTotal: String(et.vzTotal || '')
        }))
      : [recNovaEtapa(1)];
    recRerenderIfActive();
  };

  window.applyRecSb1Data = function (data) {
    recState.sb1Loading = false;
    recState.sb1Resultados = (data && data.status === 'OK' && Array.isArray(data.produtos)) ? data.produtos : [];
    recRerenderIfActive();
  };

  window.applyRecSaveRes = function (data) {
    recState.saving = false;
    if (!data || data.status !== 'OK') {
      showToast((data && data.mensagem) || 'Falha ao gravar receita na SZ7.');
      recRerenderIfActive();
      return;
    }
    showToast(data.mensagem || 'Receita gravada com sucesso!');
    window.initReceitaCockpit(true);
    recRerenderIfActive();
  };

  window.applyRecDupRes = function (data) {
    recState.saving = false;
    if (data && data.status === 'JA_EXISTE') {
      if (confirm(`${data.mensagem}\n\nDeseja SOBRESCREVER a receita de destino (${data.destino || recState.dupDestino})?`)) {
        window.recConfirmarDuplicacao(true);
      }
      return;
    }
    if (!data || data.status !== 'OK') {
      showToast((data && data.mensagem) || 'Falha ao duplicar receita.');
      recRerenderIfActive();
      return;
    }
    showToast(data.mensagem || 'Receita duplicada com sucesso!');
    recState.dupOpen = false;
    const dest = String(data.destino || recState.dupDestino || '').trim();
    window.initReceitaCockpit(true);
    if (dest) window.recAbrirProduto(dest, '');
  };

  window.applyRecAudData = function (data) {
    recState.audLoading = false;
    recState.audRegistros = (data && data.status === 'OK' && Array.isArray(data.registros)) ? data.registros : [];
    recRerenderIfActive();
  };

  window.recToggleCatalogo = function () {
    recState.showCat = !recState.showCat;
    recRerenderIfActive();
  };

  window.recFiltrarCatalogo = function (val) {
    recState.filtroCat = String(val || '');
    recRerenderIfActive();
    const inp = document.getElementById('rec-cat-search');
    if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
  };

  window.recAbrirProduto = async function (codigo, desc) {
    const c = String(codigo || '').trim();
    if (!c) { showToast('Informe o código do produto.'); return; }
    recState.produto = c;
    recState.produtoDesc = desc || recDescProduto(c);
    recState.loading = true;
    recRerenderIfActive();
    try {
      const res = await recCall('REC_GET', `/receita?produto=${encodeURIComponent(c)}`, { produto: c });
      if (res) window.applyRecItensData(res);
    } catch (e) {
      recState.loading = false;
      showToast(`Erro ao carregar receita de ${c}: ${e.message}`);
      recRerenderIfActive();
    }
  };

  window.recSetCampo = function (idx, field, val) {
    if (!recState.etapas[idx]) return;
    recState.etapas[idx][field] = val;
    if (field === 'tipo') recRerenderIfActive();
  };

  window.recToggleEpi = function (idx, epId) {
    if (!recState.etapas[idx]) return;
    recState.etapas[idx][epId] = !recState.etapas[idx][epId];
    recRerenderIfActive();
  };

  window.recAdicionarEtapa = function (aposIdx) {
    const nova = recNovaEtapa(recState.etapas.length + 1);
    if (typeof aposIdx === 'number') {
      recState.etapas.splice(aposIdx + 1, 0, nova);
    } else {
      recState.etapas.push(nova);
    }
    recReordenar();
    recRerenderIfActive();
  };

  window.recDuplicarLinha = function (idx) {
    const orig = recState.etapas[idx];
    if (!orig) return;
    recState.etapas.splice(idx + 1, 0, { ...orig, seq: `${orig.seq}B` });
    recReordenar();
    recRerenderIfActive();
  };

  window.recMoverEtapa = function (idx, dir) {
    const ni = idx + dir;
    if (ni < 0 || ni >= recState.etapas.length) return;
    const tmp = recState.etapas[idx];
    recState.etapas[idx] = recState.etapas[ni];
    recState.etapas[ni] = tmp;
    recReordenar();
    recRerenderIfActive();
  };

  window.recRemoverEtapa = function (idx) {
    if (recState.etapas.length <= 1) {
      showToast('A receita precisa ter pelo menos 1 etapa.');
      return;
    }
    recState.etapas.splice(idx, 1);
    recReordenar();
    recRerenderIfActive();
  };

  window.recSalvar = async function () {
    const produto = String(recState.produto || '').trim();
    if (!produto) { showToast('Selecione um produto antes de salvar.'); return; }
    const etapasValidas = recState.etapas.filter(et => String(et.seq || '').trim());
    if (etapasValidas.length === 0) {
      showToast('Informe ao menos 1 etapa com Sequência preenchida.');
      return;
    }
    recState.saving = true;
    recRerenderIfActive();
    try {
      const payload = {
        produto,
        reterPD: recState.reterPD,
        tempoMedio: Number(recState.tempoMedio || 0),
        etapas: etapasValidas
      };
      const res = await recCall('REC_SAVE', '/receita_manut', payload, 'POST');
      if (res) window.applyRecSaveRes(res);
    } catch (e) {
      recState.saving = false;
      showToast(`Erro ao gravar receita: ${e.message}`);
      recRerenderIfActive();
    }
  };

  // Busca SB1 / SG1
  window.recAbrirBuscaSb1 = function (tipo, idx, modoInicial) {
    recState.sb1Open = true;
    recState.sb1Ctx = { tipo, idx };
    recState.sb1Modo = modoInicial || (tipo === 'COMP' ? 'SG1' : 'PA_PI_BN_PD');
    recState.sb1Busca = '';
    recState.sb1Resultados = [];
    recRerenderIfActive();
    window.recExecutarBuscaSb1();
  };

  window.recFecharBuscaSb1 = function () {
    recState.sb1Open = false;
    recState.sb1Ctx = null;
    recRerenderIfActive();
  };

  window.recSetModoSb1 = function (modo) {
    recState.sb1Modo = modo;
    window.recExecutarBuscaSb1();
  };

  window.recExecutarBuscaSb1 = async function () {
    const inp = document.getElementById('rec-sb1-inp');
    if (inp) recState.sb1Busca = inp.value;
    recState.sb1Loading = true;
    const modo = recState.sb1Modo;
    const pai = recState.produto;
    const busca = recState.sb1Busca.trim();
    recRerenderIfActive();
    try {
      const qs = `busca=${encodeURIComponent(busca)}&modo=${encodeURIComponent(modo)}${modo === 'SG1' ? '&pai=' + encodeURIComponent(pai) : ''}`;
      const res = await recCall('REC_SB1', `/sb1?${qs}`, { busca, modo, pai });
      if (res) window.applyRecSb1Data(res);
    } catch (e) {
      recState.sb1Loading = false;
      showToast(`Erro ao pesquisar SB1: ${e.message}`);
      recRerenderIfActive();
    }
  };

  window.recSelecionarSb1 = function (codigo, descricao, trt) {
    const ctx = recState.sb1Ctx;
    recState.sb1Open = false;
    recState.sb1Ctx = null;
    if (!ctx) return;
    if (ctx.tipo === 'PA') {
      window.recAbrirProduto(codigo, descricao);
    } else if (ctx.tipo === 'DUP') {
      recState.dupDestino = codigo;
      recRerenderIfActive();
    } else if (ctx.tipo === 'COMP' && recState.etapas[ctx.idx]) {
      recState.etapas[ctx.idx].comp = codigo;
      recState.etapas[ctx.idx].compDesc = descricao || '';
      if (trt != null) recState.etapas[ctx.idx].trt = String(trt).trim();
      recRerenderIfActive();
    }
  };

  // Duplicação
  window.recAbrirDuplicar = function (origem) {
    recState.dupOpen = true;
    recState.dupOrigem = String(origem || recState.produto || '').trim();
    recState.dupDestino = '';
    recRerenderIfActive();
  };

  window.recFecharDuplicar = function () {
    recState.dupOpen = false;
    recRerenderIfActive();
  };

  window.recConfirmarDuplicacao = async function (sobrescrever) {
    const orig = String(recState.dupOrigem || '').trim();
    const destEl = document.getElementById('rec-dup-dest');
    const dest = String(destEl ? destEl.value : recState.dupDestino || '').trim();
    if (!orig || !dest) { showToast('Informe o produto de origem e o de destino.'); return; }
    if (orig === dest) { showToast('O produto de destino deve ser diferente da origem.'); return; }
    recState.dupDestino = dest;
    recState.saving = true;
    recRerenderIfActive();
    try {
      const payload = { produtoOrigem: orig, produtoDestino: dest, sobrescrever: !!sobrescrever };
      const res = await recCall('REC_DUP', '/receita_dup', payload, 'POST');
      if (res) window.applyRecDupRes(res);
    } catch (e) {
      recState.saving = false;
      showToast(`Erro ao duplicar receita: ${e.message}`);
      recRerenderIfActive();
    }
  };

  // Auditoria SZB
  window.recAbrirAuditoria = async function (prod) {
    recState.audOpen = true;
    recState.audLoading = true;
    recState.audRegistros = [];
    recRerenderIfActive();
    try {
      const p = String(prod || '').trim();
      const res = await recCall('REC_AUDITORIA', `/receita_auditoria${p ? '?produto=' + encodeURIComponent(p) : ''}`, { produto: p });
      if (res) window.applyRecAudData(res);
    } catch (e) {
      recState.audLoading = false;
      showToast(`Erro ao consultar auditoria: ${e.message}`);
      recRerenderIfActive();
    }
  };

  window.recFecharAuditoria = function () {
    recState.audOpen = false;
    recRerenderIfActive();
  };

  window.renderReceitaCockpit = function () {
    const term = recState.filtroCat.trim().toLowerCase();
    const catFiltrado = recState.receitas.filter(r => {
      if (!term) return true;
      return String(r.produto || '').toLowerCase().includes(term) ||
             String(r.descricao || '').toLowerCase().includes(term);
    });

    const optsUnid = `<option value="">--</option>` + recState.unidades.map(u =>
      `<option value="${recEsc(u.codigo)}">${recEsc(u.codigo)}</option>`
    ).join('');

    const linhasEtapas = recState.etapas.map((et, idx) => {
      const isM = et.tipo === 'M';
      const isQ = et.tipo === 'Q';
      const episHtml = REC_EPIS.map(ep => {
        const ativo = !!et[ep.id];
        return `<button type="button" title="${ep.nome}" onclick="recToggleEpi(${idx}, '${ep.id}')"
          style="width:28px; height:28px; border-radius:6px; border:1.5px solid ${ativo ? '#0072B2' : '#cbd5e1'}; background:${ativo ? '#dbeafe' : '#f8fafc'}; color:${ativo ? '#0072B2' : '#94a3b8'}; display:inline-flex; align-items:center; justify-content:center; cursor:pointer; padding:0;">${ep.svg}</button>`;
      }).join('');

      return `
        <tr style="vertical-align:top; ${isQ ? 'background:#f5f3ff;' : isM ? 'background:#f0f9ff;' : ''}">
          <td style="width:68px; text-align:center;">
            <input type="text" class="f-inp" value="${recEsc(et.ordem)}" maxlength="4"
              onchange="recSetCampo(${idx}, 'ordem', this.value)" style="width:58px; text-align:center; font-size:0.75rem; padding:4px;">
          </td>
          <td style="width:68px; text-align:center;">
            <input type="text" class="f-inp" value="${recEsc(et.seq)}" maxlength="4"
              onchange="recSetCampo(${idx}, 'seq', this.value)" style="width:58px; text-align:center; font-weight:800; font-size:0.78rem; padding:4px;">
          </td>
          <td style="width:105px;">
            <select class="f-sel" onchange="recSetCampo(${idx}, 'tipo', this.value)" style="font-size:0.76rem; padding:4px;">
              <option value="A" ${et.tipo === 'A' ? 'selected' : ''}>A — Ação</option>
              <option value="M" ${et.tipo === 'M' ? 'selected' : ''}>M — Mat. Prima</option>
              <option value="Q" ${et.tipo === 'Q' ? 'selected' : ''}>Q — CQ</option>
            </select>
          </td>
          <td style="min-width:210px;">
            <textarea class="f-txt" rows="2" placeholder="Descrição da etapa..."
              onchange="recSetCampo(${idx}, 'desc', this.value)" style="width:100%; font-size:0.78rem; min-height:48px;">${recEsc(et.desc)}</textarea>
            <input type="text" class="f-inp" value="${recEsc(et.alert)}" placeholder="Alerta (Z7_ALERT)"
              onchange="recSetCampo(${idx}, 'alert', this.value)" style="width:100%; margin-top:4px; font-size:0.72rem; padding:4px 6px; border-color:#fde68a; background:#fffbeb;">
          </td>
          <td style="min-width:190px;">
            <textarea class="f-txt" rows="2" placeholder="Atenção / observação (use [99] para kg)"
              onchange="recSetCampo(${idx}, 'aten', this.value)" style="width:100%; font-size:0.78rem; min-height:48px;">${recEsc(et.aten)}</textarea>
            ${!isQ ? `
            <div style="display:flex; gap:4px; margin-top:4px; flex-wrap:wrap;">
              <input type="text" class="f-inp" value="${recEsc(et.preparacao)}" placeholder="Prep. Vazão"
                onchange="recSetCampo(${idx}, 'preparacao', this.value)" style="flex:1; min-width:85px; font-size:0.71rem; padding:3px 5px;">
              <input type="text" class="f-inp" value="${recEsc(et.vzTotal)}" placeholder="Set/Tot"
                onchange="recSetCampo(${idx}, 'vzTotal', this.value)" style="width:62px; font-size:0.71rem; padding:3px 5px;">
              <input type="text" class="f-inp" value="${recEsc(et.vzInt)}" placeholder="Int(s)"
                onchange="recSetCampo(${idx}, 'vzInt', this.value)" style="width:46px; font-size:0.71rem; padding:3px 5px;" title="Intervalo (seg)">
              <select class="f-sel" onchange="recSetCampo(${idx}, 'vzUnid', this.value)" style="width:62px; font-size:0.71rem; padding:3px;" title="Unidade (SAH)">
                ${optsUnid.replace(`value="${recEsc(et.vzUnid)}"`, `value="${recEsc(et.vzUnid)}" selected`)}
              </select>
            </div>` : ''}
          </td>
          <td style="min-width:170px;">
            ${isM ? `
              <div style="display:flex; gap:4px; align-items:center;">
                <input type="text" class="f-inp" value="${recEsc(et.comp)}" placeholder="Cód. MP"
                  onchange="recSetCampo(${idx}, 'comp', this.value)" style="flex:1; min-width:80px; font-size:0.75rem; padding:4px;">
                <button type="button" class="btn-ghs btn-ghs-sm" onclick="recAbrirBuscaSb1('COMP', ${idx}, 'SG1')" title="Buscar na SG1 / SB1">F3</button>
              </div>
              <div style="display:flex; gap:4px; margin-top:4px;">
                <input type="text" class="f-inp" value="${recEsc(et.trt)}" maxlength="3" placeholder="TRT"
                  onchange="recSetCampo(${idx}, 'trt', this.value)" style="width:52px; text-align:center; font-size:0.74rem; padding:3px;" title="Sequência SG1 (Z7_TRT)">
                <input type="text" class="f-inp" value="${recEsc(et.perc)}" placeholder="% (ex: 100)"
                  onchange="recSetCampo(${idx}, 'perc', this.value)" style="flex:1; font-size:0.74rem; padding:3px;" title="Percentual (Z7_PERC)">
              </div>
              ${et.compDesc ? `<div style="font-size:0.68rem; color:#475569; margin-top:3px; line-height:1.2;">${recEsc(et.compDesc)}</div>` : ''}
            ` : `<span style="color:#94a3b8; font-size:0.75rem;">—</span>`}
          </td>
          <td style="width:162px; text-align:center;">
            <div style="display:flex; gap:3px; justify-content:center; flex-wrap:nowrap;">${episHtml}</div>
          </td>
          <td style="width:120px; text-align:center; white-space:nowrap;">
            <div style="display:flex; gap:3px; justify-content:center; margin-bottom:4px;">
              <button type="button" class="btn-ghs btn-ghs-sm" onclick="recMoverEtapa(${idx}, -1)" title="Subir" ${idx === 0 ? 'disabled' : ''}>↑</button>
              <button type="button" class="btn-ghs btn-ghs-sm" onclick="recMoverEtapa(${idx}, 1)" title="Descer" ${idx === recState.etapas.length - 1 ? 'disabled' : ''}>↓</button>
            </div>
            <div style="display:flex; gap:3px; justify-content:center;">
              <button type="button" class="btn-ghs btn-ghs-sm" onclick="recAdicionarEtapa(${idx})" title="Inserir abaixo">+</button>
              <button type="button" class="btn-ghs btn-ghs-sm" onclick="recDuplicarLinha(${idx})" title="Duplicar linha">⧉</button>
              <button type="button" class="btn-ghs btn-ghs-sm" style="color:#dc2626; border-color:#fecaca;" onclick="recRemoverEtapa(${idx})" title="Remover etapa">✕</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    const modalSb1 = recState.sb1Open ? `
      <div class="modal-wrap open" style="z-index:996;">
        <div class="modal-card" style="max-width:740px;">
          <div class="ghs-card-head">
            <div>
              <div class="ghs-card-title">Selecionar Produto / Componente (SB1 / SG1)</div>
              <div class="ghs-card-sub">Modo: ${recEsc(recState.sb1Modo)}${recState.sb1Modo === 'SG1' ? ` • Pai: ${recEsc(recState.produto)}` : ''}</div>
            </div>
            <button type="button" class="btn-ghs btn-ghs-sm" onclick="recFecharBuscaSb1()">Fechar</button>
          </div>
          <div class="form-pad" style="display:flex; flex-direction:column; gap:10px;">
            <div style="display:flex; gap:6px; flex-wrap:wrap;">
              ${['SG1', 'MP', 'PA_PI_BN_PD', 'ALL'].map(m =>
                `<button type="button" class="btn-ghs btn-ghs-sm ${recState.sb1Modo === m ? 'btn-ghs-primary' : ''}" onclick="recSetModoSb1('${m}')">${m === 'PA_PI_BN_PD' ? 'PA/PI/BN/PD' : m}</button>`
              ).join('')}
            </div>
            <div style="display:flex; gap:8px;">
              <input type="text" id="rec-sb1-inp" class="f-inp" placeholder="Digite código ou descrição..." value="${recEsc(recState.sb1Busca)}" onkeydown="if(event.key==='Enter'){event.preventDefault();recExecutarBuscaSb1();}">
              <button type="button" class="btn-ghs btn-ghs-primary" onclick="recExecutarBuscaSb1()">Pesquisar</button>
            </div>
            <div class="tbl-wrap" style="max-height:340px; overflow-y:auto; border:1px solid var(--border); border-radius:8px;">
              <table class="ghs-table">
                <thead>
                  <tr>
                    <th>Código</th>
                    <th>Descrição</th>
                    <th style="text-align:center;">Tipo</th>
                    ${recState.sb1Modo === 'SG1' ? '<th style="text-align:center;">TRT</th><th style="text-align:right;">Qtd G1</th>' : ''}
                    <th style="text-align:right;">Ação</th>
                  </tr>
                </thead>
                <tbody>
                  ${recState.sb1Loading ? `<tr><td colspan="6" style="text-align:center; padding:18px; color:#64748b;">Consultando SB1...</td></tr>`
                    : recState.sb1Resultados.length === 0 ? `<tr><td colspan="6" style="text-align:center; padding:18px; color:#64748b;">Nenhum produto encontrado.</td></tr>`
                    : recState.sb1Resultados.map(p => `
                      <tr>
                        <td><strong>${recEsc(p.codigo)}</strong></td>
                        <td>${recEsc(p.descricao)}</td>
                        <td style="text-align:center;">${recEsc(p.tipo)}</td>
                        ${recState.sb1Modo === 'SG1' ? `<td style="text-align:center;"><strong>${recEsc(p.trt || '')}</strong></td><td style="text-align:right;">${p.qtd != null ? Number(p.qtd).toLocaleString('pt-BR', { maximumFractionDigits: 6 }) : '—'}</td>` : ''}
                        <td style="text-align:right;">
                          <button type="button" class="btn-ghs btn-ghs-sm btn-ghs-primary" onclick="recSelecionarSb1('${recEsc(p.codigo)}', '${recEsc(p.descricao)}', '${recEsc(p.trt || '')}')">Selecionar</button>
                        </td>
                      </tr>
                    `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>` : '';

    const modalDup = recState.dupOpen ? `
      <div class="modal-wrap open" style="z-index:995;">
        <div class="modal-card" style="max-width:500px;">
          <div class="ghs-card-head">
            <div>
              <div class="ghs-card-title">Duplicar Receita (SZ7)</div>
              <div class="ghs-card-sub">Copiar todas as etapas de <strong>${recEsc(recState.dupOrigem)}</strong> para outro produto</div>
            </div>
            <button type="button" class="btn-ghs btn-ghs-sm" onclick="recFecharDuplicar()">Fechar</button>
          </div>
          <div class="form-pad" style="display:flex; flex-direction:column; gap:12px;">
            <div class="f-group">
              <label>Produto Origem</label>
              <input type="text" class="f-inp" value="${recEsc(recState.dupOrigem)}" readonly style="background:#f1f5f9; font-weight:800;">
            </div>
            <div class="f-group">
              <label>Produto Destino *</label>
              <div style="display:flex; gap:6px;">
                <input type="text" id="rec-dup-dest" class="f-inp" value="${recEsc(recState.dupDestino)}" placeholder="Ex.: 117.20.001">
                <button type="button" class="btn-ghs btn-ghs-sm" onclick="recAbrirBuscaSb1('DUP', null, 'PA_PI_BN_PD')">F3</button>
              </div>
            </div>
            <div style="display:flex; justify-content:flex-end; gap:8px; padding-top:8px; border-top:1px solid var(--border);">
              <button type="button" class="btn-ghs" onclick="recFecharDuplicar()">Cancelar</button>
              <button type="button" class="btn-ghs btn-ghs-primary" onclick="recConfirmarDuplicacao(false)" ${recState.saving ? 'disabled' : ''}>Clonar Receita</button>
            </div>
          </div>
        </div>
      </div>` : '';

    const modalAud = recState.audOpen ? `
      <div class="modal-wrap open" style="z-index:995;">
        <div class="modal-card" style="max-width:920px; width:94vw;">
          <div class="ghs-card-head">
            <div>
              <div class="ghs-card-title">Auditoria de Receitas (SZB)</div>
              <div class="ghs-card-sub">${recState.produto ? `Histórico do produto ${recEsc(recState.produto)}` : 'Últimas 200 alterações registradas'}</div>
            </div>
            <button type="button" class="btn-ghs btn-ghs-sm" onclick="recFecharAuditoria()">Fechar</button>
          </div>
          <div class="tbl-wrap" style="max-height:60vh; overflow-y:auto;">
            <table class="ghs-table">
              <thead>
                <tr>
                  <th>Data/Hora</th>
                  <th>Produto</th>
                  <th>Ação</th>
                  <th>Origem</th>
                  <th>Usuário</th>
                  <th style="text-align:center;">Etapas</th>
                  <th>Detalhes</th>
                </tr>
              </thead>
              <tbody>
                ${recState.audLoading ? `<tr><td colspan="7" style="text-align:center; padding:18px; color:#64748b;">Carregando auditoria...</td></tr>`
                  : recState.audRegistros.length === 0 ? `<tr><td colspan="7" style="text-align:center; padding:18px; color:#64748b;">Nenhum registro de auditoria encontrado na SZB.</td></tr>`
                  : recState.audRegistros.map(a => `
                    <tr>
                      <td style="white-space:nowrap;">${recEsc(a.data)} ${recEsc(a.hora)}</td>
                      <td><strong>${recEsc(a.produto)}</strong></td>
                      <td><span class="pill st-prog">${recEsc(a.acao)}</span></td>
                      <td>${recEsc(a.produtoOrigem || '—')}</td>
                      <td>${recEsc(a.usuarioNome || a.usuarioCod)}</td>
                      <td style="text-align:center;">${a.qtdEtapas}</td>
                      <td style="font-size:0.75rem;">${recEsc(a.detalhe)}</td>
                    </tr>
                  `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>` : '';

    return `
      <section class="ghs-card">
        <div class="ghs-card-head">
          <div>
            <div class="ghs-card-title">Engenharia e Manutenção de Receitas (SZ7)</div>
            <div class="ghs-card-sub">Cadastre e mantenha roteiros químicos, EPIs, vazões e vínculo SG1 (Z7_TRT). Exclusão de receitas não é permitida.</div>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
            <button type="button" class="btn-ghs btn-ghs-sm" onclick="recAbrirAuditoria('${recEsc(recState.produto)}')">Auditoria (SZB)</button>
            <button type="button" class="btn-ghs btn-ghs-sm" onclick="recToggleCatalogo()">${recState.showCat ? 'Ocultar Catálogo' : 'Mostrar Catálogo'}</button>
            <button type="button" class="btn-ghs btn-ghs-sm" onclick="initReceitaCockpit(true)">Recarregar</button>
          </div>
        </div>
        <div style="padding:14px 16px; display:flex; gap:10px; flex-wrap:wrap; align-items:flex-end; border-bottom:1px solid #e2e8f0; background:#f8fafc;">
          <div class="f-group" style="min-width:220px;">
            <label>Código do Produto (PA / PI / BN / PD)</label>
            <div style="display:flex; gap:6px;">
              <input type="text" id="rec-prod-inp" class="f-inp" value="${recEsc(recState.produto)}" placeholder="Ex.: 117.20.001" onkeydown="if(event.key==='Enter'){recAbrirProduto(this.value,'');}">
              <button type="button" class="btn-ghs btn-ghs-sm" onclick="recAbrirBuscaSb1('PA', null, 'PA_PI_BN_PD')">F3</button>
            </div>
          </div>
          <button type="button" class="btn-ghs btn-ghs-primary" onclick="recAbrirProduto(document.getElementById('rec-prod-inp').value, '')">Abrir / Cadastrar</button>
          ${recState.produto ? `
            <button type="button" class="btn-ghs" onclick="recAbrirDuplicar('${recEsc(recState.produto)}')">Duplicar para...</button>
          ` : ''}
        </div>
      </section>

      ${recState.showCat ? `
      <section class="ghs-card">
        <div class="ghs-card-head">
          <div>
            <div class="ghs-card-title">Receitas Cadastradas (${catFiltrado.length})</div>
            <div class="ghs-card-sub">Clique em um produto para abrir e realizar manutenção</div>
          </div>
          <input type="text" id="rec-cat-search" class="f-inp" placeholder="Filtrar código ou descrição..." value="${recEsc(recState.filtroCat)}" oninput="recFiltrarCatalogo(this.value)" style="width:260px;">
        </div>
        <div class="tbl-wrap" style="max-height:240px; overflow-y:auto;">
          <table class="ghs-table">
            <thead>
              <tr>
                <th>Produto</th>
                <th>Descrição (SB1)</th>
                <th style="text-align:center;">Etapas</th>
                <th style="text-align:right;">Ações</th>
              </tr>
            </thead>
            <tbody>
              ${catFiltrado.length === 0 ? `
                <tr><td colspan="4" style="text-align:center; color:#64748b; padding:18px;">${recState.loading ? 'Carregando receitas do Protheus...' : 'Nenhuma receita encontrada na SZ7.'}</td></tr>
              ` : catFiltrado.map(r => `
                <tr style="${r.produto === recState.produto ? 'background:#eff6ff;' : ''}">
                  <td><strong>${recEsc(r.produto)}</strong></td>
                  <td>${recEsc(r.descricao)}</td>
                  <td style="text-align:center;"><span class="pill st-conc">${r.qtdEtapas}</span></td>
                  <td style="text-align:right; white-space:nowrap;">
                    <button type="button" class="btn-ghs btn-ghs-sm btn-ghs-primary" onclick="recAbrirProduto('${recEsc(r.produto)}', '${recEsc(r.descricao)}')">Manutenção</button>
                    <button type="button" class="btn-ghs btn-ghs-sm" onclick="recAbrirDuplicar('${recEsc(r.produto)}')">Duplicar</button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </section>` : ''}

      ${recState.produto ? `
      <section class="ghs-card">
        <div class="ghs-card-head">
          <div>
            <div class="ghs-card-title">Receita: ${recEsc(recState.produto)} ${recState.produtoDesc ? `— ${recEsc(recState.produtoDesc)}` : ''}</div>
            <div class="ghs-card-sub">${recState.etapas.length} etapa(s) • Tabela SZ7</div>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
            <button type="button" class="btn-ghs btn-ghs-sm" onclick="recAdicionarEtapa()">+ Adicionar Etapa</button>
            <button type="button" class="btn-ghs btn-ghs-primary" onclick="recSalvar()" ${recState.saving ? 'disabled' : ''}>${recState.saving ? 'Salvando...' : 'Salvar na SZ7'}</button>
          </div>
        </div>
        <div style="padding:10px 16px; display:flex; gap:18px; align-items:center; flex-wrap:wrap; border-bottom:1px solid #e2e8f0; background:#f8fafc;">
          <label style="display:inline-flex; align-items:center; gap:6px; font-size:0.80rem; font-weight:700; color:#334155; cursor:pointer;">
            <input type="checkbox" ${recState.reterPD === 'S' ? 'checked' : ''} onchange="recState.reterPD = this.checked ? 'S' : 'N';">
            Reter PD (Z7_RETPD)
          </label>
          <div style="display:inline-flex; align-items:center; gap:6px; font-size:0.80rem; font-weight:700; color:#334155;">
            <span>Tempo Médio (min):</span>
            <input type="number" class="f-inp" min="0" step="1" value="${recEsc(recState.tempoMedio)}" onchange="recState.tempoMedio = Number(this.value || 0);" style="width:84px; padding:4px 8px;">
          </div>
        </div>
        <div class="tbl-wrap" style="overflow-x:auto;">
          <table class="ghs-table">
            <thead>
              <tr>
                <th style="width:68px; text-align:center;">Ordem</th>
                <th style="width:68px; text-align:center;">Seq.</th>
                <th style="width:105px;">Tipo</th>
                <th>Descrição / Alerta</th>
                <th>Atenção / Vazão</th>
                <th>MP / TRT / %</th>
                <th style="width:162px; text-align:center;">EPIs (Z7_EP1–5)</th>
                <th style="width:120px; text-align:center;">Ações</th>
              </tr>
            </thead>
            <tbody>${linhasEtapas}</tbody>
          </table>
        </div>
      </section>` : `
      <section class="ghs-card">
        <div style="padding:32px; text-align:center; color:#64748b;">
          <div style="font-size:0.95rem; font-weight:800; color:#334155; margin-bottom:4px;">Informe um produto acima (ou use F3) ou clique em "Manutenção" no catálogo</div>
          <div style="font-size:0.82rem;">Você pode cadastrar novas receitas, editar etapas, vincular componentes SG1 (Z7_TRT), configurar EPIs/vazões, duplicar e consultar auditoria.</div>
        </div>
      </section>`}
      ${modalSb1}
      ${modalDup}
      ${modalAud}
    `;
  };
})();
