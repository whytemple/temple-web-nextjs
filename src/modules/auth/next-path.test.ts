import { describe, expect, it } from "vitest";
import { maySkipLogin, safeNextPath } from "./next-path";

describe("safeNextPath", () => {
  it("keeps same-site relative paths with query", () => {
    expect(safeNextPath("/discover")).toBe("/discover");
    expect(safeNextPath("/learn/leadership?lesson=2")).toBe("/learn/leadership?lesson=2");
    expect(safeNextPath("/")).toBe("/");
    expect(safeNextPath("/learn/a%2Fb")).toBe("/learn/a%2Fb"); // encoded slash deeper in the path is fine
    expect(safeNextPath("/my-self/../discover")).toBe("/discover");
  });

  it.each([
    "https://evil.example/x",
    "//evil.example",
    "/\\evil.example",
    "/.//evil.example",
    "/a/..//evil.example",
    "/%2e//evil.example",
    "/a/%2e%2e//evil.example",
    "/%5Cevil.example",
    "/%5cevil.example",
    "/%2Fevil.example",
    "/admin/login/",
    "/Login",
    "/ADMIN/LOGIN",
    "javascript:alert(1)",
    "discover",
    "/ok\nSet-Cookie: a=b",
    "/login",
    "/login/verify",
    "/admin/login",
    "",
  ])("falls back for %j", (raw) => {
    expect(safeNextPath(raw)).toBe("/discover");
  });

  it("never returns the admin login page, and keeps other admin paths", () => {
    expect(safeNextPath("/admin/login", "/admin/callbacks")).toBe("/admin/callbacks");
    expect(safeNextPath("/admin/users?page=2", "/admin/callbacks")).toBe("/admin/users?page=2");
  });

  it("falls back for null and undefined, and honours a custom fallback", () => {
    expect(safeNextPath(null)).toBe("/discover");
    expect(safeNextPath(undefined, "/my-self")).toBe("/my-self");
  });
});

describe("maySkipLogin", () => {
  it("never skips when nobody is logged in", () => {
    expect(maySkipLogin(undefined, "/discover")).toBe(false);
  });
  it("skips for a learner going to a learner page, and for an admin going anywhere", () => {
    expect(maySkipLogin("learner", "/discover")).toBe(true);
    expect(maySkipLogin("admin", "/admin/callbacks")).toBe(true);
    expect(maySkipLogin("admin", "/discover")).toBe(true);
  });
  it("shows the form to a learner sent to the admin area, so an admin number can log in", () => {
    expect(maySkipLogin("learner", "/admin/callbacks")).toBe(false);
    expect(maySkipLogin("learner", "/admin")).toBe(false);
    expect(maySkipLogin("learner", "/admin?x=1")).toBe(false);
    // A path that only starts with the letters "admin" is not the admin area.
    expect(maySkipLogin("learner", "/administration")).toBe(true);
  });
});
