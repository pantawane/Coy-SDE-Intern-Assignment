import { test as base, expect } from "@playwright/test";
import { fork } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
export { expect };
export const test = base.extend({
  baseURL: async ({}, use) => {
    const directory = mkdtempSync(join(tmpdir(), "coy-review-"));
    const child = fork(resolve("tests/serve.ts"), [], {
      execArgv: ["--import", "tsx"],
      env: { ...process.env, COY_DB_PATH: join(directory, "demo.db") },
    });
    const closed = new Promise<void>((done) =>
      child.once("exit", () => done()),
    );
    try {
      const port = await new Promise<number>((done, fail) => {
        child.once("message", (value) =>
          typeof value === "number"
            ? done(value)
            : fail(Error("Invalid test port")),
        );
        child.once("error", fail);
        child.once("exit", (code) =>
          fail(Error("Test server exited: " + code)),
        );
      });
      await use("http://127.0.0.1:" + port);
    } finally {
      if (child.connected) child.disconnect();
      if (child.exitCode === null) child.kill();
      await closed;
      rmSync(directory, {
        recursive: true,
        force: true,
        maxRetries: 5,
        retryDelay: 150,
      });
    }
  },
});
