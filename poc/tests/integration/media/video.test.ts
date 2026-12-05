import assert from "node:assert/strict";
import {
  mkdtemp,
  readFile,
  readdir,
  rm,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  test,
  type TestContext,
} from "node:test";
import { runProcess } from "../../../src/process/run-process.js";
import {
  inspectVideo,
  prepareVideo,
} from "../../../src/media/video.js";

/**
 * Crea un directorio temporal independiente
 * y garantiza su limpieza al finalizar la prueba.
 */
async function createTestDirectory(context: TestContext): Promise<string> {
  const directory = await mkdtemp(
    join(tmpdir(), "kinetik-video-test-"),
  );

  context.after(async () => {
    await rm(directory, {
      recursive: true,
      force: true,
      maxRetries: 5,
      retryDelay: 100,
    });
  });

  return directory;
}

/**
 * Genera un video horizontal de cuatro segundos
 * a 25 FPS con una pista de audio sintética.
 */
async function createLandscapeVideo(outputPath: string): Promise<void> {
  await runProcess("ffmpeg", [
    "-hide_banner",
    "-loglevel", "error",
    "-nostdin",
    "-n",

    "-f", "lavfi",
    "-i", "testsrc2=size=320x180:rate=25",

    "-f", "lavfi",
    "-i", "sine=frequency=440:sample_rate=48000",

    "-t", "4",

    "-vf", "setsar=1",

    "-c:v", "libx264",
    "-preset", "fast",
    "-crf", "18",
    "-pix_fmt", "yuv420p",

    "-c:a", "aac",
    "-b:a", "128k",

    "-movflags", "+faststart",

    outputPath,
  ]);
}

test("inspectVideo returns normalized metadata", async (t) => {
  const directory = await createTestDirectory(t);
  const input = join(directory, "input.mp4");

  await createLandscapeVideo(input);

  const metadata = await inspectVideo(input);

  assert.equal(metadata.width, 320);
  assert.equal(metadata.height, 180);
  assert.equal(metadata.aspectRatio, 320 / 180);
  assert.equal(metadata.durationSeconds, 4);
  assert.equal(metadata.fps, 25);
  assert.equal(metadata.frameCount, 100);
  assert.equal(metadata.codec, "h264");
  assert.equal(metadata.pixelFormat, "yuv420p");
  assert.equal(metadata.hasAudio, true);
  assert.ok(metadata.sizeBytes > 0);
});

test("prepareVideo supports contain and normalizes output", async (t) => {
  const directory = await createTestDirectory(t);
  const input = join(directory, "input.mp4");
  const output = join(directory, "contain.mp4");

  await createLandscapeVideo(input);

  const result = await prepareVideo(input, output, {
    width: 180,
    height: 320,
    startSeconds: 1,
    durationSeconds: 2,
    fps: 30,
    fit: "contain",
    backgroundColor: "#000000",
  });

  assert.equal(result.width, 180);
  assert.equal(result.height, 320);
  assert.equal(result.durationSeconds, 2);
  assert.equal(result.fps, 30);
  assert.equal(result.frameCount, 60);
  assert.equal(result.codec, "h264");
  assert.equal(result.pixelFormat, "yuv420p");
  assert.equal(result.hasAudio, false);
  assert.equal(result.fit, "contain");
  assert.equal(result.startSeconds, 1);

  const metadata = await inspectVideo(output);

  assert.equal(metadata.width, 180);
  assert.equal(metadata.height, 320);
  assert.equal(metadata.frameCount, 60);
});

test("prepareVideo supports cover", async (t) => {
  const directory = await createTestDirectory(t);
  const input = join(directory, "input.mp4");
  const output = join(directory, "cover.mp4");

  await createLandscapeVideo(input);

  const result = await prepareVideo(input, output, {
    width: 180,
    height: 320,
    durationSeconds: 2,
    fps: 30,
    fit: "cover",
  });

  assert.equal(result.width, 180);
  assert.equal(result.height, 320);
  assert.equal(result.aspectRatio, 180 / 320);
  assert.equal(result.durationSeconds, 2);
  assert.equal(result.frameCount, 60);
  assert.equal(result.fit, "cover");
});

