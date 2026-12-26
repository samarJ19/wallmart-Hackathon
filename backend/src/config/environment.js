const readHttpUrl = (name, value) => {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${name} must be a valid HTTP(S) URL`);
  }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
    throw new Error(`${name} must be a valid HTTP(S) URL without credentials`);
  }
  return url;
};

const readOrigins = (name, value) => value.split(",").map((entry) => {
  const url = readHttpUrl(name, entry.trim());
  if (url.pathname !== "/" || url.search || url.hash) {
    throw new Error(`${name} must contain browser origins without paths, queries, or fragments`);
  }
  return url.origin;
});

const readEnvironment = (env = process.env) => {
  const required = ["DATABASE_URL", "CLERK_PUBLISHABLE_KEY", "CLERK_SECRET_KEY"];
  const missing = required.filter((name) => !env[name]?.trim());
  if (missing.length) {
    throw new Error(`Missing required configuration: ${missing.join(", ")}`);
  }

  const port = Number(env.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be an integer between 1 and 65535");
  }

  const frontendOrigins = readOrigins("FRONTEND_URL", env.FRONTEND_URL ?? "http://localhost:5173");
  const authorizedParties = env.CLERK_AUTHORIZED_PARTY
    ? readOrigins("CLERK_AUTHORIZED_PARTY", env.CLERK_AUTHORIZED_PARTY)
    : frontendOrigins;
  if (frontendOrigins.some((origin) => !authorizedParties.includes(origin))) {
    throw new Error("CLERK_AUTHORIZED_PARTY must include every FRONTEND_URL origin");
  }

  const mlServiceUrl = readHttpUrl("ML_SERVICE_URL", env.ML_SERVICE_URL ?? "http://localhost:8000");
  if (mlServiceUrl.search || mlServiceUrl.hash) {
    throw new Error("ML_SERVICE_URL must not include a query or fragment");
  }

  return {
    port,
    host: env.HOST || "0.0.0.0",
    frontendOrigins,
    authorizedParties,
    mlServiceUrl: mlServiceUrl.href.replace(/\/+$/, ""),
  };
};

module.exports = { readEnvironment };
