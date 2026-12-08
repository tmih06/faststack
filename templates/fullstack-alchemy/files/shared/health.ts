import { Schema } from "effect";

export class HealthResponse extends Schema.Class<HealthResponse>(
  "shared/health/HealthResponse",
)({
  ok: Schema.Boolean,
  worker: Schema.String,
}) {}

export const decodeHealthResponse = Schema.decodeUnknownSync(HealthResponse);