test("prepareVideo applies default options", async (t) => {
  const directory = await createTestDirectory(t);
  const input = join(directory, "input.mp4");
  const output = join(directory, "default.mp4");

  await createLandscapeVideo(input);

  const result = await prepareVideo(input, output, {
    width: 320,
    height: 180,
    durationSeconds: 2,
  });

  assert.equal(result.fit, "contain");
  assert.equal(result.fps, 30);
  assert.equal(result.startSeconds, 0);
  assert.equal(result.frameCount, 60);
  assert.equal(result.hasAudio, false);
});

test("prepareVideo rejects invalid target dimensions", async (t) => {
  const directory = await createTestDirectory(t);
  const input = join(directory, "input.mp4");
  const output = join(directory, "output.mp4");

  await createLandscapeVideo(input);

  for (const width of [0, -2, 181, 1.5, 4098, NaN]) {
    await assert.rejects(
      prepareVideo(input, output, {
        width,
        height: 320,
        durationSeconds: 2,
      }),
      /Invalid target dimensions/,
    );
  }
});

test("prepareVideo rejects invalid frame rates", async (t) => {
  const directory = await createTestDirectory(t);
  const input = join(directory, "input.mp4");
  const output = join(directory, "output.mp4");

  await createLandscapeVideo(input);

  for (const fps of [0, -1, 29.97, 61, NaN]) {
    await assert.rejects(
      prepareVideo(input, output, {
        width: 180,
        height: 320,
        durationSeconds: 2,
        fps,
      }),
      /Invalid target frame rate/,
    );
  }
});

test("prepareVideo rejects invalid temporal segments", async (t) => {
  const directory = await createTestDirectory(t);
  const input = join(directory, "input.mp4");
  const output = join(directory, "output.mp4");

  await createLandscapeVideo(input);

  await assert.rejects(
    prepareVideo(input, output, {
      width: 180,
      height: 320,
      startSeconds: -1,
      durationSeconds: 2,
    }),
    /Invalid video start time/,
  );

  await assert.rejects(
    prepareVideo(input, output, {
      width: 180,
      height: 320,
      durationSeconds: 0,
    }),
    /Invalid video duration/,
  );

  await assert.rejects(
    prepareVideo(input, output, {
      width: 180,
      height: 320,
      startSeconds: 3,
      durationSeconds: 2,
    }),
    /Requested video segment exceeds source duration/,
  );
});

test("prepareVideo rejects durations not aligned with frames", async (t) => {
  const directory = await createTestDirectory(t);
  const input = join(directory, "input.mp4");
  const output = join(directory, "output.mp4");

  await createLandscapeVideo(input);

  await assert.rejects(
    prepareVideo(input, output, {
      width: 180,
      height: 320,
      durationSeconds: 1.01,
      fps: 30,
    }),
    /Video duration must align with whole output frames/,
  );
});

test("prepareVideo rejects invalid background colors", async (t) => {
  const directory = await createTestDirectory(t);
  const input = join(directory, "input.mp4");
  const output = join(directory, "output.mp4");

  await createLandscapeVideo(input);

  await assert.rejects(
    prepareVideo(input, output, {
      width: 180,
      height: 320,
      durationSeconds: 2,
      backgroundColor: "invalid",
    }),
    /Invalid background color/,
  );
});

test("inspectVideo rejects unsupported extensions", async (t) => {
  const directory = await createTestDirectory(t);
  const input = join(directory, "input.webm");

  await assert.rejects(
    inspectVideo(input),
    /Input video must use the .mp4 extension/,
  );
});

test("prepareVideo protects originals and existing outputs", async (t) => {
  const directory = await createTestDirectory(t);
  const input = join(directory, "input.mp4");
  const output = join(directory, "output.mp4");

  await createLandscapeVideo(input);

  const originalBefore = await readFile(input);

  await prepareVideo(input, output, {
    width: 180,
    height: 320,
    durationSeconds: 2,
  });

  const outputBefore = await readFile(output);

  await assert.rejects(
    prepareVideo(input, output, {
      width: 320,
      height: 180,
      durationSeconds: 2,
    }),
    { code: "EEXIST" },
  );

  assert.deepEqual(
    await readFile(input),
    originalBefore,
  );

  assert.deepEqual(
    await readFile(output),
    outputBefore,
  );

  const entries = await readdir(directory);

  assert.deepEqual(
    entries.sort(),
    ["input.mp4", "output.mp4"],
  );
});
