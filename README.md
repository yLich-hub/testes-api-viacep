# Testes da API ViaCEP

[![Testes da API](https://github.com/yLich-hub/testes-api-viacep/actions/workflows/testes-api.yml/badge.svg)](https://github.com/yLich-hub/testes-api-viacep/actions/workflows/testes-api.yml)
![Postman](https://img.shields.io/badge/Postman-FF6C37?logo=postman&logoColor=white)
![Newman](https://img.shields.io/badge/Newman-6-FF6C37)
![GitHub Actions](https://img.shields.io/badge/GitHub_Actions-2088FF?logo=githubactions&logoColor=white)
![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-green)

Testes automatizados que escrevi para a API pública [ViaCEP](https://viacep.com.br), que devolve o endereço de um CEP. Comecei pelo plano de teste e pelos critérios de aceite, depois automatizei os casos no Postman e coloquei tudo para rodar no GitHub Actions.

O resultado da última execução fica numa página própria: **[ylich-hub.github.io/testes-api-viacep](https://ylich-hub.github.io/testes-api-viacep/)**

[![Página do relatório: o CEP 01001-000, o carimbo com o resultado e os números da última execução](docs/pagina-do-relatorio.jpg)](https://ylich-hub.github.io/testes-api-viacep/)

## Resultado

| Suíte | Requisições | Verificações |
| --- | ---: | ---: |
| Testes funcionais (CT01 a CT19) | 19 | 57 |
| Testes orientados a dados (CT20, 14 CEPs) | 14 | 56 |
| **Total** | **33** | **113** |

Os testes rodam a cada push, a cada pull request e **toda segunda-feira**. A execução semanal funciona como um monitoramento: se a API mudar de comportamento, o selo acima fica vermelho.

## Como funciona

```mermaid
flowchart LR
    A[Push, pull request<br>ou toda segunda] --> B[GitHub Actions]
    B --> C[Newman roda a<br>coleção do Postman]
    C --> D[Testes funcionais<br>19 casos]
    C --> E[Testes com dados<br>14 CEPs do CSV]
    D --> F[Relatórios HTML,<br>JSON e JUnit]
    E --> F
    F --> G[Resumo na página<br>da execução]
    F --> H[Página do relatório<br>no GitHub Pages]
```

## O que é testado

| Área | Exemplos de casos |
| --- | --- |
| **Consulta por CEP** | CEP válido com e sem hífen, CEP que não existe, CEP com 7 ou 9 dígitos, com letras ou com espaço |
| **Contrato** | Os 13 campos da resposta existem e são texto, validados com JSON Schema |
| **Formatos e métodos** | JSON, XML e JSONP; um `POST` deve ser recusado com 405 |
| **CORS** | A API pode ser chamada direto do navegador, só com `GET` |
| **Busca por endereço** | Resultados certos, limite de 50 itens, cidade curta demais, UF em minúsculas e UF inválida |
| **Dados** | 14 CEPs de 13 capitais, das cinco regiões, e de Cascavel (PR), lidos de um CSV |
| **Desempenho** | Toda requisição precisa responder em menos de 3 segundos |

**Técnicas de teste:** partição de equivalência, análise de valor limite e testes orientados a dados.

O plano completo, com os critérios de aceite em Gherkin e a matriz de rastreabilidade, está em [`docs/plano-de-teste.md`](docs/plano-de-teste.md).

## O que os testes encontraram

Cinco comportamentos que quem consome a API precisa conhecer, registrados como relatórios de defeito em [`docs/observacoes.md`](docs/observacoes.md). Os principais:

- **CEP inexistente volta com status 200**, e não 404. O corpo é `{"erro": "true"}`, com `true` como texto. Um sistema que olha só o status trata o erro como sucesso.
- **O erro 400 volta como página HTML**, mesmo quando se pede JSON. Um cliente que faz `JSON.parse` em toda resposta quebra.
- **UF inválida não é rejeitada:** `XX` volta 200 com lista vazia, enquanto uma cidade curta demais volta 400.

## Estrutura

```
├── postman/
│   ├── viacep.postman_collection.json         # testes funcionais (CT01 a CT19)
│   └── viacep-dados.postman_collection.json   # teste orientado a dados (CT20)
├── dados/ceps-capitais.csv                     # os 14 CEPs do CT20
├── docs/
│   ├── plano-de-teste.md                       # estratégia, critérios de aceite e casos
│   └── observacoes.md                          # comportamentos encontrados
├── site/                                       # página do relatório (HTML, CSS e JavaScript)
├── modelos/relatorio-newman.hbs                # modelo próprio do relatório do Newman (htmlextra)
├── scripts/resumo.js                           # gera o resumo.json que a página carrega
└── .github/
    ├── workflows/testes-api.yml                # execução contínua e publicação
    └── ISSUE_TEMPLATE/relatorio-de-defeito.md  # modelo para registrar defeitos
```

## Como rodar

**No Postman:** importe os arquivos da pasta `postman/` e use o **Run collection**. Para a coleção de dados, escolha o arquivo `dados/ceps-capitais.csv` em **Data**.

**Na linha de comando,** com o Node.js instalado:

```bash
npm install
npm test              # roda as duas suítes e gera o resumo
npm run test:funcional
npm run test:dados
```

Os relatórios ficam na pasta `resultados/`: o `funcional.html` e o `dados.html` mostram cada requisição com a resposta completa, em um modelo que escrevi para o htmlextra. A página principal carrega o `resumo.json`, então abra com um servidor local, por exemplo `npx serve resultados`.

## Ferramentas

Postman, Newman, JavaScript (Chai), JSON Schema, newman-reporter-htmlextra com modelo Handlebars próprio, GitHub Actions e GitHub Pages.

## English summary

Automated API tests for [ViaCEP](https://viacep.com.br), a public Brazilian postal code API. The project covers a test plan with Gherkin acceptance criteria, 19 functional test cases plus a data-driven suite of 14 postal codes, JSON Schema contract validation, and CI on GitHub Actions with weekly scheduled runs and HTML reports published to GitHub Pages. Five API behaviors found during testing are documented as defect reports in [`docs/observacoes.md`](docs/observacoes.md).

## Autor

**Lucas Maciel Vieira**, estudante de Engenharia de Software na FAG, em Cascavel (PR).
[LinkedIn](https://www.linkedin.com/in/lucasmacielvieira/)
