import assert from "node:assert/strict";
import { test } from "node:test";

import type { PreparedComposition, PreparedScene } from "../../../src/composition/prepare-composition.js";
import { buildDissolveProject } from "../../../src/hyperframes/build-dissolve-project.js";
import { buildOverlapTimeline } from "../../../src/hyperframes/build-overlap-timeline.js";

/**
 * Crea una composición sintética equivalente a
 * nuestra prueba real de imágenes y video.
 */
function createComposition(): PreparedComposition {
  const durations = [90, 120, 90];

  let cursor = 0;

  const scenes: PreparedScene[] = durations.map((durationFrames, index) => {
    const startFrame = cursor;
    const endFrame = startFrame + durationFrames;

    cursor = endFrame;

    const assetName = `scene-${String(index + 1).padStart(3, "0")}`;

    const scene: PreparedScene = {
      id: `scene-0${index + 1}`,
      index,
      title: `Título de prueba ${index + 1}`,
      fit: "cover",

      startFrame,
      endFrame,
      durationFrames,

      startSeconds: startFrame / 30,
      endSeconds: endFrame / 30,
      durationSeconds: durationFrames / 30,

      fadeInFrames: index > 0 ? 9 : 0,
      fadeOutFrames: index < durations.length - 1 ? 9 : 0,

      fadeInSeconds: index > 0 ? 0.3 : 0,
      fadeOutSeconds: index < durations.length - 1 ? 0.3 : 0,

      asset: index === 1
        ? {
          type: "video",
          path: `assets/${assetName}.mp4`,
          streamIndex: 0,
          width: 720,
          height: 1280,
          aspectRatio: 720 / 1280,
          durationSeconds: 4,
          fps: 30,
          codec: "h264",
          pixelFormat: "yuv420p",
          frameCount: 120,
          hasAudio: false,
          sizeBytes: 1000,
          fit: "cover",
          startSeconds: 3,
        }
        : {
          type: "image",
          path: `assets/${assetName}.png`,
          width: 720,
          height: 1280,
          format: "png",
          fit: "cover",
          sizeBytes: 1000,
        },
    };

    return scene;
  });

  return {
    schemaVersion: 1,
    visualStyle: "realistic",
    width: 720,
    height: 1280,
    fps: 30,
    totalFrames: 300,
    durationSeconds: 10,
    backgroundColor: "#101319",

    titlePreferences: {
      position: "auto",
      size: "auto",
      alignment: "center",
      color: "#FFFFFF",
    },

    scenes,
  };
}

/**
 * Recupera la etiqueta HTML de un recurso multimedia.
 */
function getMediaTag(html: string, index: number): string {
  const assetName = `scene-${String(index + 1).padStart(3, "0")}`;

  const pattern = new RegExp(
    `<(?:img|video)\\s+id="media-${assetName}"[^>]*>`,
  );

  const match = html.match(pattern);

  assert.ok(match, `Missing media clip: ${assetName}`);

  return match[0];
}

test("dissolve project uses the reduced timeline duration", () => {
  const composition = createComposition();
  const result = buildDissolveProject(composition, 9);

  assert.equal(result.timeline.originalTotalFrames, 300);
  assert.equal(result.timeline.totalFrames, 282);
  assert.equal(result.timeline.durationSeconds, 9.4);

  const root = result.html.match(/<div\s+id="main"[^>]*>/);

  assert.ok(root);

  assert.match(root[0], /data-composition-id="main"/);
  assert.match(root[0], /data-duration="9\.4"/);
  assert.match(root[0], /data-width="720"/);
  assert.match(root[0], /data-height="1280"/);
  assert.match(root[0], /data-fps="30"/);

  assert.doesNotMatch(result.html, /data-no-timeline/);
});

test("dissolve clips use overlapping timing and independent tracks", () => {
  const { html } = buildDissolveProject(createComposition(), 9);

  const expected = [
    { start: 0, duration: 3, track: 0 },
    { start: 2.7, duration: 4, track: 1 },
    { start: 6.4, duration: 3, track: 2 },
  ];

  for (const [index, timing] of expected.entries()) {
    const tag = getMediaTag(html, index);

    assert.ok(tag.includes(`data-start="${timing.start}"`));
    assert.ok(tag.includes(`data-duration="${timing.duration}"`));
    assert.ok(tag.includes(`data-track-index="${timing.track}"`));
  }
});

test("dissolve clips have deterministic initial opacity and stacking order", () => {
  const { html } = buildDissolveProject(createComposition(), 9);

  const first = getMediaTag(html, 0);
  const second = getMediaTag(html, 1);
  const third = getMediaTag(html, 2);

  assert.ok(first.includes('style="z-index: 1; opacity: 1;"'));
  assert.ok(second.includes('style="z-index: 2; opacity: 0;"'));
  assert.ok(third.includes('style="z-index: 3; opacity: 0;"'));
});

