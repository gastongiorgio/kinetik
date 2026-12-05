import assert from "node:assert/strict";
import { mkdir, readFile, writeFile, copyFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { buildMediaProjectHtml } from "../src/hyperframes/build-media-project.ts";
import { buildFadeTransitionPlan } from "../src/hyperframes/build-fade-transition.ts";
import { segmentSubtitles } from "../src/subtitles/segment-subtitles.ts";

const poc = fileURLToPath(new URL("../", import.meta.url));

const sourceDirectory = join(poc, "outputs", "composition-representative-prepared");
const subtitlesPath = join(poc, "outputs", "subtitles-semantic-valentina", "subtitles.json");
const outputDirectory = join(poc, "outputs", "composition-representative");

const composition = JSON.parse(
  await readFile(join(sourceDirectory, "composition.json"), "utf8")
);

const subtitles = JSON.parse(
  await readFile(subtitlesPath, "utf8")
);

const { width, height, fps, totalFrames, durationSeconds } = composition;

assert.equal(width, 1080);
assert.equal(height, 1920);
assert.equal(fps, 30);
assert.equal(totalFrames, 900);
assert.equal(durationSeconds, 30);
assert.equal(composition.scenes.length, 5);
assert.equal(subtitles.words.length, 78);
assert.equal(subtitles.durationMs, 29040);

// Reutiliza el perfil conservador validado en POC-013.
const margins = {
  left: 120,
  top: 270,
  right: 300,
  bottom: 680
};

const area = {
  x: margins.left,
  y: margins.top,
  width: width - margins.left - margins.right,
  height: height - margins.top - margins.bottom
};

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

// Protege la integración experimental ante cambios del generador HTML.
function insertBefore(html, marker, content) {
  assert.equal(
    html.split(marker).length,
    2,
    `Expected exactly one HTML marker: ${marker}`
  );

  return html.replace(marker, () => content + marker);
}

const fadePlan = buildFadeTransitionPlan(composition);

assert.equal(fadePlan.cues.length, 8);

// Conserva las marcas individuales y deriva los intervalos de visualización.
const subtitleGroups = segmentSubtitles(subtitles.words).map(group => {
  const startFrame = Math.round(group.startMs * fps / 1000);
  const endFrame = Math.round(group.endMs * fps / 1000);

  assert.ok(startFrame >= 0);
  assert.ok(endFrame > startFrame);
  assert.ok(endFrame <= totalFrames);

  return {
    ...group,
    startFrame,
    endFrame,
    startSeconds: startFrame / fps,
    durationSeconds: (endFrame - startFrame) / fps
  };
});

assert.equal(subtitleGroups.length, 14);

const titleClips = composition.scenes
  .filter(scene => scene.title.trim())
  .map(scene => `
    <div
      id="title-${scene.index}"
      class="clip title-clip"
      data-start="${scene.startSeconds}"
      data-duration="${scene.durationSeconds}"
      data-track-index="1"
    >
      <div class="title-text">${escapeHtml(scene.title)}</div>
    </div>
  `).join("\n");

const subtitleClips = subtitleGroups.map((group, index) => `
    <div
      id="subtitle-${index}"
      class="clip subtitle-clip"
      data-start="${group.startSeconds}"
      data-duration="${group.durationSeconds}"
      data-track-index="3"
    >
      <div class="subtitle-text">${escapeHtml(group.text)}</div>
    </div>
`).join("\n");

const textStyles = `
    .title-clip, .subtitle-clip {
      position: absolute;
      inset: 0;
      pointer-events: none;
    }

    .title-clip {
      z-index: 1;
    }

    .subtitle-clip {
      z-index: 3;
    }
`;

const textRuntime = `
  <script src="./assets/text-layout.js"></script>

  <script>
    "use strict";

    (function () {
      const root = document.getElementById("main");
      const engine = globalThis.KinetikTextLayout;
      const area = ${JSON.stringify(area)};

      if (!root || !engine) {
        throw new Error("Text layout engine is unavailable.");
      }

      const fixture = document.createElement("div");

      Object.assign(fixture.style, {
        position: "absolute",
        left: "-10000px",
        top: "0",
        width: ${width} + "px",
        height: ${height} + "px",
        visibility: "hidden",
        pointerEvents: "none"
      });

      document.body.appendChild(fixture);

      const results = [];

      function layout(selector, preferences) {
        for (const element of root.querySelectorAll(selector)) {
          const measurable = element.cloneNode(true);

          fixture.appendChild(measurable);

          const result = engine.layoutTextBlock(
            measurable,
            preferences,
            area,
            { padding: 18 }
          );

          if (!result || !result.fits) {
            throw new Error(
              "Text does not fit safe area: " +
              element.textContent + " | " +
              JSON.stringify(result)
            );
          }

          element.style.cssText = measurable.style.cssText;
          measurable.remove();

          results.push({
            clipId: element.parentElement.id,
            ...result
          });
        }
      }

      try {
        layout(".title-text", {
          position: "top",
          size: "auto",
          fontFamily: "Arial",
          fontWeight: 700,
          alignment: "center",
          color: "#FACC15",
          backgroundColor: "#101319",
          backgroundOpacity: 0.72,
          borderRadius: 16
        });

        layout(".subtitle-text", {
          position: "bottom",
          size: "auto",
          fontFamily: "Arial",
          fontWeight: 700,
          alignment: "center",
          color: "#FFFFFF",
          backgroundColor: "#000000",
          backgroundOpacity: 0.72,
          borderRadius: 16
        });
      } finally {
        fixture.remove();
      }

      globalThis.KinetikSafeAreaResults = {
        area,
        results
      };

      console.info(
        "[Kinetik] Safe area layout:",
        JSON.stringify(globalThis.KinetikSafeAreaResults)
      );
    })();
  </script>
`;

// Reutiliza el generador multimedia y las transiciones existentes.
let html = buildMediaProjectHtml(composition, {
  includeTitles: false,
  includeTransitions: true
});

// Incorpora las capas experimentales de texto.
html = insertBefore(html, "</style>", textStyles);
html = insertBefore(html, "\n  </div>\n", titleClips + subtitleClips);
html = insertBefore(html, "</body>", textRuntime);

const manifest = {
  width,
  height,
  fps,
  totalFrames,
  durationSeconds,
  sceneCount: composition.scenes.length,
  titleCount: composition.scenes.filter(scene => scene.title.trim()).length,
  subtitleCount: subtitleGroups.length,
  narrationDurationMs: subtitles.durationMs,
  margins,
  safeArea: area,
  fadePlan,
  subtitleGroups
};

// Reserva un directorio exclusivo sin modificar la composición preparada.
await mkdir(outputDirectory);

try {
  await mkdir(join(outputDirectory, "assets"));

  for (const scene of composition.scenes) {
    await copyFile(
      join(sourceDirectory, scene.asset.path),
      join(outputDirectory, scene.asset.path)
    );
  }

  await copyFile(
    join(sourceDirectory, "composition.json"),
    join(outputDirectory, "composition.json")
  );

  await copyFile(
    join(poc, "src", "composition", "text-layout.js"),
    join(outputDirectory, "assets", "text-layout.js")
  );

  await copyFile(
    join(poc, "node_modules", "gsap", "dist", "gsap.min.js"),
    join(outputDirectory, "assets", "gsap.min.js")
  );

  await writeFile(join(outputDirectory, "index.html"), html, {
    encoding: "utf8",
    flag: "wx"
  });

  await writeFile(
    join(outputDirectory, "experiment.json"),
    JSON.stringify(manifest, null, 2) + "\n",
    { encoding: "utf8", flag: "wx" }
  );

  console.log(JSON.stringify(manifest, null, 2));
  console.log("Representative composition generated successfully.");
} catch (error) {
  await rm(outputDirectory, { recursive: true, force: true });

  throw error;
}