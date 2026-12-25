# vendas-nodo

Site com servidor e banco de dados pelo [Nodo](https://nodo.app) - *server for life*.

## Rodar no seu computador

```
nodo iniciar .
```

Abra http://localhost:7070. O painel de dados fica em `/admin` e o guia de integração em `/guia`.

## Publicar

- **Código e deploy:** `git push` envia o site. Para atualizar o servidor depois de um push: `nodo implantar` (ou `POST /api/_deploy` com o cabeçalho `X-Nodo-Key`).
- **Servidor na internet (HTTPS):** Tailscale Funnel.
- **Site na Vercel:** a Vercel publica a cada push; o site fala com o Nodo pelo endereço acima.

## GitHub Pages

Cada envio publica os arquivos do site. Uma vez, em **Settings > Pages**, escolha **Source: GitHub Actions**. O GitHub mostra so a parte estatica: o servidor e o banco de dados continuam no computador com o Nodo ligado.

## Segurança

- `nodo.conf` (chave de administrador) e `nodo-dados/` **nunca** vão para o Git: já estão no `.gitignore`.
- Nunca coloque a chave no código do site.
- Antes de publicar: `nodo verificar`.
