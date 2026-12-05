# Contexto e Padrões do Projeto

## TOTVS Protheus (AdvPL / TLPP)
- Versão alvo: Protheus 12.1.x.
- Consultas SQL: priorize `TcGenQry` ou `FWPreparedStatement` com sintaxe compatível com Oracle e PostgreSQL (evite funções exclusivas de SQL Server como `TOP` ou `ISNULL`; prefira `COALESCE` e paginação/filtros portáveis).
- Atualizações diretas em banco via `TCSQLExec` exigem validação de retorno e tratamento explícito de erro (`TCSQLError()`).
- Integrações REST: mantenha logs claros, tratamento de JSON com `JsonObject()` e códigos HTTP coerentes.
- Compilação: não tente compilar fontes pelo terminal; a autenticação no AppServer e o build no RPO são feitos manualmente via extensão TDS-VSCode.

## Front-end Web (TWebEngine / PO-UI / HTML-JS)
- Ao criar telas para `TWebEngine`, mantenha HTML/CSS/JS autocontidos ou com dependências mínimas compatíveis com o componente embutido.
- Consuma APIs REST do Protheus tratando erros de rede, timeout e CORS explicitamente.

## Python e Pipelines de Dados
- Prefira `pathlib`, `pandas`, `openpyxl` e `xml.etree.ElementTree` com encoding `utf-8`.
- Nunca processe diretórios reais de XMLs ou planilhas de produção sem receber um arquivo de amostra anonimizado primeiro.
