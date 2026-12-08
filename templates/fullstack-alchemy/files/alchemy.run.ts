import { Stack } from "alchemy";
import { localState } from "alchemy/State";
import { providers } from "@alchemy.run/cloudflare";
import { gen } from "effect/Effect";
import Worker from "./worker/index";

export default Stack(
  "{{PROJECT_SLUG}}",
  {
    providers: providers(),
    state: localState(),
  },
  gen(function* () {
    const worker = yield* Worker;

    return {
      url: worker.url,
    };
  }),
);
