// Refaz as imagens que aparecem ao compartilhar o link de cada página (1200 × 630): o alto dela, sem os botões.
//   npm run compartilhar
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { servir } from "./servidor.mjs";

const PAGINAS = { "": "compartilhar.png", "editor/": "compartilhar-editor.png", "pdf-reader/": "compartilhar-pdf-reader.png" };
const site = await servir();
const navegador = await chromium.launch({ executablePath: process.env.CHROME || undefined });
try {
  for (const [pagina, imagem] of Object.entries(PAGINAS)) {
    const tela = await navegador.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: "reduce" });
    await tela.goto(site.endereco + pagina);
    await tela.addStyleTag({ content: ".barra,.acao,.escolha,.mel{display:none!important}body{height:630px;overflow:hidden}.miolo{padding-inline:64px}.abertura .logo{margin-bottom:14px}.comparar{padding-block:112px 0}.paginas{padding-block:0}.amostra{margin-top:16px}" });
    await tela.evaluate(() => document.fonts.ready);
    await tela.screenshot({ path: fileURLToPath(new URL(`../imagens/${imagem}`, import.meta.url)) });
    await tela.close();
    console.log(`imagens/${imagem}`);
  }
} finally {
  await navegador.close();
  site.desligar();
}
