// Traz a marca do Apud Editor para o site: o logo, o ícone e a palavra da barra (imagens/), a colmeia das duas páginas em que
// ela aparece (index.html e editor/index.html) e o movimento do mel (fim do estilo.css). A marca do PDF Reader não passa por aqui.
//   npm run marca -- <pasta do programa, já com npm ci>
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

if (!process.argv[2]) throw new Error("Diga a pasta do programa: npm run marca -- ../../apud");
const programa = resolve(process.argv[2]);
const { build } = createRequire(join(programa, "package.json"))("esbuild");
const codigo = await build({ stdin: { contents: 'export * from "./desenho"; export * from "./mel";', resolveDir: join(programa, "src/marca") }, bundle: true, format: "esm", write: false });
const { LINHAS_DO_FAVO, ABELHA, LETRAS_DO_NOME, LETRAS_DE_EDITOR, PE_DE_EDITOR, LOGO_HORIZONTAL, melEntrando, gota } = await import("data:text/javascript;base64," + Buffer.from(codigo.outputFiles[0].text).toString("base64"));
const site = (nome) => fileURLToPath(new URL("../" + nome, import.meta.url));
const MEL = "#ffb113", TINTA = "#271602", CLARO = "#ffe9bd", EDITOR = "#6b5a48";
const inteiro = (d) => d.replace(/-?\d+\.\d+/g, (n) => Math.round(Number(n)));

