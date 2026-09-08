import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Logical Chess: Move by Move",
    template: "%s · Logical Chess",
  },
  description:
    "An interactive reader for Irving Chernev's Logical Chess: Move by Move. Step through every game with annotated boards, alternative lines, and side-by-side modern/original prose.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className="light"
      data-color-theme="orange"
      suppressHydrationWarning
    >
      <body className="antialiased">
        {children}
      </body>
    </html>
  );
}
