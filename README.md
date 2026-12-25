# Site do Apud Editor e do Apud PDF Reader

O site em <https://apud-editor.github.io/>. Os programas moram em
[apud-editor/apud](https://github.com/apud-editor/apud) e
[apud-editor/apud-pdf-reader](https://github.com/apud-editor/apud-pdf-reader).

São três páginas, sem montagem: o GitHub Pages publica os arquivos da raiz do
`main` como estão.

| Arquivo | O que é |
|---|---|
| `index.html` | A entrada, com os dois programas |
| `editor/index.html` e `pdf-reader/index.html` | A página de cada um |
| `estilo.css` | O que nasceu com a página do Editor e vale para as três; o fim dele é escrito pelo roteiro da marca |
| `programas.css` | A barra do alto, a entrada, as dúvidas, a ajuda para instalar e a página do PDF Reader |
| `site.js` | A troca das fotos, a ajuda que abre ao baixar e o "Enviar o link" do celular |

A barra, as dúvidas, os passos para instalar e o rodapé se repetem nas três
páginas: mudou numa, mude nas outras.

## Refazer a marca e as fotos

As fotos são do programa de verdade. Numa cópia do programa já com `npm ci`:

```sh
cd ferramentas
npm ci
npm run marca -- ../../apud            # o logo, a colmeia e o movimento do mel
npm run fotos -- ../../apud            # a lista do "@"
npm run fotos-anotar -- ../../apud     # as duas das anotações
npm run fotos-funcoes -- ../../apud    # a tela do alto e os quatro cartões
npm run compartilhar                   # as imagens que aparecem ao compartilhar o link de cada página
```

As do PDF Reader (`imagens/leitor/`) saem de uma cópia dele já com `npm ci`, com
os PDFs inventados que ele traz em `testes/pdfs`:

```sh
npm run fotos-leitor -- ../../apud-pdf-reader                  # todas
npm run fotos-leitor -- ../../apud-pdf-reader anotar entrada   # só estas
```

O trabalho que aparece nas do Editor está em `ferramentas/trabalho-do-exemplo.mjs`.
Olhe cada foto antes de publicar.

## Conferir

```sh
cd ferramentas
npm run conferir                                      # os arquivos desta pasta
npm run conferir -- https://apud-editor.github.io/    # o site no ar
```

A conferência também roda sozinha em todo pull request.

Se o navegador do Playwright não estiver instalado, rode
`npx playwright install chromium`, ou aponte a variável `CHROME` para um Chrome.
