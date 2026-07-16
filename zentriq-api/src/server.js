/**
 * ============================================================================
 * ZENTRIQ API - ARQUIVO PRINCIPAL DO SERVIDOR (ENTRY POINT)
 * ============================================================================
 * Este arquivo é responsável por inicializar toda a aplicação backend.
 * Ele configura o servidor Express, os middlewares de segurança (Helmet, Cors),
 * carrega as variáveis de ambiente e gerencia o ciclo de vida do Prisma ORM.
 */

const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const crypto = require('crypto');

// Configuração do caminho do .env
let envPath = path.resolve(__dirname, '..', '.env');

// Se rodando sob o pkg ou modo executável portátil, busca o .env no diretório atual de trabalho ou da execução
if (process.pkg || process.resourcesPath) {
  const exeDir = path.dirname(process.execPath);
  const possiblePaths = [
    path.join(exeDir, '.env'),
    path.join(process.cwd(), '.env'),
    envPath
  ];
  const found = possiblePaths.find(p => fs.existsSync(p));
  if (found) {
    envPath = found;
  }
}

// Carrega as variáveis de ambiente
require('dotenv').config({ path: envPath });

const logger = require('./utils/logger');

// Validação de variáveis obrigatórias após o carregamento do dotenv
if (!process.env.DATABASE_URL) {
  logger.error('❌ Erro de Configuração: A variável DATABASE_URL não foi informada.');
  logger.error('Por favor, crie um arquivo .env na raiz do projeto (ou mesma pasta do executável) contendo a URL de conexão do MongoDB.');
  process.exit(1);
}

// Fallbacks seguros e dinâmicos para chaves JWT de segurança (evita chaves expostas no código)
if (!process.env.JWT_SECRET) {
  logger.warn('Aviso: JWT_SECRET não configurado. Gerando segredo temporário aleatório para desenvolvimento.');
  process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex');
}
if (!process.env.JWT_REFRESH_SECRET) {
  logger.warn('Aviso: JWT_REFRESH_SECRET não configurado. Gerando segredo temporário aleatório para desenvolvimento.');
  process.env.JWT_REFRESH_SECRET = crypto.randomBytes(32).toString('hex');
}

const { initDatabase, prisma } = require('./config/database');
const routes = require('./routes');
const errorHandler = require('./middleware/errorHandler');

// Configuração de caminhos para o motor do Prisma em modo portátil/instalado
if (process.pkg || process.resourcesPath) {
  const exeDir = path.dirname(process.execPath);
  const resourcesPath = process.resourcesPath || path.join(exeDir, 'resources');
  
  // Lista de possíveis caminhos para o motor do Prisma
  const possiblePaths = [
    path.join(resourcesPath, 'backend', 'query_engine-windows.dll.node'),
    path.join(exeDir, 'query_engine-windows.dll.node'),
    path.join(exeDir, 'backend', 'query_engine-windows.dll.node'),
    path.join(process.cwd(), 'query_engine-windows.dll.node')
  ];

  const fs = require('fs');
  let foundPath = possiblePaths.find(p => fs.existsSync(p));

  if (foundPath) {
    process.env.PRISMA_QUERY_ENGINE_LIBRARY = foundPath;
    process.env.PRISMA_SCHEMA_ENGINE_BINARY = foundPath;
    logger.info(`Motor do Prisma localizado em: ${foundPath}`);
  } else {
    logger.warn('Aviso: Motor do Prisma não localizado nos caminhos esperados. O Prisma tentará o padrão.');
  }
}

/**
 * Função assíncrona principal que orquestra a inicialização da API.
 * Configura middlewares de segurança, rotas e tratamento de erros.
 * 
 * @returns {Promise<void>}
 */
async function main() {
  try {
    // 1. Inicializa a conexão com o banco de dados via Prisma
    await initDatabase();

    // 2. Cria a instância da aplicação Express
    const app = express();

    // 3. MIDDLEWARES DE SEGURANÇA E UTILITÁRIOS
    // Helmet: Adiciona cabeçalhos HTTP de proteção
    app.use(helmet());
    
    // Cors: Controle de acesso dinâmico para permitir file:// do Electron
    app.use(cors({
      origin: (origin, callback) => {
        callback(null, true);
      },
      credentials: true
    }));

    // Middleware de Log customizado (Pino) com Trace ID
    app.use((req, res, next) => {
      req.id = req.headers['x-request-id'] || crypto.randomUUID();
      res.setHeader('X-Request-Id', req.id);

      const start = Date.now();
      res.on('finish', () => {
        const duration = Date.now() - start;
        logger.info({
          trace_id: req.id,
          method: req.method,
          url: req.url,
          status: res.statusCode,
          duration: `${duration}ms`,
          ip: req.ip
        }, 'Requisição processada');
      });
      next();
    });
    
    // Habilita conversão automática do corpo(body) da requisição para JSON
    app.use(express.json());

    // 4. ROTAS
    app.use('/api', routes);

    // 5. TRATAMENTO DE ERROS
    app.use(errorHandler);

    // 6. INICIALIZAÇÃO DO SERVIDOR (LISTEN)
    const PORT = process.env.PORT || 3001;
    const server = app.listen(PORT, () => {
      logger.info(`🚀 ZenTriq API rodando em http://localhost:${PORT}`);
      logger.info(`🌐 Ambiente: ${process.env.NODE_ENV || 'development'}`);
    });

    // 7. GRACEFUL SHUTDOWN (Desligamento Gracioso)
    const shutdown = async (signal) => {
      logger.info(`\n⏳ Sinal ${signal} recebido. Encerrando servidor com segurança...`);
      server.close(async () => {
        await prisma.$disconnect();
        logger.info('✅ Banco de dados desconectado. Servidor encerrado.');
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));

  } catch (err) {
    logger.error({ err }, '❌ Erro fatal ao iniciar servidor');
    process.exit(1);
  }
}

// Invocação da função principal
main();
