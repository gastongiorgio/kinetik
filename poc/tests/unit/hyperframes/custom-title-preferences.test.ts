import assert from "node:assert/strict";
import { test } from "node:test";

import type { PreparedComposition } from "../../../src/composition/prepare-composition.js";
import { buildMediaProjectHtml } from "../../../src/hyperframes/build-media-project.js";

/**
 * Composición sintética para comprobar las preferencias
 * personalizadas sin utilizar recursos multimedia reales.
 */
function createComposition(): PreparedComposition {
  return {
    schemaVersion: 1,
    visualStyle: "realistic",
    width: 720,
    height: 1280,
    fps: 30,
    totalFrames: 90,
    durationSeconds: 3,
    backgroundColor: "#101319",

    titlePreferences: {
      position: "manual",
      size: "manual",
      alignment: "center",
      color: "#FACC15",

      fontFamily: "Georgia",
      fontWeight: 700,
      fontSize: 54,

      x: 80,
      y: 300,
      blockWidth: 480,

      lineHeight: 1.2,

      backgroundColor: "#101319",
      backgroundOpacity: 0.65,
      borderRadius: 16,
    },

    scenes: [
      {
        id: "first-scene",
        index: 0,
        title: "Ahorrá más",
        fit: "cover",

        startFrame: 0,
        endFrame: 90,
        durationFrames: 90,

        startSeconds: 0,
        endSeconds: 3,
        durationSeconds: 3,

        fadeInFrames: 0,
        fadeOutFrames: 0,

        fadeInSeconds: 0,
        fadeOutSeconds: 0,

        asset: {
          type: "image",
          path: "assets/scene-001.png",
          width: 720,
          height: 1280,
          format: "png",
          fit: "cover",
          sizeBytes: 1000,
        },
      },
    ],
  };
}

test("custom title preferences are transferred to HTML attributes", () => {
  const composition = createComposition();
  const html = buildMediaProjectHtml(composition, { includeTitles: true });

  const expected = {
    position: "manual",
    size: "manual",
    alignment: "center",
    color: "#FACC15",
    "font-family": "Georgia",
    "font-weight": "700",
    "font-size": "54",
    x: "80",
    y: "300",
    "block-width": "480",
    "line-height": "1.2",
    "background-color": "#101319",
    "background-opacity": "0.65",
    "border-radius": "16",
  };

  for (const [name, value] of Object.entries(expected)) {
    assert.ok(
      html.includes(`data-title-${name}="${value}"`),
      `Missing title attribute: ${name}`,
    );
  }
});

test("custom title preferences preserve zero values", () => {
  const composition = createComposition();

  composition.titlePreferences.x = 0;
  composition.titlePreferences.y = 0;
  composition.titlePreferences.backgroundOpacity = 0;
  composition.titlePreferences.borderRadius = 0;

  const html = buildMediaProjectHtml(composition, { includeTitles: true });

  assert.match(html, /data-title-x="0"/);
  assert.match(html, /data-title-y="0"/);
  assert.match(html, /data-title-background-opacity="0"/);
  assert.match(html, /data-title-border-radius="0"/);
});

test("optional title attributes are omitted for legacy preferences", () => {
  const composition = createComposition();

  composition.titlePreferences = {
    position: "auto",
    size: "auto",
    alignment: "center",
    color: "#FFFFFF",
  };

  const html = buildMediaProjectHtml(composition, { includeTitles: true });

  const optionalAttributes = [
    "font-family",
    "font-weight",
    "font-size",
    "x",
    "y",
    "block-width",
    "line-height",
    "background-color",
    "background-opacity",
    "border-radius",
  ];

  for (const name of optionalAttributes) {
    assert.ok(!html.includes(`data-title-${name}=`));
  }

  assert.match(html, /data-title-position="auto"/);
  assert.match(html, /data-title-size="auto"/);
});

test("custom title preferences are omitted when titles are disabled", () => {
  const composition = createComposition();
  const html = buildMediaProjectHtml(composition);

  assert.doesNotMatch(html, /data-title-/);
  assert.doesNotMatch(html, /class="clip title-clip"/);
  assert.doesNotMatch(html, /KinetikTitleLayoutResults/);

  assert.match(html, /id="media-scene-001"/);
});

test("invalid title preferences are rejected before HTML generation", () => {
  const composition = createComposition();

  delete composition.titlePreferences.fontSize;

  assert.throws(
    () => buildMediaProjectHtml(composition, { includeTitles: true }),
    /Manual title size requires fontSize/,
  );
});

test("custom title generation preserves the original composition", () => {
  const composition = createComposition();
  const original = structuredClone(composition);

  const first = buildMediaProjectHtml(composition, { includeTitles: true });
  const second = buildMediaProjectHtml(composition, { includeTitles: true });

  assert.equal(first, second);
  assert.deepEqual(composition, original);
});