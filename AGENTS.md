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
| `checklist.html` | Cadastro/Manutenção de Checklist de Reatores (`SZ3`) |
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

## Estado atual (07/12/2026)

Commits recentes:

- `Definir Puxada a Vacuo como modo padrao ao abrir modal`
- `Chave seletora Pesagem Gradual e Puxada a Vacuo em pa1.html`
- `Puxada com 6 casas decimais e fallback de kgBaseZ6`
- `Suporte a Seq. SG1 (Z7_TRT) em receita.html e 6 casas decimais em pa1.html`

## Antes de alterar

1. Rode `git status` e preserve o trabalho em andamento.
2. Valide as chamadas REST contra os endpoints de produção apenas com dados de
   teste/amostra; não dispare movimentações reais.
3. Lembre que o HTML é consumido dentro do Protheus: evite APIs de navegador que
   o TWebEngine não suporte.
