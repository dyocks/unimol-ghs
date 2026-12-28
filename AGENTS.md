# AGENTS.md — unimol-ghs (Front-end TWebEngine)

Front-end estático do Portal PCP Químico, aberto dentro do Protheus via
**TWebEngine** (`U_APONTEQUIM`) e publicado no GitHub Pages.

- Remote: `https://github.com/dyocks/unimol-ghs.git`
- Branch atual: `primeiro`
- Publicação: `https://dyocks.github.io/unimol-ghs/`
- API: serviços REST `WSPCPQUIM` e `WSCHKREAT` (produção)

## Páginas

| Arquivo | Tela |
| --- | --- |
| `index.html` | Mosaico GHS (menu inicial) |
| `pa1.html` | Apontamento da Ordem de Produção (pesagem, receita, vazões) |
| `comigo.html` | Minhas Ordens |
| `historico.html` | Histórico de Ordens Concluídas |
| `cq.html` | Painel de Controle de Qualidade (Módulo 25 / `SZ9`) |
| `receita.html` | Engenharia e Manutenção de Receitas (`SZ7`) |
| `checklist.html` | Cadastro/Manutenção de Checklist de Reatores (`SZ3`, também embutido no Cockpit via `?embed=1`) |
| `programacao_reatores.html` | Cockpit PCP Químico (`U_PCPREAT`, módulos em `cockpit/*.js`) |
| `busca_produto_pv.html` | Busca de Produtos — Pedido de Venda (F3) |
| `sa1.html` | Consulta/cadastro auxiliar |

Compartilhados: `style-base.css` e `twebchannel.js`. Imagens em `img/`.

## Convenções

- HTML5/CSS/JS **vanilla**, sem build e sem dependências pesadas; cada tela deve
  funcionar dentro do TWebEngine.
- Autenticação via header `Authorization`, com sessão em `sessionStorage`.
  **Nunca** versionar credenciais.
- Ao consumir REST, tratar explicitamente erro de rede, timeout e CORS.
- Decodificação de resposta resiliente: UTF-8 com fallback `windows-1252`.
- Manter o padrão de 6 casas decimais em quantidades/pesos e o suporte a
  `Z7_TRT` (sequência SG1) nas telas de receita/apontamento.
- Textos de interface em pt-BR.

## Estado atual (28/12/2026)

Evoluções recentes do Cockpit MRP (detalhes em `dev/agents/207-CockpitMRP-ChecklistReceitaNovaOP.md`):

- **Checklist e Receita do GHS no menu MRP:** `checklist.html?embed=1` e `receita.html?embed=1` via `iframe` com ponte `postMessage` ↔ `TWebChannel`, recolhimento automático da sidebar para 72px e correção de mojibake UTF-8/Windows-1252.
- **Botão `+ Nova OP` na Grade Op's:** modal com busca F3 (`SB1`) que aciona `CRIAR_OP` (`U_PcpRCriOp`) gerando OP mãe, OPs filhas, reservas `SC0` e solicitações WMS → `44`.
- **Popup de Reservas & Empenhos:** clique na coluna `RESERVA / EMP.` da Grade Op's abre o mesmo `renderResDetailPanel()` de `cockpit/mrp_reservas.js`.
- **Almoxarifado `03`:** incluído em `cockpit/mrp_reservas.js` e `cockpit/mrp_doca.js` junto com `02`, `04` e `10`.
- **Feedback de encerramento:** `cockpit/core.js` exibe em toast a quantidade de reservas `SC0` estornadas ao encerrar a OP.

## Antes de alterar

1. Rode `git status` e preserve o trabalho em andamento.
2. Valide as chamadas REST contra os endpoints de produção apenas com dados de
   teste/amostra; não dispare movimentações reais.
3. Lembre que o HTML é consumido dentro do Protheus: evite APIs de navegador que
   o TWebEngine não suporte.
