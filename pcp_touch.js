/**
 * pcp_touch.js — Melhorias de usabilidade para Totens / Tablets Touch (Android)
 *
 * ZERO impacto visual ou comportamental para quem usa PC (mouse/teclado):
 * todas as regras de tamanho e espaçamento ficam dentro de @media (pointer: coarse).
 */
(function () {
  'use strict';

  // 1. Injeta CSS exclusivo para dispositivos touch (@media (pointer: coarse))
  if (!document.getElementById('pcp-touch-style')) {
    const style = document.createElement('style');
    style.id = 'pcp-touch-style';
    style.textContent = `
      @media (pointer: coarse) {
        /* Evita atraso de clique e zoom acidental por duplo toque */
        button, a, input, select, textarea, .tab-btn, .kpi-card, .btn-toggle, .nav-item {
          touch-action: manipulation;
        }

        /* Botões e áreas de toque maiores para uso com luva */
        button,
        .btn-action-tablet,
        .btn-assumir,
        .btn-ciente,
        .btn-toggle,
        .btn-mini-cq,
        .btn-refresh,
        .tab-btn {
          min-height: 46px !important;
          padding-left: 16px !important;
          padding-right: 16px !important;
          font-size: 0.92rem !important;
        }

        /* Botões de remover linha/fechar modal com alvo de toque seguro */
        button[title="Remover puxada"],
        .fechamento-head button {
          min-width: 42px !important;
          min-height: 42px !important;
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }

        /* Inputs e selects: min-height 44px e font-size 16px (evita zoom do Android) */
        input[type="text"],
        input[type="number"],
        input[type="password"],
        input[type="date"],
        input[type="time"],
        input[type="search"],
        select,
        textarea,
        .tablet-input {
          min-height: 44px !important;
          font-size: 16px !important;
        }

        /* Remove setinhas minúsculas de inputs numéricos em touch */
        input[type="number"]::-webkit-outer-spin-button,
        input[type="number"]::-webkit-inner-spin-button {
          -webkit-appearance: none !important;
          margin: 0 !important;
        }
        input[type="number"] {
          -moz-appearance: textfield !important;
        }

        /* Checkboxes maiores para facilitar toque */
        input[type="checkbox"] {
          width: 24px !important;
          height: 24px !important;
        }

        /* Melhor legibilidade em pé (1–1,5m de distância) */
        .badge-status,
        .tab-pill,
        .status-badge {
          font-size: 0.80rem !important;
          padding: 4px 10px !important;
        }

        /* Rolagem suave em tabelas e modais */
        .table-card,
        .tbl-wrap,
        .fechamento-body,
        #puxListaContainer {
          -webkit-overflow-scrolling: touch;
        }
      }
    `;
    document.head.appendChild(style);
  }

  // 2. Aplica inputmode="decimal" nos inputs numéricos (inclui elementos dinâmicos)
  function aplicarInputMode(root) {
    if (!root || !root.querySelectorAll) return;
    root.querySelectorAll('input[type="number"]:not([inputmode])').forEach(inp => {
      inp.setAttribute('inputmode', 'decimal');
      inp.setAttribute('autocomplete', 'off');
    });
  }

  // 3. Trava rápida contra toque duplo acidental em botões críticos
  function instalarTravaDuploClique() {
    document.addEventListener('click', (ev) => {
      const btn = ev.target && ev.target.closest ? ev.target.closest('button') : null;
      if (!btn || btn.disabled) return;
      const oc = btn.getAttribute('onclick') || '';
      const isCritico = /finalizarPesagem|finalizarChecklist|salvarDadosPuxada|enviarSolicitacaoMP|confirmarAssumir|tomarDeVoltaOP|confirmarFechamento/i.test(oc);
      if (!isCritico) return;
      if (btn.dataset.touchBusy === '1') {
        ev.preventDefault();
        ev.stopPropagation();
        return;
      }
      btn.dataset.touchBusy = '1';
      setTimeout(() => { delete btn.dataset.touchBusy; }, 900);
    }, true);
  }

  // 4. Screen Wake Lock (mantém a tela do totem ligada durante o uso no Android)
  let wakeLockRef = null;
  async function ativarWakeLock() {
    if (!('wakeLock' in navigator)) return;
    const isTouch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    if (!isTouch) return;
    try {
      if (document.visibilityState === 'visible') {
        wakeLockRef = await navigator.wakeLock.request('screen');
        wakeLockRef.addEventListener('release', () => { wakeLockRef = null; });
      }
    } catch (e) {
      // Silencioso: navegador ou bateria pode bloquear wakeLock
    }
  }

  function init() {
    aplicarInputMode(document);
    instalarTravaDuploClique();

    if (typeof MutationObserver !== 'undefined' && document.body) {
      const obs = new MutationObserver((muts) => {
        for (const m of muts) {
          for (const n of m.addedNodes) {
            if (n && n.nodeType === 1) {
              if (n.matches && n.matches('input[type="number"]:not([inputmode])')) {
                n.setAttribute('inputmode', 'decimal');
                n.setAttribute('autocomplete', 'off');
              } else {
                aplicarInputMode(n);
              }
            }
          }
        }
      });
      obs.observe(document.body, { childList: true, subtree: true });
    }

    ativarWakeLock();
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && !wakeLockRef) {
        ativarWakeLock();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
