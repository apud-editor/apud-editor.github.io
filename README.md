# Site do Apud Editor

A página em <https://apud-editor.github.io/>. O programa mora em
[apud-editor/apud](https://github.com/apud-editor/apud).

É uma página só, sem montagem: o GitHub Pages publica os arquivos da raiz do
`main` como estão.

## Refazer as fotos

As fotos são do programa de verdade. Numa cópia do programa já com `npm ci`:

```sh
cd ferramentas
npm ci
npm run fotos -- ../../apud     # as cinco fotos
npm run compartilhar            # a imagem que aparece ao compartilhar o link
```

O trabalho que aparece nelas está em `ferramentas/trabalho-do-exemplo.mjs`.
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
