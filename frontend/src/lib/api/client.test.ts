import { afterEach, describe, expect, it, vi } from "vitest";

import { hasSessionHint, isProtectedPath, loginUrl } from "@/lib/auth/routes";

import { ApiError, apiFetch, getFeaturedCourses, getPublicTrainers } from "./client";
import { getQuote, type QuoteRequest } from "./phase2";

const json = (status: number, body: unknown = null) =>
  new Response(JSON.stringify(body), { status });

function mockFetch(responses: Record<string, number[]>) {
  const calls: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      calls.push(url);
      const status = responses[url].shift()!;
      return json(status, status === 200 ? { ok: true } : null);
    }),
  );
  return calls;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("apiFetch session refresh", () => {
  it("refreshes once on 401 and retries the request", async () => {
    const calls = mockFetch({ "/api/v1/me/profile": [401, 200], "/api/v1/auth/refresh": [200] });
    await expect(apiFetch("/me/profile")).resolves.toEqual({ ok: true });
    expect(calls).toEqual(["/api/v1/me/profile", "/api/v1/auth/refresh", "/api/v1/me/profile"]);
  });

  it("gives up after a failed refresh", async () => {
    const calls = mockFetch({ "/api/v1/me/profile": [401], "/api/v1/auth/refresh": [401] });
    await expect(apiFetch("/me/profile")).rejects.toEqual(new ApiError(401, null));
    expect(calls).toEqual(["/api/v1/me/profile", "/api/v1/auth/refresh"]);
  });

  it("reports an outage during refresh instead of a signed-out session", async () => {
    mockFetch({ "/api/v1/me/profile": [401], "/api/v1/auth/refresh": [502] });
    await expect(apiFetch("/me/profile")).rejects.toEqual(new ApiError(502, null));
  });

  it("shares one refresh between parallel 401s", async () => {
    const calls = mockFetch({
      "/api/v1/a": [401, 200],
      "/api/v1/b": [401, 200],
      "/api/v1/auth/refresh": [200],
    });
    await Promise.all([apiFetch("/a"), apiFetch("/b")]);
    expect(calls.filter((c) => c === "/api/v1/auth/refresh")).toHaveLength(1);
  });

  it("refreshes before logging out, so an expired session still ends", async () => {
    const calls = mockFetch({ "/api/v1/auth/logout": [401, 200], "/api/v1/auth/refresh": [200] });
    await apiFetch("/auth/logout", { method: "POST" });
    expect(calls).toEqual(["/api/v1/auth/logout", "/api/v1/auth/refresh", "/api/v1/auth/logout"]);
  });

  it("does not refresh for a wrong login", async () => {
    const calls = mockFetch({ "/api/v1/auth/login": [401] });
    await expect(apiFetch("/auth/login")).rejects.toBeInstanceOf(ApiError);
    expect(calls).toEqual(["/api/v1/auth/login"]);
  });

  it.each(["POST", "PUT", "PATCH", "DELETE"])(
    "sends a %s only once when the network fails, so nothing is paid twice",
    async (method) => {
      vi.useFakeTimers();
      const send = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));
      vi.stubGlobal("fetch", send);
      const failed = expect(apiFetch("/payments", { method })).rejects.toThrow("Failed to fetch");
      await vi.runAllTimersAsync();
      await failed;
      expect(send).toHaveBeenCalledTimes(1);
    },
  );

  it("asks for a price again after a network failure, but not after an answer", async () => {
    vi.useFakeTimers();
    const send = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce(json(200, { quote: null }))
      .mockResolvedValueOnce(json(500));
    vi.stubGlobal("fetch", send);
    const body: QuoteRequest = { kind: "enrollment", courseCode: "AI2601-101" };
    const quote = getQuote(body);
    await vi.runAllTimersAsync();
    await expect(quote).resolves.toEqual({ quote: null });
    expect(send).toHaveBeenCalledTimes(2);
    await expect(getQuote(body)).rejects.toEqual(new ApiError(500, null));
    expect(send).toHaveBeenCalledTimes(3);
  });

  it("retries once on network failure", async () => {
    const calls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        calls.push(url);
        if (calls.length === 1) throw new TypeError("Failed to fetch");
        return json(200, { ok: true });
      }),
    );
    await expect(apiFetch("/me/profile")).resolves.toEqual({ ok: true });
    expect(calls).toEqual(["/api/v1/me/profile", "/api/v1/me/profile"]);
  });
});

describe("typed client", () => {
  it("loads the featured course from GET /api/courses", async () => {
    const calls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        calls.push(url);
        return json(200, {
          courses: [{ code: "AI2602-101", title: "Double Your Productivity With AI" }],
        });
      }),
    );
    const { courses } = await getFeaturedCourses();
    expect(calls).toEqual(["/api/v1/courses"]);
    expect(courses[0]).toEqual({
      code: "AI2602-101",
      title: "Double Your Productivity With AI",
    });
  });

  it("rejects a public payload without the expected list", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json(200, { success: true, data: [{ id: "trainer-1" }] })),
    );

    await expect(getPublicTrainers()).rejects.toEqual(
      new ApiError(502, { success: true, data: [{ id: "trainer-1" }] }),
    );
  });
});

describe("protected paths", () => {
  it("covers account pages in both locales and the admin portal", () => {
    for (const p of [
      "/account",
      "/en/account",
      "/km/account/enrollments",
      "/learn",
      "/km/learn/library",
      "/admin",
      "/admin/courses",
    ]) {
      expect(isProtectedPath(p)).toBe(true);
    }
    for (const p of ["/en", "/en/accounting", "/en/learning", "/km/login", "/administrator"]) {
      expect(isProtectedPath(p)).toBe(false);
    }
  });

  it("sends people back to the page they asked for, in their language", () => {
    expect(loginUrl("/km/account", "?tab=1")).toBe("/km/login?next=%2Fkm%2Faccount%3Ftab%3D1");
    expect(loginUrl("/admin")).toBe("/en/login?next=%2Fadmin");
  });

  it("reads the session hint only from its own cookie", () => {
    expect(hasSessionHint("aa_session=1")).toBe(true);
    expect(hasSessionHint("locale=en; aa_session=1; other=x")).toBe(true);
    expect(hasSessionHint("")).toBe(false);
    expect(hasSessionHint("other_session=1; my_aa_session=1")).toBe(false);
  });
});
