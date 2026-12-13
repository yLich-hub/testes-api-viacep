// Lê os resultados do Newman (resultados/*.json) e gera:
// 1. resultados/resumo.json, que a página do relatório carrega;
// 2. um resumo em Markdown no terminal e na página da execução do GitHub Actions;
// 3. uma cópia da página (pasta site/) dentro de resultados/, que vai para o GitHub Pages.
const fs = require("fs");
const path = require("path");

const raiz = path.join(__dirname, "..");
const pasta = path.join(raiz, "resultados");

const ler = (arquivo) => {
  const caminho = path.join(pasta, `${arquivo}.json`);
  return fs.existsSync(caminho) ? JSON.parse(fs.readFileSync(caminho, "utf8")) : null;
};

const caminhoDaUrl = (url) => {
  const p = "/" + url.path.map((t) => { try { return decodeURIComponent(t); } catch { return t; } }).join("/");
  const q = (url.query || []).filter((x) => !x.disabled).map((x) => `${x.key}=${x.value}`).join("&");
  return q ? `${p}?${q}` : p;
};

const verificacoes = (exec) =>
  (exec.assertions || []).map((a) => ({ nome: a.assertion, passou: !a.error, erro: a.error ? a.error.message : null }));

// Testes funcionais: cada requisição é um caso de teste, agrupado pela pasta da coleção
const funcional = ler("funcional");
const casos = [];
if (funcional) {
  const grupoDoItem = {};
  for (const pastaColecao of funcional.collection.item) {
    for (const item of pastaColecao.item || []) grupoDoItem[item.id] = pastaColecao.name;
  }
  for (const exec of funcional.run.executions) {
    const [id, ...resto] = exec.item.name.split(" - ");
    const v = verificacoes(exec);
    casos.push({
      id,
      nome: resto.join(" - "),
      grupo: grupoDoItem[exec.item.id] || "Outros",
      metodo: exec.request.method,
      caminho: caminhoDaUrl(exec.request.url),
      status: exec.response ? exec.response.code : null,
      tempo: exec.response ? exec.response.responseTime : null,
      passou: v.every((x) => x.passou) && !!exec.response,
      verificacoes: v,
    });
  }
}

// Testes orientados a dados: uma execução por linha do CSV
const dadosRun = ler("dados");
const ceps = [];
if (dadosRun) {
  const linhas = fs.readFileSync(path.join(raiz, "dados", "ceps-capitais.csv"), "utf8").trim().split(/\r?\n/);
  const cabecalho = linhas.shift().split(",");
  const registros = linhas.map((l) => Object.fromEntries(l.split(",").map((v, i) => [cabecalho[i], v])));
  dadosRun.run.executions.forEach((exec, i) => {
    const r = registros[exec.cursor ? exec.cursor.iteration : i] || {};
    const v = verificacoes(exec);
    ceps.push({
      cep: r.cep,
      logradouro: r.logradouro,
      cidade: r.localidade,
      uf: r.uf,
      ddd: r.ddd,
      tempo: exec.response ? exec.response.responseTime : null,
      passou: v.every((x) => x.passou) && !!exec.response,
      verificacoes: v,
    });
  });
}

const suite = (run, nome) =>
  run && {
    nome,
    requisicoes: run.run.stats.requests.total,
    verificacoes: run.run.stats.assertions.total,
    falhas: run.run.stats.assertions.failed + run.run.stats.requests.failed,
    tempoMedio: Math.round(run.run.timings.responseAverage),
  };
const suites = [suite(funcional, "Testes funcionais"), suite(dadosRun, "Testes orientados a dados")].filter(Boolean);

if (suites.length === 0) {
  console.log("Nenhum resultado encontrado em resultados/. Rode os testes antes.");
  process.exit(0);
}

const soma = (campo) => suites.reduce((t, s) => t + s[campo], 0);
const tempos = [...casos, ...ceps].map((c) => c.tempo).filter((t) => t != null);
const resumo = {
  geradoEm: new Date().toISOString(),
  execucao: process.env.GITHUB_RUN_ID
    ? `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`
    : null,
  totais: {
    casos: casos.length,
    ceps: ceps.length,
    requisicoes: soma("requisicoes"),
    verificacoes: soma("verificacoes"),
    falhas: soma("falhas"),
    tempoMedio: tempos.length ? Math.round(tempos.reduce((a, b) => a + b, 0) / tempos.length) : null,
  },
  suites,
  casos,
  ceps,
};

fs.writeFileSync(path.join(pasta, "resumo.json"), JSON.stringify(resumo, null, 2));

// Resumo em Markdown
const tudoOk = resumo.totais.falhas === 0;
let md = `## ${tudoOk ? "✅ Todos os testes passaram" : "❌ Há testes falhando"}\n\n`;
md += "| Suíte | Requisições | Verificações | Falhas | Tempo médio |\n| --- | ---: | ---: | ---: | ---: |\n";
for (const s of suites) md += `| ${s.nome} | ${s.requisicoes} | ${s.verificacoes} | ${s.falhas} | ${s.tempoMedio} ms |\n`;
md += `| **Total** | **${resumo.totais.requisicoes}** | **${resumo.totais.verificacoes}** | **${resumo.totais.falhas}** | |\n`;
const falhas = [...casos.map((c) => [`${c.id} ${c.nome}`, c]), ...ceps.map((c) => [`CEP ${c.cep}`, c])]
  .flatMap(([nome, c]) => c.verificacoes.filter((v) => !v.passou).map((v) => `- ${nome}: ${v.nome} (${v.erro})`));
if (falhas.length) md += `\n### Falhas\n\n${falhas.join("\n")}\n`;
console.log(md);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);

// Copia a página do relatório para junto dos resultados
const site = path.join(raiz, "site");
for (const arquivo of fs.readdirSync(site)) fs.copyFileSync(path.join(site, arquivo), path.join(pasta, arquivo));
