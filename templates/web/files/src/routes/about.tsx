import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";

import { classes } from "../lib/app-styles";
import { preloadingGuideQueryOptions } from "../lib/queries";

export const Route = createFileRoute("/about")({
  loader: ({ context }) =>
    context.queryClient.query({
      ...preloadingGuideQueryOptions,
      staleTime: "static",
    }),
  component: PreloadingPage,
});

function PreloadingPage() {
  const { data } = useSuspenseQuery(preloadingGuideQueryOptions);

  return (
    <section className={classes.page}>
      <p className={classes.kicker}>{data.kicker}</p>
      <h1 className={classes.title}>{data.title}</h1>
      <p className={classes.lead}>{data.summary}</p>
      <ol className={classes.steps}>
        {data.steps.map((step) => (
          <li className={classes.step} key={step.title}>
            <strong>{step.title}</strong>
            <span>{step.detail}</span>
          </li>
        ))}
      </ol>
      <Link to="/" className={classes.buttonLink}>
        Back to the loaded overview
      </Link>
    </section>
  );
}
