import { useEffect, useState } from "react";
import { decodeHealthResponse } from "../shared/health";
import type { HealthResponse } from "../shared/health";

type HealthState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; health: HealthResponse };

async function loadHealth(): Promise<HealthResponse> {
  const response = await fetch("/api/health");

  if (!response.ok) {
    throw new Error(`health request failed with ${response.status}`);
  }

  const value: unknown = await response.json();

  return decodeHealthResponse(value);
}

export function App() {
  const [state, setState] = useState<HealthState>({ status: "loading" });

  useEffect(() => {
    let active = true;
    loadHealth()
      .then((health) => {
        if (active) {
          setState({ status: "ready", health });
        }
      })
      .catch(() => {
        if (active) {
          setState({ status: "error" });
        }
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="shell">
      <p className="eyebrow">{{PROJECT_NAME}}</p>
      <h1>Alchemy fullstack starter</h1>
      <p>
        React renders the client while the Worker owns <code>/api/*</code> and a Durable
        Object counter.
      </p>
      <section className="card" aria-live="polite">
        {state.status === "loading" && <p>Checking Worker health…</p>}
        {state.status === "error" && (
          <p>Worker health is unavailable. Start with alchemy dev.</p>
        )}
        {state.status === "ready" && (
          <p>
            Worker is {state.health.ok ? "healthy" : "unhealthy"} from{" "}
            {state.health.worker}.
          </p>
        )}
      </section>
    </main>
  );
}
