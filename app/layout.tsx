import type { Metadata } from "next";
import "./globals.css";
import theme from "./theme.js?raw";

export const metadata: Metadata = {
  title: "Appointments · Fresh Tints",
  description: "Manage ceramic tint appointments at Fresh Tints in Costa Mesa.",
  robots: { index: false, follow: false },
  icons: { icon: "/mark.svg" },
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return <html lang="en" suppressHydrationWarning>
    <head>
      <link rel="stylesheet" href="/theme.css?v=12" />
      <script dangerouslySetInnerHTML={{__html: theme}} />
      <script src="/ink.js?v=1" defer />
    </head>
    <body>{children}</body>
  </html>;
}
