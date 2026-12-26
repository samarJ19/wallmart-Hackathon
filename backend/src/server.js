const { createServer } = require("http");
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../.env") });

const { readEnvironment } = require("./config/environment");
const { port, host, frontendOrigins, authorizedParties, mlServiceUrl } = readEnvironment();

const createApp = require("./app");
const prisma = require("./config/prisma");
const { createServices } = require("./services");
const { createSocketServer, registerSocketHandlers } = require("./sockets");
const logger = require("./utils/logger");

const io = createSocketServer(frontendOrigins);
const services = createServices({ prisma, io, mlServiceUrl });
const app = createApp({ prisma, io, services, frontendOrigins, authorizedParties });
const server = createServer(app);

io.attach(server);
registerSocketHandlers({ io, services, authorizedParties });

let shuttingDown = false;
const gracefulShutdown = async (signal) => {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info(`${signal} received, shutting down gracefully...`);

  const deadline = setTimeout(() => {
    logger.error("Forced shutdown after timeout");
    process.exit(1);
  }, 10000);
  deadline.unref();

  try {
    // Socket.io owns closing the attached HTTP server.
    await new Promise((resolve, reject) => {
      io.close((error) => error ? reject(error) : resolve()).catch(reject);
    });
  } catch (error) {
    logger.error("Error closing HTTP and Socket.io", error);
    process.exitCode = 1;
  }

  try {
    await prisma.$disconnect();
  } catch (error) {
    logger.error("Error disconnecting Prisma", error);
    process.exitCode = 1;
  } finally {
    clearTimeout(deadline);
  }

  logger.info("Server shutdown complete");
};

process.on("SIGINT", () => gracefulShutdown("SIGINT"));
process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));

process.on("unhandledRejection", (reason, promise) => {
  logger.error("Unhandled Rejection at:", promise, "reason:", reason);
});

server.listen(port, host, () => {
  logger.info(`Server listening on ${host}:${port}. Database readiness is available at /ready.`);
});

module.exports = { app, server, prisma, io, services };
