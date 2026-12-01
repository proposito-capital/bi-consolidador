# B.I. Consolidador — Propósito Capital

Painel de posições e alocações das carteiras administradas. Roda no navegador e é publicado como um único arquivo HTML.

Site: https://proposito-capital.github.io/bi-consolidador/

**Este repositório contém só o código.** Extratos, cadastro de clientes e histórico ficam no computador e no navegador de cada pessoa: nada disso é enviado para o site ou para este repositório. Nunca colocar aqui dados de clientes (nomes, contas, extratos), nem em testes ou exemplos.

## Desenvolvimento

- Código em `src/` (Vite + TypeScript), testes em `tests/` (Vitest).
- `npm ci` → `npm test` → `npm run build` (gera `dist/index.html`).
- A cada push na `main`, o GitHub Actions roda os testes, monta o site e publica no GitHub Pages.
