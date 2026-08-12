# Full Cycle — Nginx, Node.js e MySQL com Docker Compose

Projeto do desafio Full Cycle composto por:

- **Nginx** como proxy reverso e único ponto de entrada na porta `8080`;
- **Node.js** como aplicação HTTP;
- **MySQL** para persistência dos nomes;
- **Docker Compose** para criar, ordenar e conectar todos os containers;
- volumes para o código Node.js, dependências (`node_dependencies`) e dados do MySQL.

## Repositório

O código-fonte está disponível no repositório público:

<https://github.com/fredfcmpt/fullcycle-node-nginx-repository>

Para clonar o projeto e acessar o diretório da aplicação:

```bash
git clone https://github.com/fredfcmpt/fullcycle-node-nginx-repository.git
cd fullcycle-node-nginx-repository
```

## Pré-requisitos

- Docker Engine ou Docker Desktop;
- Docker Compose v2.

Não é necessário executar `npm install`, criar tabelas manualmente ou rodar qualquer script fora do Docker.

## Executar

Na raiz do repositório `fullcycle-node-nginx-repository`, onde está o arquivo
`docker-compose.yml`, execute:

```bash
docker compose up
```

Para executar em segundo plano:

```bash
docker compose up -d
```

Aguarde os healthchecks concluírem e acesse:

```text
http://localhost:8080
```

A página apresentará, no mínimo:

```html
<h1>Full Cycle Rocks!</h1>
```

E os nomes persistidos no MySQL, incluindo inicialmente:

```text
- Wescley
- Luiz
```

## Cadastrar outro nome

Abra no navegador, por exemplo:

```text
http://localhost:8080/?name=Maria
```

O nome será inserido de forma idempotente e aparecerá na lista. O valor é enviado ao MySQL por consulta parametrizada.

## Encerrar

```bash
docker compose down
```

Os nomes permanecem no volume `mysql_data`. As dependências da aplicação permanecem isoladas no volume `node_dependencies`.

Para remover também todos os dados e dependências persistidos nos volumes:

```bash
docker compose down -v
```

## Testes locais da aplicação Node.js

Os testes ficam no diretório `node` e usam apenas recursos nativos do Node.js,
sem precisar do MySQL:

```bash
cd node
npm test
```

Para o fluxo de avaliação do desafio, esse comando não é necessário: `docker compose up` é suficiente.

## Arquitetura e inicialização automática

1. O MySQL inicia e passa pelo healthcheck.
2. O container Node.js inicia somente quando o banco está saudável.
3. A aplicação executa `CREATE TABLE IF NOT EXISTS`, cadastra `Wescley` e `Luiz` com `INSERT IGNORE` e inicia o servidor HTTP.
4. O Nginx inicia somente quando o healthcheck da aplicação responde com sucesso.
5. O navegador acessa o Nginx em `localhost:8080`, que encaminha a requisição para `app:3000`.

## Estrutura do repositório

```text
fullcycle-node-nginx-repository/
├── docker-compose.yml
├── node/
│   ├── index.js
│   ├── index.test.js
│   ├── Dockerfile
│   └── package.json
├── nginx/
│   ├── nginx.conf
│   └── Dockerfile
└── README.md
```
