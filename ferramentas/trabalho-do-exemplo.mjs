// O trabalho que aparece nas fotos. Autores, obras e editora são inventados,
// com nomes comuns e cidades reais. Nunca use uma obra de verdade.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const NOME = "A conversa na sala de espera";

const livro = (id, autores, titulo, cidade, ano, subtitulo) => ({
  id, tipo: "livro", autores, titulo, ...(subtitulo && { subtitulo }),
  data: { ano }, cidade, editora: "Novo Caderno",
});
const p = (sobrenome, prenomes) => ({ sobrenome, prenomes });

const referencias = [
  livro("martins", [p("Martins", "Helena")], "A cadeira ao lado", "São Paulo", 2021, "histórias de quem espera"),
  livro("almeida", [p("Almeida", "Bruno"), p("Ferreira", "Camila"), p("Santos", "Rafael")], "Conversas de sala de espera", "Curitiba", 2018),
  livro("oliveira", [p("Oliveira", "Marcos")], "O tempo de quem espera", "Belo Horizonte", 2020),
  livro("barros", [p("Barros", "Luciana")], "O silêncio na conversa", "Porto Alegre", 2022),
  {
    id: "pereira", tipo: "artigo", autores: [p("Pereira", "André"), p("Gomes", "Júlia")],
    titulo: "A conversa em grupos pequenos", data: { ano: 2023 }, paginas: "1-15",
    publicacao: { titulo: "Cadernos de Convivência", cidade: "Florianópolis", volume: "10", numero: "2" },
  },
];

const t = (texto) => ({ texto });
const obra = (referencia, pagina) => ({ referencia, ...(pagina && { localizador: { tipo: "pagina", valor: pagina } }) });
const cita = (referencia, pagina) => ({ citacao: { tipo: "parenteses", obras: [obra(referencia, pagina)] } });
const naFrase = (referencia) => ({ citacao: { tipo: "narrativa", obra: obra(referencia) } });
const par = (...trechos) => ({ tipo: "paragrafo", trechos });
const titulo = (nivel, texto) => ({ tipo: "titulo", nivel, trechos: [t(texto)] });
const item = (texto, subitens) => ({ trechos: [t(texto)], ...(subitens && { subitens }) });
const quebra = { tipo: "quebra" };
const dado = (campo, faixa) => ({ tipo: "dado", campo, faixa });

const blocos = [
  { tipo: "capa", linhas: [dado("instituicao", "topo"), dado("autores", "topo"), dado("titulo", "meio"), dado("subtitulo", "meio"), dado("cidade", "pe"), dado("ano", "pe")] },
  quebra,
  { tipo: "folhaDeRosto", linhas: [dado("autores", "topo"), dado("titulo", "topo"), dado("subtitulo", "topo"), dado("natureza", "meio"), dado("orientador", "meio"), dado("cidade", "pe"), dado("ano", "pe")] },
  quebra,
  { tipo: "resumo", idioma: "pt-BR", trechos: [t("Este trabalho acompanha as conversas de uma sala de espera.")], palavrasChave: ["conversa", "espera"] },
  quebra,
  { tipo: "sumario" },
  quebra,
  { tipo: "titulo", nivel: 1, repetido: true },
  titulo(1, "Introdução"),
  par(t("A sala de espera também é um lugar de encontro "), cita("martins", "15"), t(". Segundo "), naFrase("almeida"), t(", a conversa começa antes de alguém ser chamado. Quem espera observa, escuta e, aos poucos, conta a própria história "), cita("oliveira"), t(".")),
  par(t("Conversar pede tempo. Para "), naFrase("pereira"), t(", o assunto cresce quando ninguém tem pressa, e o silêncio também faz parte dele "), cita("barros", "12"), t(".")),
  { tipo: "citacaoLonga", paragrafos: [[t("Esperar não é um tempo vazio: é um tempo dividido com quem está na cadeira ao lado. Cada pessoa que chega muda um pouco a conversa, e quem sai leva uma história que não tinha quando entrou, mesmo que nunca volte a contá-la "), cita("martins", "47"), t(".")]] },
  par(t("Este trabalho está dividido em três partes:")),
  { tipo: "lista", sequencia: false, itens: [
    item("a chegada e as primeiras palavras;"),
    item("a conversa, que se divide em:", [item("o assunto;"), item("o silêncio;")]),
    item("as considerações finais."),
  ] },
  titulo(1, "Desenvolvimento"),
  titulo(2, "A chegada"),
  par(t("Quem chega procura primeiro um lugar para sentar e depois alguém para olhar "), cita("oliveira", "40"), t(".")),
  titulo(2, "A conversa"),
  par(t("Em grupos pequenos, todos falam "), cita("pereira"), t(".")),
  par(t("A espera aproxima")),
  titulo(1, "Considerações finais"),
  par(t("A espera fica mais curta quando há companhia "), cita("almeida"), t(".")),
  { tipo: "referencias" },
];

/** O texto do .apud, a partir do exemplo de versão mais nova que o programa tiver. */
export function montarApud(programa) {
  const pasta = join(programa, "src/arquivos/exemplos");
  const versao = (nome) => Number(/^trabalho-de-teste-versao-(\d+)\.apud$/.exec(nome)?.[1] ?? 0);
  const base = JSON.parse(readFileSync(join(pasta, readdirSync(pasta).sort((a, b) => versao(b) - versao(a))[0]), "utf8"));
  return JSON.stringify({
    ...base,
    nome: NOME,
    ajustes: {},
    documento: {
      versao: base.documento.versao,
      dados: {
        tipo: "tcc", idioma: "pt-BR", titulo: NOME, subtitulo: "um estudo de observação",
        autores: ["Beatriz Rocha", "Lucas Araújo"], orientador: "Sandra Moreira",
        instituicao: "Universidade Modelo", curso: "Psicologia", cidade: "Florianópolis", ano: 2026,
      },
      blocos,
      referencias,
      imagens: Array.isArray(base.documento.imagens) ? [] : {},
    },
  });
}
