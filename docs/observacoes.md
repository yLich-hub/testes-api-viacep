# Observações encontradas nos testes

Comportamentos da ViaCEP que um sistema consumidor precisa conhecer. Não são necessariamente defeitos: alguns são escolhas de projeto da API. Estão registrados no formato de um relatório de defeito para mostrar como eu documentaria cada um.

Verificado em 13/12/2026.

---

### OBS01: o erro 400 volta em HTML, mesmo no endpoint JSON

- **Passos:** `GET https://viacep.com.br/ws/0100100/json/` (CEP com 7 dígitos)
- **Esperado:** status 400 com corpo em JSON, já que o cliente pediu `/json/`
- **Obtido:** status 400 com uma página HTML (`Content-Type: text/html`)
- **Impacto:** um cliente que faz `JSON.parse` em toda resposta quebra com uma exceção em vez de mostrar uma mensagem de erro.
- **Severidade:** baixa. Basta o cliente checar o status antes de ler o corpo.
- **Caso de teste:** CT06 a CT09

### OBS02: CEP inexistente volta com status 200

- **Passos:** `GET https://viacep.com.br/ws/99999999/json/`
- **Esperado (convenção REST):** status 404
- **Obtido:** status 200 com o corpo `{"erro": "true"}`
- **Detalhe:** o valor de `erro` vem como texto (`"true"`), não como booleano (`true`). Um teste como `if (resposta.erro === true)` não pega o erro.
- **Impacto:** um cliente que olha só o status trata um CEP inexistente como sucesso e mostra um endereço vazio.
- **Severidade:** média para quem consome a API. O teste CT05 aceita os dois tipos de valor, para continuar valendo se a API mudar.
- **Caso de teste:** CT05

### OBS03: UF inválida não é rejeitada

- **Passos:** `GET https://viacep.com.br/ws/XX/Cascavel/Brasil/json/`
- **Esperado:** status 400, como acontece com uma cidade de menos de 3 caracteres (CT15)
- **Obtido:** status 200 com lista vazia
- **Impacto:** o cliente não sabe se o endereço não existe ou se mandou uma UF errada.
- **Severidade:** baixa. É uma inconsistência na validação dos parâmetros.
- **Caso de teste:** CT18

### OBS04: o XML volta com o tipo `application/xhtml+xml`

- **Passos:** `GET https://viacep.com.br/ws/01001000/xml/`
- **Esperado:** `Content-Type: application/xml` ou `text/xml`
- **Obtido:** `application/xhtml+xml`
- **Impacto:** algumas bibliotecas escolhem o leitor pelo `Content-Type` e podem tratar a resposta como página web.
- **Severidade:** baixa.
- **Caso de teste:** CT10

### OBS05: CEP com hífen é aceito

- **Passos:** `GET https://viacep.com.br/ws/01001-000/json/`
- **Obtido:** status 200 com o mesmo endereço de `01001000`
- **Comentário:** comportamento bom para o usuário. Fica registrado porque, se mudar, os sistemas que mandam o CEP com hífen param de funcionar. O CT03 protege isso.
