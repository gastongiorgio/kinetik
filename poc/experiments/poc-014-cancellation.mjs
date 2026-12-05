import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, stat, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";

import {
  runProcess,
  ProcessCancelledError
} from "../src/process/run-process.ts";

const outputsDir = fileURLToPath(
  new URL("../outputs/", import.meta.url)
);

const sourcePath = join(outputsDir, "media-safe-area-audio-v3.mp4");

/**
 * Calcula una huella para verificar la integridad del recurso.
 */
async function calculateHash(path) {
  const content = await readFile(path);

  return createHash("sha256").update(content).digest("hex");
}

/**
 * Comprueba la existencia de un proceso sin terminarlo.
 */
function isProcessAlive(pid) {
  try {
    process.kill(pid, 0);

    return true;
  } catch (error) {
    if (error.code === "ESRCH") {
      return false;
    }

    throw error;
  }
}

/**
 * Espera una condición durante un tiempo limitado.
 */
async function waitUntil(condition, timeoutMs) {
  const deadline = performance.now() + timeoutMs;

  while (performance.now() < deadline) {
    if (await condition()) {
      return;
    }

    await delay(200);
  }

  throw new Error("Verification timed out.");
}

// Proceso intermediario que inicia una operación real de FFmpeg.
const workerScript = `
const { spawn } = require("node:child_process");
const { writeFileSync, renameSync } = require("node:fs");

const [sourcePath, partialPath, pidsPath] = process.argv.slice(1);

const child = spawn("ffmpeg", [
  "-hide_banner",
  "-nostdin",
  "-loglevel", "error",
  "-n",
  "-re",
  "-stream_loop", "2",
  "-i", sourcePath,
  "-t", "30",
  "-map", "0:v:0",
  "-an",
  "-vf", "scale=720:1280",
  "-c:v", "libx264",
  "-preset", "ultrafast",
  "-pix_fmt", "yuv420p",
  "-flush_packets", "1",
  "-f", "mpegts",
  partialPath
], {
  shell: false,
  windowsHide: true,
  stdio: ["ignore", "inherit", "inherit"]
});

child.once("spawn", () => {
  const data = JSON.stringify({
    parentPid: process.pid,
    ffmpegPid: child.pid
  });

  writeFileSync(pidsPath + ".tmp", data, { flag: "wx" });
  renameSync(pidsPath + ".tmp", pidsPath);
});

child.once("error", error => {
  console.error(error);
  process.exitCode = 1;
});

child.once("close", code => {
  process.exitCode = code ?? 1;
});
`;

async function main() {
  assert.equal(process.platform, "win32");
  assert.ok(existsSync(sourcePath), "Source video not found.");

  const originalHash = await calculateHash(sourcePath);

  // Reserva un directorio exclusivo para esta ejecución.
  const outputDirectory = await mkdtemp(
    join(outputsDir, "cancellation-test-")
  );

  const partialPath = join(outputDirectory, "partial.ts");
  const pidsPath = join(outputDirectory, "processes.json");
  const reportPath = join(outputDirectory, "report.json");

  console.log("Kinetik - Process Cancellation Test");
  console.log("-----------------------------------");
  console.log(`Source: ${sourcePath}`);
  console.log(`Output: ${outputDirectory}`);
  console.log(`Original SHA-256: ${originalHash}`);

  const controller = new AbortController();

  let completed = false;

  const execution = runProcess(process.execPath, [
    "-e",
    workerScript,
    sourcePath,
    partialPath,
    pidsPath
  ], {
    signal: controller.signal
  }).then(
    result => ({ result }),
    error => ({ error })
  ).finally(() => {
    completed = true;
  });

  try {
    console.log("\n[1/5] Waiting for active processing...");

    await waitUntil(async () => {
      assert.ok(!completed, "Process finished before cancellation.");

      if (!existsSync(pidsPath) || !existsSync(partialPath)) {
        return false;
      }

      return (await stat(partialPath)).size > 0;
    }, 12000);

    const pids = JSON.parse(await readFile(pidsPath, "utf8"));

    const { parentPid, ffmpegPid } = pids;

    assert.ok(Number.isSafeInteger(parentPid) && parentPid > 0);
    assert.ok(Number.isSafeInteger(ffmpegPid) && ffmpegPid > 0);
    assert.notEqual(parentPid, ffmpegPid);

    const partialBytes = (await stat(partialPath)).size;

    assert.ok(isProcessAlive(parentPid));
    assert.ok(isProcessAlive(ffmpegPid));

    console.log(`Parent PID: ${parentPid}`);
    console.log(`FFmpeg PID: ${ffmpegPid}`);
    console.log(`Partial file: ${partialBytes} bytes`);

    console.log("\n[2/5] Requesting cancellation...");

    const cancellationStarted = performance.now();

    controller.abort();

    const outcome = await execution;

    assert.ok(outcome.error instanceof ProcessCancelledError);
    assert.equal(outcome.error.pid, parentPid);

    const cancellationMs = Math.round(
      performance.now() - cancellationStarted
    );

    console.log(`Cancellation confirmed in ${cancellationMs} ms`);

    console.log("\n[3/5] Verifying process termination...");

    await waitUntil(() => {
      return !isProcessAlive(parentPid) && !isProcessAlive(ffmpegPid);
    }, 5000);

    assert.equal(isProcessAlive(parentPid), false);
    assert.equal(isProcessAlive(ffmpegPid), false);

    console.log("Parent process terminated.");
    console.log("FFmpeg process terminated.");

    console.log("\n[4/5] Removing partial output...");

    await rm(partialPath);

    assert.equal(existsSync(partialPath), false);

    console.log("Partial file removed.");

    console.log("\n[5/5] Verifying source integrity...");

    const finalHash = await calculateHash(sourcePath);

    assert.equal(finalHash, originalHash);

    const report = {
      status: "passed",
      sourcePath,
      parentPid,
      ffmpegPid,
      partialBytes,
      cancellationMs,
      parentAlive: false,
      ffmpegAlive: false,
      partialRemoved: true,
      sourcePreserved: true,
      originalHash,
      finalHash
    };

    await writeFile(
      reportPath,
      JSON.stringify(report, null, 2) + "\n",
      { encoding: "utf8", flag: "wx" }
    );

    console.log(JSON.stringify(report, null, 2));
    console.log(`\nReport: ${reportPath}`);
    console.log("Cancellation test passed.");
  } finally {
    if (!completed) {
      controller.abort();

      await execution;
    }
  }
}

main().catch(error => {
  console.error("\nCancellation test failed.");
  console.error(error);

  process.exitCode = 1;
});