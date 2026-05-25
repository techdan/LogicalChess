import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Annotation Review",
  description:
    "Internal review tool: walk every validator-surfaced annotation bug with side-by-side current/proposed boards and per-bug decisions.",
};

export default function ReviewLayout({ children }: { children: React.ReactNode }) {
  return children;
}
