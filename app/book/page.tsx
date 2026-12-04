import type { Metadata } from "next";
import { SnapmeForm } from "@/components/analytics/SnapmeForm";
import { PageHero } from "@/components/hx/PageHero";
import { delay } from "@/components/hx/Blocks";
import { ReviewsCompact } from "@/components/hx/Reviews";
import { JsonLd, breadcrumbLd } from "@/lib/jsonld";
import { FIRM } from "@/content/firm";

export const metadata: Metadata = {
  title: "Book a free consult",
  description:
    "Book a free consult with Hexona. Tell us about your business and we will show you which AI employee would increase its value first.",
  alternates: { canonical: "/book" },
};

/** SnapMe consult form (replaced the GHL calendar, Dec 2026). */
const SNAPME_FORM = "untitled-2s5j53u";

const NEXT = [
  {
    term: "Send the form",
    detail:
      "It takes about a minute. We reply within one business day, a real person, not a sequence. If we are not the right fit, we say so.",
  },
  {
    term: "A free consult call",
    detail:
      "We look at how calls, leads and admin run today and where the money is going missing.",
  },
  {
    term: "A clear recommendation",
    detail:
      "Which AI employee to start with, what it would change, and a fixed scope and price. No obligation.",
  },
];

export default function BookPage() {
  const trail = [
    { name: "Home", path: "/" },
    { name: "Book a free consult", path: "/book" },
  ];
  return (
    <div className="hx">
      <JsonLd data={breadcrumbLd(trail)} />
      <PageHero
        trail={trail}
        eyebrow="Free consult"
        title={
          <>
            Let&rsquo;s find what&rsquo;s holding your{" "}
            <span className="hx-mark">value back.</span>
          </>
        }
        answer="Tell us a little about your business in the form below. We reply within one business day to set up a free consult and look at how your calls, leads and admin run today."
      />

      <section aria-label="Request a consult" className="hx-wrap pb-28">
        <div className="grid gap-12 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
          <div className="min-w-0">
            <div
              id="consult-form"
              className="overflow-hidden rounded-3xl p-3 sm:p-6"
              style={{
                background: "#FFFFFF",
                border: "1px solid var(--hx-line)",
                boxShadow: "var(--hx-shadow-2)",
              }}
            >
              <SnapmeForm slug={SNAPME_FORM} />
              <noscript>
                <p className="m-0 p-4">
                  Email{" "}
                  <a className="hx-link" href={`mailto:${FIRM.email}`}>
                    {FIRM.email}
                  </a>{" "}
                  and we will reply within one business day.
                </p>
              </noscript>
            </div>
          </div>
          <aside
            data-enter="up"
            style={delay(120)}
            className="grid gap-10"
          >
            <div>
              <h2 className="hx-h3 m-0">What happens next</h2>
              <ol className="m-0 mt-6 flex list-none flex-col gap-4 p-0">
                {NEXT.map((n, i) => (
                  <li
                    key={n.term}
                    className="flex gap-4 rounded-2xl p-5"
                    style={{
                      background:
                        i % 2 ? "var(--hx-mist)" : "var(--hx-cyan-soft)",
                    }}
                  >
                    <span
                      className="hx-serif flex h-9 w-9 flex-none items-center justify-center rounded-full text-[17px]"
                      style={{ background: "var(--hx-teal)", color: "#FFFFFF" }}
                    >
                      {i + 1}
                    </span>
                    <span>
                      <span className="block text-[17px] font-semibold">
                        {n.term}
                      </span>
                      <span
                        className="mt-1 block text-[15px] leading-relaxed"
                        style={{ color: "var(--hx-ink-2)" }}
                      >
                        {n.detail}
                      </span>
                    </span>
                  </li>
                ))}
              </ol>
            </div>
            <div>
              <ReviewsCompact />
              <p
                className="m-0 mt-6 text-[15px]"
                style={{ color: "var(--hx-ink-3)" }}
              >
                Rather email?{" "}
                <a className="hx-link" href={`mailto:${FIRM.email}`}>
                  {FIRM.email}
                </a>
              </p>
            </div>
          </aside>
        </div>
      </section>
    </div>
  );
}
