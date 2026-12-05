import assert from "node:assert/strict";
import { test } from "node:test";

import { buildOverlapTimeline } from "../../../src/hyperframes/build-overlap-timeline.js";

/**
 * Composición equivalente a la prueba multimedia
 * realista de diez segundos.
 */
function createTimeline() {
  return {
    fps: 30,
    scenes: [
      { id: "scene-01", durationFrames: 90 },
      { id: "scene-02", durationFrames: 120 },
      { id: "scene-03", durationFrames: 90 },
    ],
  };
}

test("overlap timeline calculates the reduced composition duration", () => {
  const result = buildOverlapTimeline(createTimeline(), 9);

  assert.equal(result.originalTotalFrames, 300);
  assert.equal(result.totalFrames, 282);
  assert.equal(result.durationSeconds, 9.4);
});

test("overlap timeline calculates the correct scene boundaries", () => {
  const result = buildOverlapTimeline(createTimeline(), 9);

  assert.deepEqual(
    result.scenes.map((scene) => [scene.startFrame, scene.endFrame]),
    [
      [0, 90],
      [81, 201],
      [192, 282],
    ],
  );
});

test("overlap timeline preserves individual scene durations", () => {
  const result = buildOverlapTimeline(createTimeline(), 9);

  assert.deepEqual(
    result.scenes.map((scene) => scene.durationFrames),
    [90, 120, 90],
  );

  assert.deepEqual(
    result.scenes.map((scene) => scene.durationSeconds),
    [3, 4, 3],
  );
});

test("overlap timeline identifies outgoing and incoming scenes", () => {
  const result = buildOverlapTimeline(createTimeline(), 9);

  assert.deepEqual(
    result.overlaps.map((overlap) => [
      overlap.outgoingSceneIndex,
      overlap.incomingSceneIndex,
    ]),
    [
      [0, 1],
      [1, 2],
    ],
  );
});

test("overlap timeline calculates transition intervals", () => {
  const result = buildOverlapTimeline(createTimeline(), 9);

  assert.deepEqual(
    result.overlaps.map((overlap) => [
      overlap.startFrame,
      overlap.endFrame,
      overlap.durationFrames,
    ]),
    [
      [81, 90, 9],
      [192, 201, 9],
    ],
  );

  assert.deepEqual(
    result.overlaps.map((overlap) => overlap.durationSeconds),
    [0.3, 0.3],
  );
});

test("overlap timeline never activates more than two scenes simultaneously", () => {
  const result = buildOverlapTimeline(createTimeline(), 9);

  for (let frame = 0; frame < result.totalFrames; frame += 1) {
    const activeScenes = result.scenes.filter((scene) =>
      frame >= scene.startFrame && frame < scene.endFrame
    );

    assert.ok(activeScenes.length >= 1);
    assert.ok(activeScenes.length <= 2);
  }
});

test("zero overlap preserves consecutive scenes", () => {
  const result = buildOverlapTimeline(createTimeline(), 0);

  assert.equal(result.totalFrames, 300);
  assert.equal(result.durationSeconds, 10);
  assert.deepEqual(result.overlaps, []);

  assert.deepEqual(
    result.scenes.map((scene) => scene.startFrame),
    [0, 90, 210],
  );
});

test("single scene compositions do not generate overlaps", () => {
  const result = buildOverlapTimeline({
    fps: 30,
    scenes: [
      { id: "only-scene", durationFrames: 90 },
    ],
  }, 9);

  assert.equal(result.totalFrames, 90);
  assert.equal(result.durationSeconds, 3);
  assert.deepEqual(result.overlaps, []);
});

test("overlap timeline rejects invalid overlap durations", () => {
  for (const value of [-1, 1.5, NaN, Infinity]) {
    assert.throws(
      () => buildOverlapTimeline(createTimeline(), value),
      /Invalid overlap duration/,
    );
  }
});

test("overlap timeline rejects scenes too short for their transitions", () => {
  assert.throws(
    () => buildOverlapTimeline({
      fps: 30,
      scenes: [
        { id: "first", durationFrames: 90 },
        { id: "middle", durationFrames: 18 },
        { id: "last", durationFrames: 90 },
      ],
    }, 9),
    /Scene "middle" is too short/,
  );
});

test("overlap timeline rejects invalid timeline configurations", () => {
  assert.throws(
    () => buildOverlapTimeline({
      ...createTimeline(),
      fps: 0,
    }, 9),
    /Invalid timeline frame rate/,
  );

  assert.throws(
    () => buildOverlapTimeline({
      fps: 30,
      scenes: [],
    }, 9),
    /Timeline requires at least one scene/,
  );

  assert.throws(
    () => buildOverlapTimeline({
      fps: 30,
      scenes: [
        { id: "invalid", durationFrames: 0 },
      ],
    }, 9),
    /Invalid duration/,
  );
});

test("overlap timeline is deterministic and preserves its input", () => {
  const timeline = createTimeline();
  const original = structuredClone(timeline);

  const first = buildOverlapTimeline(timeline, 9);
  const second = buildOverlapTimeline(timeline, 9);

  assert.deepEqual(first, second);
  assert.deepEqual(timeline, original);
});