import assert from "node:assert/strict";
import { test } from "node:test";

import { buildFadeTransitionPlan } from "../../../src/hyperframes/build-fade-transition.js";

/**
 * Línea temporal sintética equivalente a la
 * composición realista de diez segundos.
 */
function createTimeline() {
  return {
    fps: 30,
    totalFrames: 300,

    scenes: [
      {
        startFrame: 0,
        endFrame: 90,
        fadeInFrames: 0,
        fadeOutFrames: 9,
      },
      {
        startFrame: 90,
        endFrame: 210,
        fadeInFrames: 9,
        fadeOutFrames: 9,
      },
      {
        startFrame: 210,
        endFrame: 300,
        fadeInFrames: 9,
        fadeOutFrames: 0,
      },
    ],
  };
}

test("fade transition plan preserves composition duration", () => {
  const result = buildFadeTransitionPlan(createTimeline());

  assert.equal(result.totalFrames, 300);
  assert.equal(result.durationSeconds, 10);
});

test("fade transition plan generates the expected internal cues", () => {
  const result = buildFadeTransitionPlan(createTimeline());

  assert.equal(result.cues.length, 4);

  assert.deepEqual(
    result.cues.map((cue) => cue.startFrame),
    [81, 90, 201, 210],
  );

  assert.deepEqual(
    result.cues.map((cue) => cue.durationFrames),
    [9, 9, 9, 9],
  );
});

test("fade transition plan converts frames into seconds", () => {
  const result = buildFadeTransitionPlan(createTimeline());

  assert.deepEqual(
    result.cues.map((cue) => cue.startSeconds),
    [2.7, 3, 6.7, 7],
  );

  assert.deepEqual(
    result.cues.map((cue) => cue.durationSeconds),
    [0.3, 0.3, 0.3, 0.3],
  );
});

test("fade transition plan assigns the correct opacity directions", () => {
  const result = buildFadeTransitionPlan(createTimeline());

  assert.deepEqual(
    result.cues.map((cue) => [cue.fromOpacity, cue.toOpacity]),
    [
      [0, 1],
      [1, 0],
      [0, 1],
      [1, 0],
    ],
  );
});

test("fade transition plan does not introduce overlapping cues", () => {
  const result = buildFadeTransitionPlan(createTimeline());

  for (let index = 1; index < result.cues.length; index += 1) {
    const previous = result.cues[index - 1];
    const current = result.cues[index];

    assert.ok(previous);
    assert.ok(current);

    assert.ok(
      previous.startFrame + previous.durationFrames <= current.startFrame,
      "Transition cues must not overlap.",
    );
  }
});

test("fade transition plan does not affect the first or last frame", () => {
  const result = buildFadeTransitionPlan(createTimeline());

  const first = result.cues[0];
  const last = result.cues.at(-1);

  assert.ok(first);
  assert.ok(last);

  assert.ok(first.startFrame > 0);
  assert.ok(last.startFrame + last.durationFrames < result.totalFrames);

  assert.equal(first.fromOpacity, 0);
  assert.equal(last.toOpacity, 0);
});

test("fade transition plan generates no cues for direct cuts", () => {
  const timeline = createTimeline();

  for (const scene of timeline.scenes) {
    scene.fadeInFrames = 0;
    scene.fadeOutFrames = 0;
  }

  const result = buildFadeTransitionPlan(timeline);

  assert.equal(result.totalFrames, 300);
  assert.equal(result.durationSeconds, 10);
  assert.deepEqual(result.cues, []);
});

test("fade transition plan supports single scene compositions", () => {
  const result = buildFadeTransitionPlan({
    fps: 30,
    totalFrames: 90,

    scenes: [
      {
        startFrame: 0,
        endFrame: 90,
        fadeInFrames: 0,
        fadeOutFrames: 0,
      },
    ],
  });

  assert.equal(result.durationSeconds, 3);
  assert.deepEqual(result.cues, []);
});

test("fade transition plan supports fractional frame durations in seconds", () => {
  const result = buildFadeTransitionPlan({
    fps: 30,
    totalFrames: 61,

    scenes: [
      {
        startFrame: 0,
        endFrame: 31,
        fadeInFrames: 0,
        fadeOutFrames: 7,
      },
      {
        startFrame: 31,
        endFrame: 61,
        fadeInFrames: 7,
        fadeOutFrames: 0,
      },
    ],
  });

  const outgoing = result.cues[0];
  const incoming = result.cues[1];

  assert.ok(outgoing);
  assert.ok(incoming);

  assert.equal(outgoing.startFrame, 24);
  assert.equal(outgoing.startSeconds, 24 / 30);
  assert.equal(outgoing.durationSeconds, 7 / 30);

  assert.equal(incoming.startFrame, 31);
  assert.equal(incoming.startSeconds, 31 / 30);

  assert.equal(result.durationSeconds, 61 / 30);
});

test("fade transition plan is deterministic and preserves its input", () => {
  const timeline = createTimeline();
  const original = structuredClone(timeline);

  const first = buildFadeTransitionPlan(timeline);
  const second = buildFadeTransitionPlan(timeline);

  assert.deepEqual(first, second);
  assert.deepEqual(timeline, original);
});