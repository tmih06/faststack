import { Worker } from "@alchemy.run/cloudflare";
import { gen, orDie } from "effect/Effect";
import { HttpServerRequest } from "effect/http/HttpServerRequest";
import { text } from "effect/http/HttpServerResponse";
import Counter from "./counter";

export default Worker(
  "Worker",
  { main: import.meta.url },
  gen(function* () {
    const counters = yield* Counter;

    return {
      fetch: gen(function* () {
        const request = yield* HttpServerRequest;

        if (request.url === "/api/health") {
          return text(JSON.stringify({ ok: true, worker: "alchemy" }), {
            headers: { "content-type": "application/json; charset=utf-8" },
          });
        }

        if (request.url.startsWith("/api/counter/") && request.method === "POST") {
          const name = request.url.split("/").pop() ?? "default";
          const next = yield* counters.getByName(name).increment();

          return text(String(next));
        }

        return text("Not found", { status: 404 });
      }).pipe(orDie),
    };
  }),
);
