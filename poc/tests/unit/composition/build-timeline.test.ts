import assert from "node:assert/strict";
import { test } from "node:test";
import {
  mediaTestSchema,
  type MediaTestConfig,
} from "../../../src/schemas/media-test.schema.js";
import { buildTimeline } from "../../../src/composition/build-timeline.js";

/**
 * Genera una configuración válida e independiente
 * para cada prueba.
 *
 * Los recursos son declarativos porque el planificador
 * no necesita acceder al sistema de archivos.
 */
function createConfig(): MediaTestConfig {
  return mediaTestSchema.parse({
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
        type: "fade",
        durationFrames: 9,
      },
    },

    scenes: [
      {
        id: "scene-01",
        durationFrames: 90,
        title: "Primera escena",

        resource: {
          type: "image",
          path: "image.png",
          visualStyle: "realistic",
        },
      },
      {
        id: "scene-02",
        durationFrames: 120,
        title: "Segunda escena",

        resource: {
          type: "video",
          path: "video.mp4",
          visualStyle: "realistic",
          startSeconds: 3,
        },
      },
      {
        id: "scene-03",
        durationFrames: 90,
        title: "Tercera escena",

        resource: {
          type: "image",
          path: "image.jpg",
          visualStyle: "realistic",
        },
      },
    ],
  });
}

test("buildTimeline calculates total duration", () => {
  const timeline = buildTimeline(createConfig());

  assert.equal(timeline.width, 720);
  assert.equal(timeline.height, 1280);
  assert.equal(timeline.fps, 30);
  assert.equal(timeline.totalFrames, 300);
  assert.equal(timeline.durationSeconds, 10);
  assert.equal(timeline.scenes.length, 3);
  assert.equal(timeline.visualStyle, "realistic");
});

test("buildTimeline calculates consecutive frame boundaries", () => {
  const timeline = buildTimeline(createConfig());

  assert.deepEqual(
    timeline.scenes.map((scene) => ({
      start: scene.startFrame,
      end: scene.endFrame,
    })),
    [
      { start: 0, end: 90 },
      { start: 90, end: 210 },
      { start: 210, end: 300 },
    ],
  );
});

test("buildTimeline calculates scene times in seconds", () => {
  const timeline = buildTimeline(createConfig());

  assert.deepEqual(
    timeline.scenes.map((scene) => ({
      start: scene.startSeconds,
      end: scene.endSeconds,
      duration: scene.durationSeconds,
    })),
    [
      { start: 0, end: 3, duration: 3 },
      { start: 3, end: 7, duration: 4 },
      { start: 7, end: 10, duration: 3 },
    ],
  );
});

test("buildTimeline assigns internal fade transitions", () => {
  const timeline = buildTimeline(createConfig());

  assert.deepEqual(
    timeline.scenes.map((scene) => ({
      fadeIn: scene.fadeInFrames,
      fadeOut: scene.fadeOutFrames,
    })),
    [
      { fadeIn: 0, fadeOut: 9 },
      { fadeIn: 9, fadeOut: 9 },
      { fadeIn: 9, fadeOut: 0 },
    ],
  );

  assert.equal(
    timeline.scenes[1]?.fadeInSeconds,
    0.3,
  );

  assert.equal(
    timeline.scenes[1]?.fadeOutSeconds,
    0.3,
  );

  assert.equal(timeline.totalFrames, 300);
});

test("buildTimeline supports direct cuts", () => {
  const config = createConfig();

  config.preferences.transition = {
    type: "cut",
  };

  const timeline = buildTimeline(config);

  for (const scene of timeline.scenes) {
    assert.equal(scene.fadeInFrames, 0);
    assert.equal(scene.fadeOutFrames, 0);
    assert.equal(scene.fadeInSeconds, 0);
    assert.equal(scene.fadeOutSeconds, 0);
  }

  assert.equal(timeline.totalFrames, 300);
});

