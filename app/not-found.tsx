import type { Metadata } from "next";

export const metadata: Metadata = { title: "Page not found · Fresh Tints" };

// Plain links, because the homepage is a static document served by route.ts.
export default function NotFound() {
  return <main className="gate">
    {/* eslint-disable @next/next/no-html-link-for-pages, @next/next/no-img-element */}
    <a className="brand" href="/" aria-label="FreshTints home"><img src="/mark.svg" alt=""/>FRESH<span>TINTS</span></a>
    <section className="lost">
      <strong aria-hidden="true">404</strong>
      <h1>This page isn’t here</h1>
      <p>The link may be out of date, or the address may have a typo.</p>
      <div className="row"><a className="primary" href="/">Go to homepage</a><a className="outline" href="/#quote">Get a quote</a></div>
    </section>
  </main>;
}
