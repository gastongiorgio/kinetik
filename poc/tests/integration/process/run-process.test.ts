import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import {
  runProcess,
  ProcessCancelledError
} from "../../../src/process/run-process.js";

test("captures stdout, stderr and successful exit code", async () => {
  const result = await runProcess(process.execPath, [
    "-e",
    'process.stdout.write("output"); process.stderr.write("diagnostic");'
  ]);

  assert.deepEqual(result, {
    stdout: "output",
    stderr: "diagnostic",
    exitCode: 0
  });
});

test("rejects unsuccessful process execution", async () => {
  await assert.rejects(
    () => runProcess(process.execPath, [
      "-e",
      'process.stderr.write("expected failure"); process.exitCode = 7;'
    ]),
    /code: 7[\s\S]*expected failure/
  );
});

test("rejects missing executables", async () => {
  await assert.rejects(
    () => runProcess(`${process.execPath}.kinetik-nonexistent`, []),
    { code: "ENOENT" }
  );
});

test("rejects pre-aborted execution without spawning a process", async () => {
  const controller = new AbortController();

  controller.abort();

  await assert.rejects(
    () => runProcess(`${process.execPath}.kinetik-nonexistent`, [], {
      signal: controller.signal
    }),
    ProcessCancelledError
  );
});

test("cancels an active process on Windows", {
  skip: process.platform !== "win32",
  timeout: 30000
}, async () => {
  const controller = new AbortController();

  const execution = runProcess(process.execPath, [
    "-e",
    "setTimeout(() => {}, 20000);"
  ], {
    signal: controller.signal
  });

  const verification = assert.rejects(
    execution,
    (error: unknown) => {
      assert.ok(error instanceof ProcessCancelledError);
      assert.ok(error.pid !== undefined);
      assert.ok(error.pid > 0);

      return true;
    }
  );

  await delay(500);

  controller.abort();

  await verification;
});