test("dissolve supports images and prepared videos", () => {
  const { html } = buildDissolveProject(createComposition(), 9);

  const first = getMediaTag(html, 0);
  const second = getMediaTag(html, 1);
  const third = getMediaTag(html, 2);

  assert.ok(first.startsWith("<img "));
  assert.ok(second.startsWith("<video "));
  assert.ok(third.startsWith("<img "));

  assert.match(first, /src="assets\/scene-001\.png"/);
  assert.match(second, /src="assets\/scene-002\.mp4"/);
  assert.match(third, /src="assets\/scene-003\.png"/);

  // El video ya fue recortado durante su preparación.
  assert.match(second, /data-media-start="0"/);

  assert.match(second, /preload="auto"/);
  assert.match(second, /\bmuted\b/);
  assert.match(second, /\bplaysinline\b/);
});

test("dissolve loads GSAP once inside head before initialization", () => {
  const { html } = buildDissolveProject(createComposition(), 9);

  const script = '<script src="./assets/gsap.min.js"></script>';

  const headStart = html.indexOf("<head>");
  const headEnd = html.indexOf("</head>");

  const scriptPosition = html.indexOf(script);
  const runtimePosition = html.indexOf("const gsap = globalThis.gsap");

  assert.ok(headStart >= 0);
  assert.ok(headEnd > headStart);

  assert.ok(scriptPosition > headStart);
  assert.ok(scriptPosition < headEnd);
  assert.ok(runtimePosition > headEnd);

  assert.equal(html.split(script).length - 1, 1);
});

test("dissolve runtime receives the complete overlap plan", () => {
  const composition = createComposition();

  const result = buildDissolveProject(composition, 9);

  const serializedPlan = result.html.match(/const plan = (\{[^\n]+\});/);

  assert.ok(serializedPlan);
  assert.ok(serializedPlan[1]);

  const actual = JSON.parse(serializedPlan[1]);
  const expected = buildOverlapTimeline(composition, 9);

  assert.deepEqual(actual, expected);
  assert.deepEqual(result.timeline, expected);

  assert.match(result.html, /gsap\.timeline\(\{\s*paused:\s*true\s*\}\)/);

  assert.match(result.html, /getMediaClip\(overlap\.incomingSceneIndex\)/);
  assert.match(result.html, /immediateRender:\s*false/);
  assert.match(result.html, /ease:\s*"none"/);
  assert.match(result.html, /window\.__timelines\["main"\]\s*=\s*timeline/);
  assert.match(result.html, /timeline\.seek\(0\)/);
});

test("experimental dissolve does not generate titles or audio clips", () => {
  const { html } = buildDissolveProject(createComposition(), 9);

  assert.doesNotMatch(html, /title-clip/);
  assert.doesNotMatch(html, /text-layout\.js/);
  assert.doesNotMatch(html, /<audio\b/);
  assert.doesNotMatch(html, /Título de prueba/);
});

test("dissolve rejects compositions without overlapping scenes", () => {
  const composition = createComposition();

  assert.throws(
    () => buildDissolveProject(composition, 0),
    /Dissolve requires overlapping scenes/,
  );

  composition.scenes = composition.scenes.slice(0, 1);

  assert.throws(
    () => buildDissolveProject(composition, 9),
    /Dissolve requires overlapping scenes/,
  );
});

test("dissolve rejects invalid scene ordering", () => {
  const composition = createComposition();

  const first = composition.scenes[0];

  assert.ok(first);

  first.index = 4;

  assert.throws(
    () => buildDissolveProject(composition, 9),
    /Invalid scene ordering/,
  );
});

test("dissolve rejects invalid asset paths and background colors", () => {
  const invalidAsset = createComposition();

  const first = invalidAsset.scenes[0];

  assert.ok(first);

  first.asset.path = "../unexpected.png";

  assert.throws(
    () => buildDissolveProject(invalidAsset, 9),
    /Invalid prepared asset path/,
  );

  const invalidBackground = createComposition();

  invalidBackground.backgroundColor = "invalid-color";

  assert.throws(
    () => buildDissolveProject(invalidBackground, 9),
    /Invalid composition background color/,
  );
});

test("dissolve generation is deterministic and preserves its input", () => {
  const composition = createComposition();
  const original = structuredClone(composition);

  const first = buildDissolveProject(composition, 9);
  const second = buildDissolveProject(composition, 9);

  assert.deepEqual(first, second);
  assert.deepEqual(composition, original);
});