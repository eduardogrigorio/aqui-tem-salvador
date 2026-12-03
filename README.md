# Aqui Tem Salvador

Buscador de profissionais por categoria e especialidade, publicado no GitHub Pages.

## Como funciona
O site lê a aba `Contatos` da planilha Google direto no navegador. Nenhum contato é gravado neste repositório.

- Colunas esperadas: `Categoria`, `Função`, `Nome`, `Telefone`, `Observação`.
- A planilha precisa estar como "qualquer pessoa com o link pode ler".
- Alterou a planilha? Basta recarregar o site.
- Para usar outra planilha, altere `PLANILHA_ID` e `ABA` em `app.js`.

## Privacidade
Os contatos ficam visíveis para qualquer visitante, assim como a coluna `Observação`.
Publique apenas dados de quem autorizou a divulgação (LGPD) e atenda pedidos de remoção.

## Arquivos
- `index.html`, `style.css`, `app.js`, `logo.svg` — busca de profissionais
- `cadastro.html`, `cadastro.js` — cadastro de profissional (passa por aprovação antes de aparecer)
- `privacidade.html`, `termos.html` — páginas legais
- `config.js` — URL do script de cadastro/cliques e contatos oficiais
- `fontes/` — fontes Manrope e Sora (licença SIL OFL)
- `og-image.png`, `sitemap.xml`, `robots.txt` — prévia de link e indexação
