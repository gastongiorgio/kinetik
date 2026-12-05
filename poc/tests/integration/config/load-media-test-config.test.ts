import assert from "node:assert/strict";
import {
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  test,
  type TestContext,
} from "node:test";
import { loadMediaTestConfig } from "../../../src/config/load-media-test-config.js";

/**
 * Prepara un entorno temporal independiente
 * para las pruebas del cargador.
 *
 * Los archivos multimedia son simulados porque
 * el cargador solo comprueba su existencia.
 */
async function createFixture(context: TestContext) {
  const directory = await mkdtemp(
    join(tmpdir(), "kinetik-media-config-test-"),
  );

  context.after(async () => {
    await rm(directory, {
      recursive: true,
      force: true,
      maxRetries: 5,
      retryDelay: 100,
    });
  });

  const configDirectory = join(directory, "configs");
  const mediaDirectory = join(directory, "media");

  await mkdir(configDirectory);
  await mkdir(mediaDirectory);

  const imagePath = join(mediaDirectory, "image.png");
  const videoPath = join(mediaDirectory, "video.mp4");

  await writeFile(imagePath, "test image");
  await writeFile(videoPath, "test video");

  const configPath = join(
    configDirectory,
    "composition.json",
  );

  const config = {
    schemaVersion: 1,
    visualStyle: "realistic",

    canvas: {
      width: 720,
      height: 1280,
      fps: 30,
    },

    preferences: {
      backgroundColor: "#101319",
      fit: "cover",

      title: {
        position: "auto",
        size: "auto",
        alignment: "center",
        color: "#FFFFFF",
      },

      transition: {
        type: "cut",
      },
    },

    scenes: [
      {
        id: "scene-01",
        durationFrames: 90,
        title: "Primera escena",

        resource: {
          type: "image",
          path: "../media/image.png",
          visualStyle: "realistic",
        },
      },
      {
        id: "scene-02",
        durationFrames: 120,
        title: "Segunda escena",

        resource: {
          type: "video",
          path: "../media/video.mp4",
          visualStyle: "realistic",
        },
      },
    ],
  };

  await writeFile(
    configPath,
    JSON.stringify(config, null, 2),
    "utf8",
  );

  return {
    directory,
    configPath,
    mediaDirectory,
    imagePath,
    videoPath,
    config,
  };
}

test("loadMediaTestConfig resolves relative resource paths", async (t) => {
  const fixture = await createFixture(t);

  const config = await loadMediaTestConfig(
    fixture.configPath,
  );

  assert.equal(config.visualStyle, "realistic");
  assert.equal(config.scenes.length, 2);

  assert.equal(
    config.scenes[0]?.resource.path,
    fixture.imagePath,
  );

  assert.equal(
    config.scenes[1]?.resource.path,
    fixture.videoPath,
  );
});

test("loadMediaTestConfig preserves the original JSON file", async (t) => {
  const fixture = await createFixture(t);

  const before = await readFile(fixture.configPath);

  await loadMediaTestConfig(fixture.configPath);

  const after = await readFile(fixture.configPath);

  assert.deepEqual(before, after);
});

test("loadMediaTestConfig supports UTF-8 BOM", async (t) => {
  const fixture = await createFixture(t);

  await writeFile(
    fixture.configPath,
    "\uFEFF" + JSON.stringify(fixture.config),
    "utf8",
  );

  const config = await loadMediaTestConfig(
    fixture.configPath,
  );

  assert.equal(config.schemaVersion, 1);
  assert.equal(config.scenes.length, 2);
});

test("loadMediaTestConfig applies schema defaults", async (t) => {
  const fixture = await createFixture(t);

  const config = await loadMediaTestConfig(
    fixture.configPath,
  );

  const resource = config.scenes[1]?.resource;

  assert.ok(resource);
  assert.equal(resource.type, "video");

  if (resource.type === "video") {
    assert.equal(resource.startSeconds, 0);
  }
});

test("loadMediaTestConfig rejects missing resources", async (t) => {
  const fixture = await createFixture(t);

  await rm(fixture.imagePath);

  await assert.rejects(
    loadMediaTestConfig(fixture.configPath),
    /Invalid resource in scene "scene-01"/,
  );
});

test("loadMediaTestConfig rejects directories as resources", async (t) => {
  const fixture = await createFixture(t);

  await rm(fixture.imagePath);
  await mkdir(fixture.imagePath);

  await assert.rejects(
    loadMediaTestConfig(fixture.configPath),
    /Invalid resource in scene "scene-01"/,
  );
});

test("loadMediaTestConfig rejects invalid configurations", async (t) => {
  const fixture = await createFixture(t);

  const invalidConfig = {
    ...fixture.config,
    visualStyle: "unknown-style",
  };

  await writeFile(
    fixture.configPath,
    JSON.stringify(invalidConfig),
    "utf8",
  );

  await assert.rejects(
    loadMediaTestConfig(fixture.configPath),
    { name: "ZodError" },
  );
});

test("loadMediaTestConfig rejects malformed JSON", async (t) => {
  const fixture = await createFixture(t);

  await writeFile(
    fixture.configPath,
    '{"schemaVersion":',
    "utf8",
  );

  await assert.rejects(
    loadMediaTestConfig(fixture.configPath),
    SyntaxError,
  );
});

test("loadMediaTestConfig rejects missing configuration files", async (t) => {
  const fixture = await createFixture(t);

  await rm(fixture.configPath);

  await assert.rejects(
    loadMediaTestConfig(fixture.configPath),
    { code: "ENOENT" },
  );
});
