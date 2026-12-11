"use client";

import { LogOut } from "lucide-react";
import { useLogout } from "@/components/site/user-menu";

export function LogoutButton() {
  const { run, pending } = useLogout();
  return (
    <button
      type="button"
      onClick={run}
      disabled={pending}
      aria-label="Log out"
      className="grid size-11 shrink-0 place-items-center rounded-full text-sun-500 transition-colors hover:bg-brand-900 hover:text-sun-300 disabled:opacity-50"
    >
      <LogOut className="size-[18px]" aria-hidden />
    </button>
  );
}
