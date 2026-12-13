// Lê os resultados do Newman (resultados/*.json) e gera:
// 1. um resumo em Markdown no terminal e na página da execução do GitHub Actions;
// 2. a página resultados/index.html, publicada no GitHub Pages.
const fs = require("fs");
const path = require("path");

const pasta = path.join(__dirname, "..", "resultados");
const suites = [
  { arquivo: "funcional", nome: "Testes funcionais", descricao: "19 casos de teste: CEPs válidos e inválidos, contrato, formatos, métodos, CORS e busca por endereço." },
  { arquivo: "dados", nome: "Testes orientados a dados", descricao: "A mesma requisição repetida para 14 CEPs de capitais e de Cascavel (PR), lidos de um arquivo CSV." },
];

const resultados = suites
  .filter((s) => fs.existsSync(path.join(pasta, `${s.arquivo}.json`)))
  .map((s) => {
    const { run } = JSON.parse(fs.readFileSync(path.join(pasta, `${s.arquivo}.json`), "utf8"));
    return {
      ...s,
      requisicoes: run.stats.requests.total,
      verificacoes: run.stats.assertions.total,
      falhas: run.stats.assertions.failed + run.stats.requests.failed,
      tempoMedio: Math.round(run.timings.responseAverage),
      erros: run.failures.map((f) => `${f.source?.name ?? "?"}: ${f.error.test ?? f.error.message}`),
    };
  });

if (resultados.length === 0) {
  console.log("Nenhum resultado encontrado em resultados/. Rode npm test antes.");
  process.exit(0);
}

const total = (campo) => resultados.reduce((soma, r) => soma + r[campo], 0);
const tudoOk = total("falhas") === 0;
const data = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });

// Resumo em Markdown
let md = `## ${tudoOk ? "✅ Todos os testes passaram" : "❌ Há testes falhando"}\n\n`;
md += "| Suíte | Requisições | Verificações | Falhas | Tempo médio |\n| --- | ---: | ---: | ---: | ---: |\n";
for (const r of resultados) {
  md += `| ${r.nome} | ${r.requisicoes} | ${r.verificacoes} | ${r.falhas} | ${r.tempoMedio} ms |\n`;
}
md += `| **Total** | **${total("requisicoes")}** | **${total("verificacoes")}** | **${total("falhas")}** | |\n`;
const erros = resultados.flatMap((r) => r.erros);
if (erros.length) md += `\n### Falhas\n\n${erros.map((e) => `- ${e}`).join("\n")}\n`;

console.log(md);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);

// Página inicial dos relatórios
const escapar = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const cartoes = resultados
  .map(
    (r) => `
      <a class="cartao" href="${r.arquivo}.html">
        <span class="selo ${r.falhas ? "falhou" : "passou"}">${r.falhas ? `${r.falhas} falha(s)` : "Passou"}</span>
        <h2>${r.nome}</h2>
        <p>${r.descricao}</p>
        <dl>
          <div><dt>Requisições</dt><dd>${r.requisicoes}</dd></div>
          <div><dt>Verificações</dt><dd>${r.verificacoes}</dd></div>
          <div><dt>Tempo médio</dt><dd>${r.tempoMedio} ms</dd></div>
        </dl>
        <span class="link">Ver relatório completo →</span>
      </a>`
  )
  .join("");

const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Testes da API ViaCEP</title>
<style>
  :root { --fundo: #f6f7f9; --texto: #1d2330; --suave: #5b6475; --cartao: #fff; --borda: #e2e5ea; --verde: #137a3f; --vermelho: #b42318; --azul: #2457c5; }
  @media (prefers-color-scheme: dark) {
    :root { --fundo: #11151c; --texto: #e8ebf0; --suave: #9aa3b2; --cartao: #1a2029; --borda: #2b3340; --verde: #4cc27e; --vermelho: #f07b72; --azul: #7ea6ff; }
  }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; background: var(--fundo); color: var(--texto); line-height: 1.5; }
  main { max-width: 880px; margin: 0 auto; padding: 48px 20px; }
  h1 { margin: 0 0 8px; font-size: 2rem; }
  .sub { color: var(--suave); margin: 0 0 24px; }
  .status { display: inline-block; padding: 6px 14px; border-radius: 999px; font-weight: 600; margin-bottom: 32px;
            background: ${tudoOk ? "color-mix(in srgb, var(--verde) 15%, transparent)" : "color-mix(in srgb, var(--vermelho) 15%, transparent)"};
            color: ${tudoOk ? "var(--verde)" : "var(--vermelho)"}; }
  .grade { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px; }
  .cartao { display: block; background: var(--cartao); border: 1px solid var(--borda); border-radius: 12px; padding: 20px; color: inherit; text-decoration: none; transition: border-color .15s; }
  .cartao:hover { border-color: var(--azul); }
  .cartao h2 { margin: 12px 0 6px; font-size: 1.15rem; }
  .cartao p { margin: 0 0 16px; color: var(--suave); font-size: .95rem; }
  .selo { font-size: .8rem; font-weight: 600; padding: 2px 10px; border-radius: 999px; }
  .passou { color: var(--verde); background: color-mix(in srgb, var(--verde) 15%, transparent); }
  .falhou { color: var(--vermelho); background: color-mix(in srgb, var(--vermelho) 15%, transparent); }
  dl { display: flex; gap: 20px; margin: 0 0 16px; }
  dt { font-size: .75rem; color: var(--suave); text-transform: uppercase; letter-spacing: .04em; }
  dd { margin: 0; font-size: 1.3rem; font-weight: 600; }
  .link { color: var(--azul); font-weight: 600; font-size: .95rem; }
  footer { margin-top: 40px; color: var(--suave); font-size: .9rem; }
  footer a { color: var(--azul); }
</style>
</head>
<body>
<main>
  <h1>Testes da API ViaCEP</h1>
  <p class="sub">Testes automatizados com Postman e Newman, executados pelo GitHub Actions. Última execução: ${escapar(data)}.</p>
  <span class="status">${tudoOk ? "Todos os testes passaram" : "Há testes falhando"} · ${total("verificacoes")} verificações</span>
  <div class="grade">${cartoes}
  </div>
  <footer>
    Código, plano de teste e observações no <a href="https://github.com/yLich-hub/testes-api-viacep">repositório do GitHub</a>.
    Projeto de Lucas Maciel Vieira.
  </footer>
</main>
</body>
</html>
`;
fs.writeFileSync(path.join(pasta, "index.html"), html);
