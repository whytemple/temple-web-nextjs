import { describe, expect, it } from "vitest";
import {
  AVATAR_MAX_BYTES,
  avatarContentTypeOf,
  avatarKey,
  isAvatarKey,
  isAvatarKeyFor,
  validateAvatarFile,
} from "./avatar-rules";

describe("validateAvatarFile", () => {
  it("accepts png, jpeg and webp and names the extension from the type", () => {
    expect(validateAvatarFile({ contentType: "image/jpeg", sizeBytes: 1000 })).toEqual({
      ok: true,
      contentType: "image/jpeg",
      extension: "jpg",
    });
    expect(validateAvatarFile({ contentType: " IMAGE/PNG ", sizeBytes: 1 })).toMatchObject({ extension: "png" });
    expect(validateAvatarFile({ contentType: "image/webp", sizeBytes: 5 })).toMatchObject({ extension: "webp" });
  });
  it("refuses other types (svg can carry script) and anything empty or too big", () => {
    expect(validateAvatarFile({ contentType: "image/svg+xml", sizeBytes: 100 })).toEqual({
      ok: false,
      code: "file_type_not_allowed",
    });
    expect(validateAvatarFile({ contentType: "application/pdf", sizeBytes: 100 }).ok).toBe(false);
    expect(validateAvatarFile({ contentType: "image/png", sizeBytes: 0 })).toEqual({
      ok: false,
      code: "invalid_input",
    });
    expect(validateAvatarFile({ contentType: "image/png", sizeBytes: 1.5 })).toEqual({
      ok: false,
      code: "invalid_input",
    });
    expect(validateAvatarFile({ contentType: "image/png", sizeBytes: AVATAR_MAX_BYTES + 1 })).toEqual({
      ok: false,
      code: "file_too_large",
    });
    expect(validateAvatarFile({ contentType: "image/png", sizeBytes: AVATAR_MAX_BYTES }).ok).toBe(true);
  });
});

describe("avatar keys", () => {
  const key = avatarKey("user1", "abc", "jpg");
  it("lives in the learner's own folder", () => {
    expect(key).toBe("avatars/user1/abc.jpg");
    expect(isAvatarKeyFor("user1", key)).toBe(true);
    expect(isAvatarKeyFor("user2", key)).toBe(false);
    expect(isAvatarKeyFor("user1", "avatars/user1/../user2/x.jpg")).toBe(false);
    expect(isAvatarKeyFor("user1", "avatars/user1/x.svg")).toBe(false);
  });
  it("tells our pictures from anything else in the image column", () => {
    expect(isAvatarKey(key)).toBe(true);
    expect(isAvatarKey("https://example.com/a.png")).toBe(false);
    expect(isAvatarKey(null)).toBe(false);
  });
  it("reads the content type from the extension", () => {
    expect(avatarContentTypeOf("avatars/u/x.JPG")).toBe("image/jpeg");
    expect(avatarContentTypeOf("avatars/u/x")).toBeUndefined();
  });
});
