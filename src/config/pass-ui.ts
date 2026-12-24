import { env } from "@/lib/env";

/** Server only: whether the Phase 1B Pass screens are on (PASS_UI, display only; see .env.example). */
export function passUiOn(): boolean {
  return env.PASS_UI === "on";
}
