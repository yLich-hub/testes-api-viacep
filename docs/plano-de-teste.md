# Plano de teste: API ViaCEP

## 1. Objetivo

Verificar se a API pública [ViaCEP](https://viacep.com.br) devolve os dados certos de endereço e trata corretamente as entradas inválidas. O foco é o que um sistema que consome a API precisa saber: o que volta quando dá certo, o que volta quando dá errado e se o formato da resposta é estável.

## 2. Escopo

**Dentro do escopo**
- Consulta por CEP: `GET /ws/{cep}/{formato}/`
- Busca por endereço: `GET /ws/{UF}/{cidade}/{logradouro}/json/`
- Formatos de resposta: JSON, XML e JSONP
- Cabeçalhos de CORS, que permitem usar a API direto do navegador
- Consulta de 14 CEPs diferentes, lidos de um arquivo CSV
- Contrato da resposta (campos e tipos)
- Tempo de resposta de cada requisição

**Fora do escopo**
- Teste de carga: a ViaCEP é um serviço gratuito e bloqueia uso abusivo. Os testes fazem poucas requisições por execução.
- Precisão de toda a base de CEPs dos Correios.

## 3. Estratégia

- **Tipo:** testes funcionais de API, caixa-preta, automatizados.
- **Ferramentas:** Postman para escrever os testes e Newman para rodar pela linha de comando.
- **Execução contínua:** GitHub Actions roda a coleção a cada push, a cada pull request e uma vez por semana. A execução semanal avisa se a API mudar de comportamento.
- **Técnicas:** testes orientados a dados (a mesma requisição para cada linha de um CSV), partição de equivalência (CEP válido, inexistente e mal formatado) e análise de valor limite (7, 8 e 9 dígitos; cidade com 2 e 3 caracteres; limite de 50 resultados).
- **Dados de teste:** CEPs públicos e estáveis. 01001-000 (Praça da Sé, São Paulo) e 85806-095 (Avenida das Torres, Cascavel). Para os testes orientados a dados, o arquivo [`dados/ceps-capitais.csv`](../dados/ceps-capitais.csv) tem 13 capitais, das cinco regiões do país, e Cascavel.
- **Relatórios:** cada execução gera relatórios em HTML, JSON e JUnit. Os relatórios HTML ficam publicados no GitHub Pages.

## 4. Critérios de aceite

```gherkin
Funcionalidade: Consulta de endereço por CEP

  Cenário: CEP válido
    Dado o CEP "01001000"
    Quando eu consulto a API no formato JSON
    Então recebo o status 200
    E o logradouro é "Praça da Sé"
    E a cidade é "São Paulo" e a UF é "SP"

  Cenário: CEP que não existe
    Dado o CEP "99999999", com 8 dígitos mas sem endereço
    Quando eu consulto a API no formato JSON
    Então recebo o status 200
    E a resposta tem o campo "erro"

  Cenário: CEP mal formatado
    Dado um CEP com 7 dígitos, 9 dígitos, letras ou espaço
    Quando eu consulto a API
    Então recebo o status 400

Funcionalidade: Busca de CEP por endereço

  Cenário: Endereço encontrado
    Dado a UF "PR", a cidade "Cascavel" e o logradouro "Brasil"
    Quando eu busco o endereço
    Então recebo uma lista com pelo menos um resultado
    E todos os resultados são de Cascavel, PR

  Cenário: Cidade com menos de 3 caracteres
    Dado a cidade "Ca"
    Quando eu busco o endereço
    Então recebo o status 400
```

## 5. Casos de teste

| ID | Cenário | Entrada | Resultado esperado |
| --- | --- | --- | --- |
| CT01 | CEP válido sem hífen | `01001000` | 200, JSON, Praça da Sé, São Paulo, SP, DDD 11, IBGE 3550308 |
| CT02 | Contrato da resposta | `01001000` | Os 13 campos existem e são texto |
| CT03 | CEP válido com hífen | `01001-000` | 200, mesmo endereço do CT01 |
| CT04 | CEP de Cascavel | `85806095` | 200, Avenida das Torres, Cascavel, PR, DDD 45 |
| CT05 | CEP inexistente | `99999999` | 200 com o campo `erro` |
| CT06 | CEP com 7 dígitos (limite inferior) | `0100100` | 400 |
| CT07 | CEP com 9 dígitos (limite superior) | `010010000` | 400 |
| CT08 | CEP com letras | `abcdefgh` | 400 |
| CT09 | CEP com espaço | `01001 000` | 400 |
| CT10 | Formato XML | `01001000/xml` | 200, XML com `<cep>01001-000</cep>` |
| CT11 | Formato JSONP | `?callback=meuCallback` | 200, resposta começa com `meuCallback(` |
| CT12 | Método não permitido | `POST /ws/01001000/json/` | 405 |
| CT13 | Busca por endereço | `PR/Cascavel/Brasil` | 200, lista não vazia, todos de Cascavel, PR |
| CT14 | Limite de resultados | `SP/São Paulo/Avenida` | 200, no máximo 50 itens |
| CT15 | Cidade com 2 caracteres (limite) | `PR/Ca/Brasil` | 400 |
| CT16 | Logradouro inexistente | `PR/Cascavel/Rua Inexistente Xyzw` | 200, lista vazia |
| CT17 | UF em minúsculas | `pr/Cascavel/Brasil` | 200, mesmos resultados de `PR` |
| CT18 | UF inexistente | `XX/Cascavel/Brasil` | 200, lista vazia (veja a OBS03) |
| CT19 | Cabeçalhos de CORS | `01001000` | `Access-Control-Allow-Origin: *` e só o método GET liberado |
| CT20 | 14 CEPs do arquivo de dados | `dados/ceps-capitais.csv` | Para cada linha: 200, logradouro, cidade, UF, DDD e código IBGE iguais aos do arquivo |
| Todos | Tempo de resposta | qualquer requisição | menos de 3 segundos |

## 6. Rastreabilidade

| Requisito | Casos |
| --- | --- |
| Consultar endereço por CEP | CT01, CT03, CT04, CT20 |
| Contrato estável da resposta | CT02 |
| Tratar CEP inexistente | CT05 |
| Rejeitar CEP mal formatado | CT06, CT07, CT08, CT09 |
| Oferecer outros formatos | CT10, CT11 |
| Aceitar só leitura (GET) | CT12, CT19 |
| Permitir uso direto do navegador | CT19 |
| Buscar CEP por endereço | CT13, CT14, CT16, CT17 |
| Validar parâmetros da busca | CT15, CT18 |

## 7. Comportamentos observados

Durante os testes, alguns comportamentos chamaram atenção. Eles estão descritos em [observacoes.md](observacoes.md).
