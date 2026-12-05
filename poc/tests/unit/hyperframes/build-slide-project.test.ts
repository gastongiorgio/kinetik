import assert from "node:assert/strict";
import { test } from "node:test";

import type { PreparedComposition, PreparedScene } from "../../../src/composition/prepare-composition.js";
import { buildSlideProject, type SlideDirection } from "../../../src/hyperframes/build-slide-project.js";

/**
 * Crea una composición sintética de diez segundos.
 * No requiere archivos multimedia reales.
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

interface RuntimePlan {
  durationSeconds: number;
  sceneIndices: number[];
  overlaps: unknown[];
  offset: {
    x: number;
    y: number;
  };
}

/**
 * Recupera el plan serializado dentro del runtime HTML.
 */
function getRuntimePlan(html: string): RuntimePlan {
  const match = html.match(/const plan = (\{[^\n]+\});/);

  assert.ok(match);
  assert.ok(match[1]);

  return JSON.parse(match[1]);
}

/**
 * Recupera la etiqueta de un recurso multimedia.
 */
function getMediaTag(html: string, index: number): string {
  const assetName = `scene-${String(index + 1).padStart(3, "0")}`;
  const pattern = new RegExp(`<(?:img|video)\\s+id="media-${assetName}"[^>]*>`);
  const match = html.match(pattern);

  assert.ok(match, `Missing media clip: ${assetName}`);

  return match[0];
}

/**
 * Casos parametrizados para las cuatro direcciones.
 */
const directionCases = [
  { direction: "left", x: -720, y: 0, incomingX: 720, incomingY: 0 },
  { direction: "right", x: 720, y: 0, incomingX: -720, incomingY: 0 },
  { direction: "up", x: 0, y: -1280, incomingX: 0, incomingY: 1280 },
  { direction: "down", x: 0, y: 1280, incomingX: 0, incomingY: -1280 },
] as const;

for (const item of directionCases) {
  test(`slide calculates correct offsets for ${item.direction}`, () => {
    // Arrange: composición y dirección.
    const composition = createComposition();

    // Act: generación del proyecto.
    const result = buildSlideProject(composition, 9, item.direction);
    const plan = getRuntimePlan(result.html);

    // Assert: dirección y desplazamiento saliente.
    assert.equal(result.direction, item.direction);

    assert.deepEqual(plan.offset, {
      x: item.x,
      y: item.y,
    });

    const first = getMediaTag(result.html, 0);
    const second = getMediaTag(result.html, 1);
    const third = getMediaTag(result.html, 2);

    // La primera escena comienza dentro del lienzo.
    assert.ok(first.includes("translate(0px, 0px)"));

    // Las siguientes comienzan fuera del lienzo.
    const incomingTransform = `translate(${item.incomingX}px, ${item.incomingY}px)`;

    assert.ok(second.includes(incomingTransform));
    assert.ok(third.includes(incomingTransform));
  });
}

test("slide uses left as its default direction", () => {
  const composition = createComposition();

  const defaultResult = buildSlideProject(composition, 9);
  const explicitResult = buildSlideProject(composition, 9, "left");

  assert.equal(defaultResult.direction, "left");
  assert.deepEqual(defaultResult, explicitResult);
});

