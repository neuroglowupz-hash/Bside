import { NOW_FIELDS, type RightNow as Now } from "@/lib/types";

/** A little index card that changes often, so there is a reason to look again. */
export function RightNow({ now }: { now: Now | undefined }) {
  const filled = NOW_FIELDS.filter((f) => now?.[f.key]?.trim());
  if (!filled.length) return null;
  return (
    <section className="right-now cut" aria-label="Right now">
      <h2>Right now</h2>
      <dl>
        {filled.map((f) => (
          <div key={f.key}>
            <dt>{f.name}</dt>
            <dd>{now![f.key]}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
