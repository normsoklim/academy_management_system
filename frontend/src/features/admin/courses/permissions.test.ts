import { describe, expect, it } from "vitest";

import {
  canArchiveCourse,
  canDeleteCourse,
  canEditCourse,
  canPublishCourse,
  readOnlyReason,
} from "./permissions";

describe("admin course permissions (D4)", () => {
  it("lets Coordinators edit drafts only", () => {
    expect(canEditCourse("coordinator", "draft")).toBe(true);
    expect(canEditCourse("coordinator", "published")).toBe(false);
    expect(canEditCourse("coordinator", "archived")).toBe(false);
    expect(readOnlyReason("coordinator", "published")).toBe("coordinatorPublished");
    expect(readOnlyReason("coordinator", "archived")).toBe("coordinatorArchived");
  });

  it("lets Admins edit drafts and published courses, not archived ones", () => {
    expect(canEditCourse("admin", "draft")).toBe(true);
    expect(canEditCourse("admin", "published")).toBe(true);
    expect(canEditCourse("admin", "archived")).toBe(false);
    expect(readOnlyReason("admin", "archived")).toBe("archived");
  });

  it("lets only Admins publish drafts and archive courses", () => {
    expect(canPublishCourse("admin", "draft")).toBe(true);
    expect(canPublishCourse("admin", "published")).toBe(false);
    expect(canPublishCourse("coordinator", "draft")).toBe(false);
    expect(canArchiveCourse("admin", "draft")).toBe(true);
    expect(canArchiveCourse("admin", "published")).toBe(true);
    expect(canArchiveCourse("admin", "archived")).toBe(false);
    expect(canArchiveCourse("coordinator", "draft")).toBe(false);
  });

  it("lets only Admins delete courses and blocks students", () => {
    expect(canDeleteCourse("admin")).toBe(true);
    expect(canDeleteCourse("coordinator")).toBe(false);
    expect(canEditCourse("student", "draft")).toBe(false);
    expect(canPublishCourse("student", "draft")).toBe(false);
    expect(canArchiveCourse("student", "draft")).toBe(false);
  });
});
