import { describe, expect, it } from "vitest";
import { classroomWorkUrl } from "../classroom-url";

describe("classroomWorkUrl", () => {
  it("writes both ids as url-safe base64 without padding", () => {
    expect(classroomWorkUrl("893712890019", "901786876250")).toBe(
      "https://classroom.google.com/c/ODkzNzEyODkwMDE5/a/OTAxNzg2ODc2MjUw/details"
    );
  });
});
