import { ChatSkeleton } from "@/components/discover/chat-skeleton";

// Shown the moment someone taps "Start" on the home page, before the quiz page has finished loading, so the screen is
// never blank.
export default function DiscoverLoading() {
  return <ChatSkeleton />;
}
