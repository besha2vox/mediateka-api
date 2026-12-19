import cookieParser from "cookie-parser";
import express from "express";
import { fileURLToPath } from "node:url";
import { pinoHttp } from "pino-http";
import { authRouter } from "./auth/auth.router.ts";
import { logger } from "./logger.ts";
import { mediaRouter } from "./media/media.router.ts";
import { errorHandler } from "./middleware/error-handler.ts";
import { notFound } from "./middleware/not-found.ts";

export const app = express();

app.use(
  pinoHttp({
    logger,
    customLogLevel: (_req, res, err) =>
      err !== undefined || res.statusCode >= 500 ? "error" : "info",
    serializers: {
      req: (req: { method: string; url: string }) => ({
        method: req.method,
        url: req.url,
      }),
      res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
    },
  }),
);
app.use(express.json());
app.use(cookieParser());

// Every API router, by mount path. The docs test reads it to compare the
// routes with docs/openapi.yaml.
export const apiRouters = { "/auth": authRouter, "/media": mediaRouter };

const docsDir = fileURLToPath(new URL("../docs/", import.meta.url));
const swaggerUiDir = fileURLToPath(
  new URL(".", import.meta.resolve("swagger-ui-dist/package.json")),
);

app.get("/docs", (_req, res) => {
  res.sendFile("index.html", { root: docsDir });
});
app.use("/docs", express.static(docsDir));
// Only the files docs/index.html loads, not the whole swagger-ui-dist package.
for (const file of [
  "swagger-ui.css",
  "swagger-ui-bundle.js",
  "favicon-32x32.png",
]) {
  app.get(`/docs/${file}`, (_req, res) => {
    res.sendFile(file, { root: swaggerUiDir });
  });
}

for (const [path, router] of Object.entries(apiRouters)) {
  app.use(path, router);
}

app.use(notFound);
app.use(errorHandler);
