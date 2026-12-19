import { readFileSync } from "node:fs";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { apiRouters, app } from "./app.ts";

const HTTP_METHODS = ["get", "post", "put", "patch", "delete"];

// "METHOD /path" for every route of the API routers, in OpenAPI path syntax.
function appRoutes(): string[] {
  return Object.entries(apiRouters).flatMap(([prefix, router]) =>
    router.stack.flatMap((layer) => {
      if (layer.route === undefined) {
        return [];
      }
      const route = layer.route as unknown as {
        path: string;
        methods: Record<string, boolean>;
      };
      const path = (prefix + route.path)
        .replace(/\/$/, "")
        .replace(/:(\w+)/g, "{$1}");
      return Object.keys(route.methods).map(
        (method) => `${method.toUpperCase()} ${path}`,
      );
    }),
  );
}

// "METHOD /path" for every operation under `paths:` in docs/openapi.yaml.
// ponytail: line regexes instead of a YAML parser; Prettier keeps the
// indentation fixed (paths at 2 spaces, methods at 4).
function documentedRoutes(): string[] {
  const yaml = readFileSync(
    new URL("../docs/openapi.yaml", import.meta.url),
    "utf8",
  );
  const paths = yaml.slice(
    yaml.indexOf("\npaths:\n"),
    yaml.indexOf("\ncomponents:\n"),
  );
  const routes: string[] = [];
  let path = "";
  for (const line of paths.split("\n")) {
    const pathMatch = /^ {2}(\/\S*):$/.exec(line);
    if (pathMatch?.[1] !== undefined) {
      path = pathMatch[1];
      continue;
    }
    const methodMatch = /^ {4}(\w+):$/.exec(line);
    if (
      methodMatch?.[1] !== undefined &&
      HTTP_METHODS.includes(methodMatch[1])
    ) {
      routes.push(`${methodMatch[1].toUpperCase()} ${path}`);
    }
  }
  return routes;
}

describe("API documentation", () => {
  it("describes exactly the routes of the app", () => {
    expect(documentedRoutes().sort()).toEqual(appRoutes().sort());
  });

  it("serves the Swagger UI page without logging in", async () => {
    const res = await request(app).get("/docs");

    expect(res.status).toBe(200);
    expect(res.type).toBe("text/html");
  });

  it("serves the description and the Swagger UI assets", async () => {
    for (const path of [
      "/docs/openapi.yaml",
      "/docs/swagger-ui.css",
      "/docs/swagger-ui-bundle.js",
    ]) {
      const res = await request(app).get(path);
      expect(res.status, path).toBe(200);
    }
  });

  it("does not serve the rest of the swagger-ui-dist package", async () => {
    for (const path of [
      "/docs/package.json",
      "/docs/swagger-ui-bundle.js.map",
      "/docs/oauth2-redirect.html",
      "/docs/swagger-initializer.js",
    ]) {
      const res = await request(app).get(path);
      expect(res.status, path).toBe(404);
    }
  });
});
