import { describe, expect, it } from "vitest";
import { cta, pageFor } from "./analytics-names";

describe("pageFor", () => {
  it("maps each learner route to its fixed page name", () => {
    expect(pageFor("/")).toEqual({ page: "home" });
    expect(pageFor("/discover")).toEqual({ page: "discover" });
    expect(pageFor("/discover/report")).toEqual({ page: "report" });
    expect(pageFor("/learn")).toEqual({ page: "courses" });
    expect(pageFor("/login")).toEqual({ page: "login" });
    expect(pageFor("/my-self")).toEqual({ page: "my_learning" });
  });

  it("gives the slug of a course page for the server to check, and ignores a trailing slash", () => {
    expect(pageFor("/learn/data-basics")).toEqual({ page: "course", courseSlug: "data-basics" });
    expect(pageFor("/learn/data-basics/")).toEqual({ page: "course", courseSlug: "data-basics" });
  });

  it("marks admin screens (never counted) and anything else as other", () => {
    expect(pageFor("/admin").page).toBe("admin");
    expect(pageFor("/admin/users").page).toBe("admin");
    expect(pageFor("/administrator").page).toBe("other");
    expect(pageFor("/learn/a/b").page).toBe("other");
    expect(pageFor("/9876543210").page).toBe("other");
  });
});

describe("cta", () => {
  it("is a data attribute to spread on any element", () => {
    expect(cta("home_hero_start")).toEqual({ "data-cta": "home_hero_start" });
  });
});