const { caixa, favo, nome } = LOGO_HORIZONTAL;
const bolinha = (cor) => `<circle cx="${ABELHA.cx}" cy="${ABELHA.cy}" r="${ABELHA.r}" fill="${cor}"/>`;
writeFileSync(site("imagens/logo.svg"), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${caixa.x} ${caixa.y} ${caixa.largura} ${PE_DE_EDITOR - caixa.y}" width="${caixa.largura}" height="${PE_DE_EDITOR - caixa.y}"><g transform="${favo}">${LINHAS_DO_FAVO.map((d) => `<path d="${d}" fill="${MEL}"/>`).join("")}${bolinha(TINTA)}</g><path transform="${nome}" d="${LETRAS_DO_NOME}" fill="${TINTA}"/><path d="${LETRAS_DE_EDITOR}" fill="${EDITOR}"/></svg>\n`);
writeFileSync(site("imagens/icone-editor.svg"), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-8 -668 853 810"><g transform="${favo}">${LINHAS_DO_FAVO.map((d) => `<path d="${d}" fill="${MEL}"/>`).join("")}${bolinha(TINTA)}</g></svg>\n`);
writeFileSync(site("imagens/apud.svg"), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="1090 -723 2434 938" width="2434" height="938"><path transform="${nome}" d="${LETRAS_DO_NOME}" fill="${TINTA}"/></svg>\n`);

// Os favos claros são inteiros: a 2ª, a 3ª e a 4ª linhas deles não abrem espaço para o mel. Só o último favo pinga.
const INTEIRAS = [
  "M241 359C421 359 602 359 782 359C797 359 811 367 819 380C830 400 842 420 853 440C862 456 851 476 832 476C618 476 404 476 191 476C172 476 161 456 170 440C181 420 193 400 204 380C212 367 226 359 241 359Z",
  "M191 539C404 539 618 539 832 539C851 539 862 559 853 575C842 594 831 613 820 632C812 647 795 656 778 656C600 656 423 656 245 656C228 656 211 647 202 632C192 613 181 594 170 575C161 559 172 539 191 539Z",
  "M296 720C440 720 583 720 727 720C746 720 757 739 748 755C739 771 730 786 721 802C709 823 686 837 661 837C561 837 462 837 362 837C337 837 314 823 302 802C293 786 284 771 275 755C266 739 277 720 296 720Z",
];
const linhas = [inteiro(LINHAS_DO_FAVO[0]), ...INTEIRAS].map((d, i) => `<path id="l${i}" d="${d}"/>`).join("");
const partidas = [2, 3].map((i) => `<path id="m${i}" d="${inteiro(LINHAS_DO_FAVO[i])}"/>`).join("");
const claros = [[991, -351], [2245, -351], [364, 11, "larga"], [1618, 11], [991, 373], [2245, 373], [1618, 735, "troca"], [2245, 1097]];
const grupo = (x, y, classe, i, cor) => `<g${classe ? ` class="${classe}"` : ""} style="--d:${(i * 0.2).toFixed(1)}s" transform="translate(${x} ${y}) scale(0.905)" fill="${cor}">`;
const colmeia = `<div class="colmeia" aria-hidden="true"><svg viewBox="0 0 2700 2300" preserveAspectRatio="xMaxYMin slice"><defs>${linhas}${partidas}</defs>
${claros.map(([x, y, classe], i) => `${grupo(x, y, classe, i, CLARO)}<use href="#l0"/><use href="#l1"/><use href="#l2"/><use href="#l3"/></g>`).join("\n")}
${grupo(1618, 1459, "acesa", claros.length, MEL)}<use href="#l0"/><path class="pingo" d="${inteiro(LINHAS_DO_FAVO[1])}"/><use href="#m2"/><use href="#m3"/>${bolinha(TINTA)}</g>
</svg></div>`;
// Na entrada, a colmeia é menor e mora no canto do painel do Editor.
const pequeno = (x, y, i, cor, miolo, classe = "") => `<g transform="translate(${x} ${y}) scale(.16)"><g${classe} style="--d:${(i * 0.12).toFixed(2)}s" fill="${cor}">${miolo}</g></g>`;
const poucos = [[579, -104], [468, -168], [468, -40], [579, 24], [357, -104], [579, 152]];
const naEntrada = `<div class="colmeia"><svg viewBox="0 0 640 340" aria-hidden="true"><defs>${linhas}${partidas}</defs>${poucos.map(([x, y], i) => pequeno(x, y, i, CLARO, '<use href="#l0"/><use href="#l1"/><use href="#l2"/><use href="#l3"/>')).join("")}${pequeno(468, 88, poucos.length, MEL, `<use href="#l0"/><path class="pingo" d="${inteiro(LINHAS_DO_FAVO[1])}"/><use href="#m2"/><use href="#m3"/>${bolinha(TINTA)}`, ' class="acesa"')}</svg></div>`;
for (const [arquivo, desenho] of [["editor/index.html", colmeia], ["index.html", naEntrada]])
  writeFileSync(site(arquivo), readFileSync(site(arquivo), "utf8").replace(/<div class="colmeia"[\s\S]*?<\/svg><\/div>/, () => desenho));

const PASSOS = 14;
const mel = Array.from({ length: PASSOS }, (_, i) => `${+((i * 100) / PASSOS).toFixed(3)}%{d:path("${inteiro(melEntrando(i / PASSOS))}")}`);
const mistura = (cor) => (cor <= 0 ? "var(--mel)" : cor >= 1 ? "var(--tinta)" : `rgb(${[1, 3, 5].map((p) => { const [a, b] = [MEL, TINTA].map((c) => parseInt(c.slice(p, p + 2), 16)); return Math.round(a + (b - a) * cor); })})`);
const queda = [0, 8, 16, 24, 32, 38, 42, 47, 52, 58, 64, 72, 82, 100].map((p) => { const { dy, sx, sy, cor } = gota(p / 100); return `${p}%{fill:${mistura(cor)};transform:translateY(${+dy.toFixed(1)}px) scale(${+sx.toFixed(3)},${+sy.toFixed(3)})}`; });
const movimento = `@media (prefers-reduced-motion:no-preference){
.colmeia use{animation:escreve .42s cubic-bezier(.2,.8,.2,1) var(--d) backwards}
.colmeia use:nth-of-type(2){animation-delay:calc(var(--d) + .13s)}
.colmeia use:nth-of-type(3){animation-delay:calc(var(--d) + .26s)}
.colmeia use:nth-of-type(4){animation-delay:calc(var(--d) + .39s)}
.acesa use:nth-of-type(2){animation-delay:calc(var(--d) + .26s)}
.acesa use:nth-of-type(3){animation-delay:calc(var(--d) + .39s)}
.pingo{animation:escreve .42s cubic-bezier(.2,.8,.2,1) calc(var(--d) + .13s) backwards,entra 1.03s linear calc(var(--d) + .8s) backwards}
.acesa circle{transform-box:fill-box;transform-origin:center;animation:surge .01s linear calc(var(--d) + 1.81s) backwards,gota .97s linear calc(var(--d) + 1.81s) backwards}
}
@keyframes escreve{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0)}}
@keyframes surge{from{opacity:0}to{opacity:0}}
@keyframes entra{
${mel.join("\n")}
}
@keyframes gota{
${queda.join("\n")}
}
`;
const estilo = readFileSync(site("estilo.css"), "utf8");
writeFileSync(site("estilo.css"), estilo.replace(/@media \(prefers-reduced-motion:no-preference\)[\s\S]*$/, () => movimento));
console.log("imagens/logo.svg, icone-editor.svg e apud.svg, index.html, editor/index.html e estilo.css");