test("slide preserves the planned composition dimensions and duration", () => {
  const result = buildSlideProject(createComposition(), 9);

  assert.equal(result.timeline.originalTotalFrames, 300);
  assert.equal(result.timeline.totalFrames, 282);
  assert.equal(result.timeline.durationSeconds, 9.4);
  assert.equal(result.timeline.fps, 30);

  const root = result.html.match(/<div\s+id="main"[^>]*>/);

  assert.ok(root);
  assert.match(root[0], /data-composition-id="main"/);
  assert.match(root[0], /data-duration="9\.4"/);
  assert.match(root[0], /data-width="720"/);
  assert.match(root[0], /data-height="1280"/);
  assert.match(root[0], /data-fps="30"/);

  assert.match(result.html, /#main\s*\{[^}]*overflow:\s*hidden/);
  assert.doesNotMatch(result.html, /data-no-timeline/);
});

test("slide media clips use overlapping timing and independent layers", () => {
  const { html } = buildSlideProject(createComposition(), 9);

  const expected = [
    { start: 0, duration: 3, track: 0, zIndex: 1 },
    { start: 2.7, duration: 4, track: 1, zIndex: 2 },
    { start: 6.4, duration: 3, track: 2, zIndex: 3 },
  ];

  for (const [index, timing] of expected.entries()) {
    const tag = getMediaTag(html, index);

    assert.ok(tag.includes(`data-start="${timing.start}"`));
    assert.ok(tag.includes(`data-duration="${timing.duration}"`));
    assert.ok(tag.includes(`data-track-index="${timing.track}"`));
    assert.ok(tag.includes(`z-index: ${timing.zIndex};`));
  }
});

test("slide supports images and prepared video playback", () => {
  const { html } = buildSlideProject(createComposition(), 9);

  const first = getMediaTag(html, 0);
  const second = getMediaTag(html, 1);
  const third = getMediaTag(html, 2);

  assert.ok(first.startsWith("<img "));
  assert.ok(second.startsWith("<video "));
  assert.ok(third.startsWith("<img "));

  assert.match(first, /src="assets\/scene-001\.png"/);
  assert.match(second, /src="assets\/scene-002\.mp4"/);
  assert.match(third, /src="assets\/scene-003\.png"/);

  assert.match(second, /data-media-start="0"/);
  assert.match(second, /preload="auto"/);
  assert.match(second, /\bmuted\b/);
  assert.match(second, /\bplaysinline\b/);
});

test("slide loads GSAP once inside head before runtime initialization", () => {
  const { html } = buildSlideProject(createComposition(), 9);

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

test("slide runtime configures simultaneous outgoing and incoming animations", () => {
  const result = buildSlideProject(createComposition(), 9);
  const plan = getRuntimePlan(result.html);

  assert.equal(plan.durationSeconds, 9.4);
  assert.deepEqual(plan.sceneIndices, [0, 1, 2]);
  assert.deepEqual(plan.overlaps, result.timeline.overlaps);

  assert.equal(plan.overlaps.length, 2);

  assert.match(result.html, /gsap\.timeline\(\{\s*paused:\s*true\s*\}\)/);

  assert.match(result.html, /getMediaClip\(overlap\.outgoingSceneIndex\)/);
  assert.match(result.html, /getMediaClip\(overlap\.incomingSceneIndex\)/);

  assert.match(result.html, /timeline\.fromTo\(\s*outgoing,\s*\{\s*x:\s*0,\s*y:\s*0\s*\}/);
  assert.match(result.html, /timeline\.fromTo\(\s*incoming,\s*incomingStart,/);

  assert.match(result.html, /x:\s*outgoingEnd\.x/);
  assert.match(result.html, /y:\s*outgoingEnd\.y/);

  assert.equal((result.html.match(/duration:\s*overlap\.durationSeconds/g) ?? []).length, 2);

  assert.equal((result.html.match(/immediateRender:\s*false/g) ?? []).length, 2);

  assert.equal((result.html.match(/\},\s*overlap\.startSeconds,\s*\)/g) ?? []).length, 2);

  assert.match(result.html, /ease:\s*"none"/);
  assert.match(result.html, /window\.__timelines\["main"\]\s*=\s*timeline/);
  assert.match(result.html, /timeline\.seek\(0\)/);
});

test("experimental slide does not generate titles or audio clips", () => {
  const { html } = buildSlideProject(createComposition(), 9);

  assert.doesNotMatch(html, /title-clip/);
  assert.doesNotMatch(html, /text-layout\.js/);
  assert.doesNotMatch(html, /<audio\b/);
  assert.doesNotMatch(html, /Título de prueba/);
});

test("slide rejects compositions without overlapping scenes", () => {
  const composition = createComposition();

  assert.throws(() => buildSlideProject(composition, 0), /Slide requires overlapping scenes/);

  composition.scenes = composition.scenes.slice(0, 1);

  assert.throws(() => buildSlideProject(composition, 9), /Slide requires overlapping scenes/);
});

test("slide rejects unsupported directions", () => {
  const composition = createComposition();

  const invalidDirection = "diagonal" as SlideDirection;

  assert.throws(() => buildSlideProject(composition, 9, invalidDirection), /Invalid slide direction/);
});

test("slide rejects invalid scene ordering", () => {
  const composition = createComposition();
  const first = composition.scenes[0];

  assert.ok(first);

  first.index = 4;

  assert.throws(() => buildSlideProject(composition, 9), /Invalid scene ordering/);
});

test("slide rejects invalid prepared asset paths", () => {
  const composition = createComposition();
  const first = composition.scenes[0];

  assert.ok(first);

  first.asset.path = "../unexpected.png";

  assert.throws(() => buildSlideProject(composition, 9), /Invalid prepared asset path/);
});

test("slide rejects invalid composition background colors", () => {
  const composition = createComposition();

  composition.backgroundColor = "invalid-color";

  assert.throws(() => buildSlideProject(composition, 9), /Invalid composition background color/);
});

test("slide generation is deterministic and preserves its input", () => {
  const composition = createComposition();
  const original = structuredClone(composition);

  const first = buildSlideProject(composition, 9, "right");
  const second = buildSlideProject(composition, 9, "right");

  assert.deepEqual(first, second);
  assert.deepEqual(composition, original);
});