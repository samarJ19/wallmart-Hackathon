const path = require("path");
const express = require("express");
const cors = require("cors");
const { clerkMiddleware } = require("@clerk/express");

const registerRoutes = require("./routes");
const errorHandler = require("./middleware/errorHandler");
const logger = require("./utils/logger");

const createApp = ({ prisma, io, services, frontendOrigins, authorizedParties }) => {
  const app = express();
  let dbProbe;

  app.use(
    cors({
      origin: frontendOrigins,
      credentials: true,
    })
  );

  app.get("/health", (_req, res) => {
    res.json({
      status: "OK",
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      activeUsers: services.socket?.getActiveUserCount() ?? 0,
    });
  });

  app.get("/ready", async (_req, res) => {
    // Share any in-flight query so repeated health checks cannot pile up.
    dbProbe ??= Promise.resolve()
      .then(() => prisma.$queryRaw`SELECT 1`)
      .finally(() => { dbProbe = undefined; });

    let timer;
    try {
      await Promise.race([
        dbProbe,
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error("Database probe timed out")), 2000);
        }),
      ]);
      res.json({ status: "ready", database: "reachable" });
    } catch {
      res.status(503).json({ status: "not_ready", database: "unreachable" });
    } finally {
      clearTimeout(timer);
    }
  });

  app.use(express.json({ limit: "10mb" }));
  app.use(express.urlencoded({ extended: true, limit: "10mb" }));
  app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));
  app.use(clerkMiddleware({ authorizedParties }));
  app.use(logger.logRequest);

  app.use((req, res, next) => {
    req.prisma = prisma;
    req.io = io;
    req.services = services;
    req.socketService = services.socket;
    next();
  });

  registerRoutes(app);

  app.use((req, res) => {
    res.status(404).json({
      status: "error",
      errorCode: "NOT_FOUND",
      message: "Route not found",
      timestamp: new Date().toISOString(),
    });
  });

  app.use(errorHandler);

  return app;
};

module.exports = createApp;
