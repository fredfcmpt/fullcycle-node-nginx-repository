'use strict';

const assert = require('node:assert/strict');
const http = require('node:http');
const test = require('node:test');
const { createRequestHandler, escapeHtml, renderPage } = require('./index');

async function request(server, path) {
  const address = server.address();
  return new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port: address.port, path }, (response) => {
      let body = '';
      response.setEncoding('utf8');
      response.on('data', (chunk) => { body += chunk; });
      response.on('end', () => resolve({ statusCode: response.statusCode, body }));
    }).on('error', reject);
  });
}

function createFakeRepository(initialNames = ['Wescley', 'Luiz']) {
  const names = [...initialNames];
  return {
    async health() {},
    async addName(name) {
      if (!names.includes(name)) names.push(name);
    },
    async listNames() {
      return [...names];
    },
  };
}

test('escapeHtml neutraliza conteúdo HTML', () => {
  assert.equal(escapeHtml('<script>"x" & y</script>'), '&lt;script&gt;&quot;x&quot; &amp; y&lt;/script&gt;');
});

test('renderPage contém o título e os nomes esperados', () => {
  const html = renderPage(['Wescley', 'Luiz']);
  assert.match(html, /<h1>Full Cycle Rocks!<\/h1>/);
  assert.match(html, /<li>Wescley<\/li>/);
  assert.match(html, /<li>Luiz<\/li>/);
});

test('GET / retorna HTML e permite cadastrar outro nome', async (t) => {
  const server = http.createServer(createRequestHandler(createFakeRepository()));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));

  const first = await request(server, '/');
  assert.equal(first.statusCode, 200);
  assert.match(first.body, /<h1>Full Cycle Rocks!<\/h1>/);
  assert.match(first.body, /Wescley/);
  assert.match(first.body, /Luiz/);

  const second = await request(server, '/?name=Maria');
  assert.equal(second.statusCode, 200);
  assert.match(second.body, /<li>Maria<\/li>/);
});

test('GET /health retorna ok', async (t) => {
  const server = http.createServer(createRequestHandler(createFakeRepository()));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));

  const response = await request(server, '/health');
  assert.equal(response.statusCode, 200);
  assert.equal(response.body, 'ok');
});
