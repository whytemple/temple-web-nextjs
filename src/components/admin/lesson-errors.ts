import type { CatalogErrorCode } from "@/modules/catalog/types";

/** Plain-words text for each error code the lesson actions can return (the codes are the contract; the wording lives here). */
export const ERROR_TEXT: Partial<Record<CatalogErrorCode, string>> = {
  invalid_input: "Check the value and try again.",
  not_found: "This lesson no longer exists. Refresh the page.",
  no_video: "Upload a video first, then publish.",
  incomplete: "Add a description and at least one skill first.",
  last_published_lesson: "This is the last live lesson. Unpublish the course first.",
  invalid_state: "That changed in the meantime. Refresh the page and try again.",
  file_removed: "That video's file was already erased, so it cannot be made live.",
  rate_limited: "Too many previews in a short time. Wait a few minutes and try again.",
  unavailable: "Something went wrong on our side. Try again in a moment.",
};
