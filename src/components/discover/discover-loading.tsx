"use client";

import { useSyncExternalStore } from "react";
import { ChatSkeleton } from "./chat-skeleton";
import { reportBuildingNow } from "./report-building-flag";
import { FinishingScreen } from "./status-screens";

const subscribe = () => () => {};

/**
 * The loading screen of /discover. Almost always the chat skeleton. But a learner who has just finished the questions
 * and opens Career Discovery while the report is still being built is not starting a chat, so they see the
 * "Building your report" screen (the same one the quiz shows) until the page decides where to send them. The server
 * render and the first client render both show the skeleton, so nothing mismatches; the screen swaps right after.
 */
export function DiscoverLoadingScreen() {
  const building = useSyncExternalStore(subscribe, reportBuildingNow, () => false);
  if (!building) return <ChatSkeleton />;
  return (
    <div className="mx-auto w-full max-w-3xl px-4.5 pt-6 pb-16 sm:px-6 sm:pt-8 sm:pb-24">
      <FinishingScreen />
    </div>
  );
}
