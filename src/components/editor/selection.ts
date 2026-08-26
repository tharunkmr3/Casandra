import type { SectionKey } from "@/lib/types";

export type Selection =
  | { kind: "profile" }
  | { kind: "section"; key: SectionKey }
  | { kind: "role"; id: string }
  | { kind: "project"; id: string }
  | { kind: "education"; id: string }
  | { kind: "skillGroup"; id: string }
  | { kind: "point"; id: string }
  | { kind: "custom"; id: string }
  | { kind: "text"; id: string }
  | { kind: "profileContact"; id: "location" | "phone" | "row" }
  | { kind: "profileLink"; id: string };
