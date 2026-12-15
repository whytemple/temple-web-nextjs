import { DiscoverLoadingScreen } from "@/components/discover/discover-loading";

// Shown the moment someone opens /discover (Start on the home page, or Career Discovery in the menu), before the page
// has finished loading, so the screen is never blank. Which screen it is depends on this browser (see the component).
export default function DiscoverLoading() {
  return <DiscoverLoadingScreen />;
}
