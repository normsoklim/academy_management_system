import { afterEach, expect, it, vi } from "vitest";

import { changeStore, readStore } from "./shared-read";

afterEach(() => vi.unstubAllGlobals());

it("shares a read on its way, gives everyone their own copy, and reads again after a change", async () => {
  let list = [1];
  const answers: (() => void)[] = [];
  const fetch = vi.fn((_url: string, init?: RequestInit) => {
    if (init?.method === "PUT") {
      list = [1, 2];
      return Promise.resolve(Response.json(null));
    }
    const body = { list };
    return new Promise<Response>((done) => answers.push(() => done(Response.json(body))));
  });
  vi.stubGlobal("fetch", fetch);

  const first = readStore<{ list: number[] }>("/store");
  const second = readStore<{ list: number[] }>("/store");
  expect(fetch).toHaveBeenCalledTimes(1);

  // The first read is still on its way when the store changes.
  await changeStore("/store", { method: "PUT" });
  const third = readStore<{ list: number[] }>("/store");
  answers.forEach((answer) => answer());

  const [a, b] = await Promise.all([first, second]);
  a!.list.push(9);
  expect(b).toEqual({ list: [1] });
  expect(await third).toEqual({ list: [1, 2] });
});