test("buildTimeline supports a single scene", () => {
  const config = createConfig();

  config.scenes = config.scenes.slice(0, 1);

  const timeline = buildTimeline(config);

  assert.equal(timeline.scenes.length, 1);
  assert.equal(timeline.totalFrames, 90);
  assert.equal(timeline.durationSeconds, 3);

  assert.equal(
    timeline.scenes[0]?.fadeInFrames,
    0,
  );

  assert.equal(
    timeline.scenes[0]?.fadeOutFrames,
    0,
  );
});

test("buildTimeline preserves frame accuracy with fractional seconds", () => {
  const config = createConfig();

  config.preferences.transition = {
    type: "cut",
  };

  const durations = [31, 47, 53];

  config.scenes = config.scenes.map(
    (scene, index) => ({
      ...scene,
      durationFrames: durations[index]!,
    }),
  );

  const timeline = buildTimeline(config);

  assert.equal(timeline.totalFrames, 131);
  assert.equal(timeline.durationSeconds, 131 / 30);

  assert.deepEqual(
    timeline.scenes.map((scene) => [
      scene.startFrame,
      scene.endFrame,
    ]),
    [
      [0, 31],
      [31, 78],
      [78, 131],
    ],
  );
});

test("buildTimeline applies inherited and scene-specific fit", () => {
  const config = createConfig();

  config.scenes[1]!.fit = "contain";

  const timeline = buildTimeline(config);

  assert.deepEqual(
    timeline.scenes.map((scene) => scene.fit),
    ["cover", "contain", "cover"],
  );
});

test("buildTimeline preserves source video start time", () => {
  const timeline = buildTimeline(createConfig());

  const resource = timeline.scenes[1]?.resource;

  assert.ok(resource);
  assert.equal(resource.type, "video");

  if (resource.type === "video") {
    assert.equal(resource.startSeconds, 3);
  }
});

test("mediaTestSchema rejects duplicate scene identifiers", () => {
  const config = createConfig();

  config.scenes[1]!.id = config.scenes[0]!.id;

  assert.throws(
    () => buildTimeline(config),
    /Duplicate scene identifier/,
  );
});

test("mediaTestSchema rejects mixed visual styles", () => {
  const config = createConfig();

  for (const style of ["2d", "3d"] as const) {
    config.scenes[1]!.resource.visualStyle = style;

    assert.throws(
      () => buildTimeline(config),
      /Resource visual style does not match production/,
    );
  }
});

test("mediaTestSchema supports homogeneous 2D and 3D productions", () => {
  for (const style of ["2d", "3d"] as const) {
    const config = createConfig();

    config.visualStyle = style;

    for (const scene of config.scenes) {
      scene.resource.visualStyle = style;
    }

    const timeline = buildTimeline(config);

    assert.equal(timeline.visualStyle, style);

    assert.ok(
      timeline.scenes.every(
        (scene) => scene.resource.visualStyle === style,
      ),
    );
  }
});

test("mediaTestSchema rejects scenes too short for transitions", () => {
  const config = createConfig();

  config.scenes[1]!.durationFrames = 18;

  assert.throws(
    () => buildTimeline(config),
    /Scene is too short for the selected transition/,
  );
});

test("mediaTestSchema rejects compositions longer than 60 seconds", () => {
  const config = createConfig();

  config.scenes[0]!.durationFrames = 1800;

  assert.throws(
    () => buildTimeline(config),
    /Composition exceeds the maximum duration/,
  );
});

test("mediaTestSchema rejects empty compositions", () => {
  const config = createConfig();

  config.scenes = [];

  assert.equal(
    mediaTestSchema.safeParse(config).success,
    false,
  );
});

test("buildTimeline is deterministic and preserves input configuration", () => {
  const config = createConfig();

  const original = structuredClone(config);

  const first = buildTimeline(config);
  const second = buildTimeline(config);

  assert.deepEqual(first, second);
  assert.deepEqual(config, original);
});
