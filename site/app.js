// Carrega o resumo da última execução (gerado por scripts/resumo.js) e monta a página.
(function () {
  "use strict";

  // Mesma numeração de docs/observacoes.md
  const ACHADOS = [
    {
      id: "OBS01",
      titulo: "O erro 400 volta como página HTML",
      gravidade: ["baixa", "Gravidade baixa"],
      texto: "Mesmo no endereço que pede JSON, um CEP mal formatado devolve uma página HTML. Um cliente que faz <code>JSON.parse</code> em toda resposta quebra.",
    },
    {
      id: "OBS02",
      titulo: "CEP inexistente volta com status 200",
      gravidade: ["media", "Gravidade média"],
      texto: 'Em vez de 404, a API responde 200 com <code>{"erro": "true"}</code>, e o <code>true</code> vem como texto. Um sistema que olha só o status trata o erro como sucesso.',
    },
    {
      id: "OBS03",
      titulo: "UF inválida não é rejeitada",
      gravidade: ["baixa", "Gravidade baixa"],
      texto: "Buscar endereços na UF <code>XX</code> devolve 200 com lista vazia, enquanto uma cidade curta demais devolve 400. A validação dos parâmetros não é consistente.",
    },
    {
      id: "OBS04",
      titulo: "O XML volta com o tipo application/xhtml+xml",
      gravidade: ["baixa", "Gravidade baixa"],
      texto: "Algumas bibliotecas escolhem como ler a resposta pelo <code>Content-Type</code> e podem tratar o XML como página web.",
    },
    {
      id: "OBS05",
      titulo: "CEP com hífen é aceito",
      gravidade: ["nenhuma", "Comportamento bom"],
      texto: "<code>01001-000</code> e <code>01001000</code> devolvem o mesmo endereço. Fica registrado porque, se mudar, quem envia o CEP com hífen para de funcionar. O CT03 protege isso.",
    },
  ];

  const $ = (seletor) => document.querySelector(seletor);
  const formatar = new Intl.NumberFormat("pt-BR");

  function el(tag, atributos, ...filhos) {
    const no = document.createElement(tag);
    for (const [chave, valor] of Object.entries(atributos || {})) {
      if (valor == null || valor === false) continue;
      if (chave === "class") no.className = valor;
      else if (chave === "html") no.innerHTML = valor;
      else no.setAttribute(chave, valor === true ? "" : valor);
    }
    for (const filho of filhos.flat()) {
      if (filho == null || filho === false) continue;
      no.append(filho instanceof Node ? filho : document.createTextNode(String(filho)));
    }
    return no;
  }

  const ICONE_OK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICONE_FALHA = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';

  const marca = (passou) =>
    el("span", { class: `marca ${passou ? "marca--ok" : "marca--falha"}`, html: passou ? ICONE_OK : ICONE_FALHA });

  function dataDaExecucao(iso) {
    const d = new Date(iso);
    const opcoes = { timeZone: "America/Sao_Paulo" };
    return {
      dia: d.toLocaleDateString("pt-BR", { ...opcoes, day: "numeric" }),
      mes: d.toLocaleDateString("pt-BR", { ...opcoes, month: "short" }).replace(".", ""),
      ano: d.toLocaleDateString("pt-BR", { ...opcoes, year: "numeric" }),
      completa: d.toLocaleString("pt-BR", { ...opcoes, dateStyle: "long", timeStyle: "short" }),
    };
  }

  function montarCarimbo(resumo) {
    const ok = resumo.totais.falhas === 0;
    const data = dataDaExecucao(resumo.geradoEm);
    const cima = ok ? "testes aprovados" : `${resumo.totais.falhas} falhas`;
    const baixo = `${formatar.format(resumo.totais.verificacoes)} verificações`;
    const svg = `
      <svg class="carimbo carimbo--chegando ${ok ? "" : "carimbo--falhou"}" viewBox="0 0 200 200" role="img"
           aria-label="${ok ? "Aprovado" : "Reprovado"}: ${cima}, ${baixo}, em ${data.completa}">
        <defs>
          <path id="arco-cima" d="M 36 100 A 64 64 0 0 1 164 100" />
          <path id="arco-baixo" d="M 24 100 A 76 76 0 0 0 176 100" />
        </defs>
        <circle cx="100" cy="100" r="93" fill="none" stroke="currentColor" stroke-width="4" />
        <circle cx="100" cy="100" r="86" fill="none" stroke="currentColor" stroke-width="1.5" />
        <circle cx="100" cy="100" r="55" fill="none" stroke="currentColor" stroke-width="2" />
        <text class="arco"><textPath href="#arco-cima" startOffset="50%" text-anchor="middle">${cima}</textPath></text>
        <text class="arco"><textPath href="#arco-baixo" startOffset="50%" text-anchor="middle">${baixo}</textPath></text>
        <text class="centro" x="100" y="104" text-anchor="middle">${data.dia} ${data.mes}</text>
        <text class="data" x="100" y="124" text-anchor="middle">${data.ano}</text>
      </svg>`;
    $("#carimbo-area").innerHTML = svg;
  }

  function montarNumeros(resumo) {
    const t = resumo.totais;
    const itens = [
      [t.casos, "casos de teste"],
      [t.ceps, "CEPs conferidos"],
      [t.verificacoes, "verificações"],
      [t.tempoMedio, "tempo médio de resposta", " ms"],
    ];
    $("#numeros").replaceChildren(
      ...itens.map(([valor, rotulo, unidade]) => el("div", { class: "numero" }, el("strong", {}, formatar.format(valor), unidade ? el("small", {}, unidade) : null), el("span", {}, rotulo)))
    );
  }

  function montarCasos(resumo) {
    const maior = Math.max(...resumo.casos.map((c) => c.tempo || 0), 1);
    const grupos = new Map();
    for (const caso of resumo.casos) {
      if (!grupos.has(caso.grupo)) grupos.set(caso.grupo, []);
      grupos.get(caso.grupo).push(caso);
    }

    const blocos = [...grupos.entries()].map(([grupo, casos], g) => {
      const passaram = casos.filter((c) => c.passou).length;
      return el(
        "section",
        { class: "grupo", "aria-labelledby": `grupo-${g}` },
        el("h3", { class: "grupo__titulo", id: `grupo-${g}` }, grupo, el("small", {}, `${passaram} de ${casos.length} passaram`)),
        el(
          "ul",
          {},
          casos.map((caso) => {
            const idDetalhe = `detalhe-${caso.id}`;
            const largura = caso.tempo ? Math.max(3, Math.round((caso.tempo / maior) * 100)) : 0;
            const botao = el(
              "button",
              { class: "caso__botao", type: "button", "aria-expanded": "false", "aria-controls": idDetalhe },
              marca(caso.passou),
              el("span", { class: "caso__id" }, caso.id),
              el(
                "span",
                { class: "caso__texto" },
                el("span", { class: "caso__nome" }, caso.nome),
                el("span", { class: "caso__caminho" }, el("span", { class: "caso__metodo" }, caso.metodo), " ", caso.caminho)
              ),
              el("span", { class: "caso__http", title: "Status HTTP da resposta" }, caso.status ?? "sem resposta"),
              el(
                "span",
                { class: "tempo", title: "Tempo de resposta" },
                el("span", { class: "tempo__barra", "aria-hidden": "true" }, el("span", { style: `width:${largura}%` })),
                caso.tempo != null ? `${caso.tempo} ms` : ""
              ),
              el("span", { class: "caso__seta", "aria-hidden": "true" })
            );
            const detalhe = el(
              "div",
              { class: "caso__detalhe", id: idDetalhe, hidden: true },
              el(
                "ul",
                { class: "verificacoes", "aria-label": `Verificações do ${caso.id}` },
                caso.verificacoes.map((v) =>
                  el("li", { class: v.passou ? null : "falhou" }, el("span", {}, v.nome, v.erro ? el("span", { class: "erro" }, v.erro) : null))
                )
              )
            );
            botao.addEventListener("click", () => {
              const aberto = botao.getAttribute("aria-expanded") === "true";
              botao.setAttribute("aria-expanded", String(!aberto));
              detalhe.hidden = aberto;
            });
            return el("li", { class: "caso" }, botao, detalhe);
          })
        )
      );
    });
    $("#lista-casos").replaceChildren(...blocos);
  }

  function montarCeps(resumo) {
    $("#lista-ceps").replaceChildren(
      ...resumo.ceps.map((c) =>
        el(
          "li",
          { class: `etiqueta ${c.passou ? "" : "etiqueta--falhou"}` },
          el("div", { class: "etiqueta__cep" }, c.cep),
          el("p", { class: "etiqueta__rua" }, c.logradouro),
          el("p", { class: "etiqueta__cidade" }, `${c.cidade} (${c.uf}), DDD ${c.ddd}`),
          el("span", { class: "etiqueta__estado" }, marca(c.passou)),
          el("span", { class: "visualmente-oculto" }, c.passou ? "Conferido" : "Falhou")
        )
      )
    );
  }

  function montarAchados() {
    $("#lista-achados").replaceChildren(
      ...ACHADOS.map((a) =>
        el(
          "li",
          { class: "achado" },
          el("span", { class: "achado__id" }, a.id),
          el(
            "div",
            {},
            el("h3", {}, a.titulo, el("span", { class: `gravidade gravidade--${a.gravidade[0]}` }, a.gravidade[1])),
            el("p", { html: a.texto })
          )
        )
      )
    );
  }

  function montarRodape(resumo) {
    const data = dataDaExecucao(resumo.geradoEm);
    const nota = $("#rodape-nota");
    nota.append(`Última execução em ${data.completa}. `);
    if (resumo.execucao) nota.append(el("a", { href: resumo.execucao }, "Ver a execução no GitHub Actions"));
  }

  function mostrarErro() {
    const aviso = el(
      "div",
      { class: "aviso", role: "alert" },
      el("p", {}, "Não foi possível carregar o resultado dos testes."),
      el("p", {}, "Recarregue a página. Se continuar, veja as execuções direto no ", el("a", { href: "https://github.com/yLich-hub/testes-api-viacep/actions" }, "GitHub Actions"), ".")
    );
    $("#lista-casos").replaceWith(aviso);
    $("#lista-ceps").replaceChildren();
    $("#numeros").hidden = true;
    $("#carimbo-area").replaceChildren();
  }

  montarAchados();

  fetch("resumo.json", { cache: "no-store" })
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json();
    })
    .then((resumo) => {
      montarCarimbo(resumo);
      montarNumeros(resumo);
      montarCasos(resumo);
      montarCeps(resumo);
      montarRodape(resumo);
    })
    .catch(mostrarErro)
    .finally(() => $("#conteudo").setAttribute("aria-busy", "false"));
})();
