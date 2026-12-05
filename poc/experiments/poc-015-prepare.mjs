import { fileURLToPath } from "node:url";
import { join } from "node:path";
import assert from "node:assert/strict";

import {
  prepareComposition
} from "../src/composition/prepare-composition.ts";

const poc = fileURLToPath(new URL("../", import.meta.url));

const configPath = join(
  poc,
  "configs",
  "media-test-representative.json"
);

const outputDirectory = join(
  poc,
  "outputs",
  "composition-representative-prepared"
);

const result = await prepareComposition(
  configPath,
  outputDirectory
);

const { composition } = result;

assert.equal(composition.width, 1080);
assert.equal(composition.height, 1920);
assert.equal(composition.fps, 30);
assert.equal(composition.totalFrames, 900);
assert.equal(composition.durationSeconds, 30);
assert.equal(composition.scenes.length, 5);

for (const scene of composition.scenes) {
  assert.equal(scene.asset.width, 1080);
  assert.equal(scene.asset.height, 1920);

  if (scene.asset.type === "video") {
    assert.equal(scene.asset.fps, 30);
    assert.equal(scene.asset.frameCount, scene.durationFrames);
  }
}

console.log(JSON.stringify(composition, null, 2));
console.log("Representative composition prepared successfully.");