import { describe, expect, it } from "vitest";
import { districtName } from "../district";

describe("districtName", () => {
  it("names the demo district", () => {
    expect(districtName("gedu.demo.edstitch.com")).toBe("Quillmont District");
    expect(districtName("GEDU.demo.edstitch.com")).toBe("Quillmont District");
  });
  it("falls back for unknown or missing domains", () => {
    expect(districtName("other.org")).toBe("My district");
    expect(districtName(null)).toBe("My district");
  });
});
