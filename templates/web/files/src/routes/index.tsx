import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { classes } from "../lib/app-styles";
import { launchStatusQueryOptions } from "../lib/queries";

export const Route = createFileRoute("/")({
  loader: ({ context }) =>
    context.queryClient.query({
      ...launchStatusQueryOptions,
      staleTime: "static",
    }),
  component: OverviewPage,
});

function statusClass(status: "ready" | "watch") {
  return status === "ready" ? classes.statusReady : classes.statusWatch;
}

function OverviewPage() {
  const { data } = useSuspenseQuery(launchStatusQueryOptions);

  return (
    <section className={classes.page}>
      <p className={classes.kicker}>Launch readiness</p>
      <h1 className={classes.title}>A small app with real navigation work.</h1>
      <p className={classes.lead}>
        This page's loader starts the critical query before React renders. The cards below
        come from that cache, so there is no post-render loading flash.
      </p>
      <div className={classes.grid}>
        {data.checks.map((check) => (
          <article className={classes.card} key={check.id}>
            <div className={classes.cardTopline}>
              <span className={classes.cardLabel}>{check.label}</span>
              <span className={statusClass(check.status)}>{check.status}</span>
            </div>
            <strong className={classes.cardValue}>{check.value}</strong>
            <p className={classes.cardDetail}>{check.detail}</p>
          </article>
        ))}
      </div>
      <p className={classes.meta}>
        Generated at <time dateTime={data.generatedAt}>{data.generatedAt}</time> · next step:{" "}
        {data.nextStep}
      </p>
    </section>
  );
}
