import { DurableObject, DurableObjectState } from "@alchemy.run/cloudflare";
import { gen, succeed } from "effect/Effect";

export default class Counter extends DurableObject<Counter>()(
  "Counter",
  gen(function* () {
    const state = yield* DurableObjectState;

    return gen(function* () {
      let count = (yield* state.storage.get<number>("count")) ?? 0;

      return {
        increment: () =>
          gen(function* () {
            count += 1;
            yield* state.storage.put("count", count);

            return count;
          }),
        get: () => succeed(count),
      };
    });
  }),
) {}
