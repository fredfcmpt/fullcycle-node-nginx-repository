'use strict';

const http = require('node:http');

const DEFAULT_PORT = 3000;
const DEFAULT_SEED_NAMES = Object.freeze(['Wescley', 'Luiz']);

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function renderPage(names) {
  const items = names.map((name) => `      <li>${escapeHtml(name)}</li>`).join('\n');

  return `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Full Cycle</title>
  </head>
  <body>
    <h1>Full Cycle Rocks!</h1>
    <ul>
${items}
    </ul>
  </body>
</html>`;
}

function send(response, statusCode, contentType, body) {
  response.writeHead(statusCode, {
    'Content-Type': contentType,
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  response.end(body);
}

function createRequestHandler(repository) {
  if (!repository) {
    throw new TypeError('repository is required');
  }

  return async function requestHandler(request, response) {
    try {
      const url = new URL(request.url, 'http://localhost');

      if (request.method === 'GET' && url.pathname === '/health') {
        await repository.health();
        send(response, 200, 'text/plain; charset=utf-8', 'ok');
        return;
      }

      if (request.method === 'GET' && url.pathname === '/') {
        const requestedName = url.searchParams.get('name')?.trim();
        if (requestedName) {
          if (requestedName.length > 255) {
            send(response, 400, 'text/plain; charset=utf-8', 'Nome deve ter no máximo 255 caracteres.');
            return;
          }
          await repository.addName(requestedName);
        }

        const names = await repository.listNames();
        send(response, 200, 'text/html; charset=utf-8', renderPage(names));
        return;
      }

      send(response, 404, 'text/plain; charset=utf-8', 'Not Found');
    } catch (error) {
      console.error('Request failed:', error);
      send(response, 500, 'text/plain; charset=utf-8', 'Internal Server Error');
    }
  };
}

async function createMySqlRepository(config) {
  const mysql = require('mysql2/promise');
  const pool = mysql.createPool({
    host: config.host,
    port: config.port,
    user: config.user,
    password: config.password,
    database: config.database,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    enableKeepAlive: true,
    keepAliveInitialDelay: 0,
  });

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS people (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT,
      name VARCHAR(255) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uk_people_name (name)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  for (const name of DEFAULT_SEED_NAMES) {
    await pool.execute('INSERT IGNORE INTO people (name) VALUES (?)', [name]);
  }

  return {
    async health() {
      await pool.query('SELECT 1');
    },
    async addName(name) {
      await pool.execute('INSERT IGNORE INTO people (name) VALUES (?)', [name]);
    },
    async listNames() {
      const [rows] = await pool.query('SELECT name FROM people ORDER BY id ASC');
      return rows.map((row) => row.name);
    },
    async close() {
      await pool.end();
    },
  };
}

async function connectWithRetry(config) {
  const retryDelayMs = Number(process.env.DB_RETRY_DELAY_MS || 2000);
  let attempt = 0;

  while (true) {
    attempt += 1;
    try {
      const repository = await createMySqlRepository(config);
      console.log(`Database connected on attempt ${attempt}.`);
      return repository;
    } catch (error) {
      console.error(`Database connection attempt ${attempt} failed: ${error.message}`);
      await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
    }
  }
}

async function start() {
  const port = Number(process.env.PORT || DEFAULT_PORT);
  const repository = await connectWithRetry({
    host: process.env.DB_HOST || 'db',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'fullcycle',
    password: process.env.DB_PASSWORD || 'fullcycle',
    database: process.env.DB_NAME || 'fullcycle',
  });

  const server = http.createServer(createRequestHandler(repository));
  server.listen(port, '0.0.0.0', () => {
    console.log(`Node.js application listening on port ${port}.`);
  });

  const shutdown = (signal) => {
    console.log(`${signal} received. Shutting down.`);
    server.close(async () => {
      await repository.close();
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

if (require.main === module) {
  start().catch((error) => {
    console.error('Application startup failed:', error);
    process.exit(1);
  });
}

module.exports = {
  createRequestHandler,
  escapeHtml,
  renderPage,
};
