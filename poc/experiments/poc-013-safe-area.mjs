import { segmentSubtitles } from "../src/subtitles/segment-subtitles.ts";
import { mkdir, readFile, writeFile, copyFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const poc = join(root, "poc");

const sourceDirectory = join(poc, "outputs", "composition-realistic-v7");
const subtitlesPath = join(poc, "outputs", "subtitles-test-alejandro", "subtitles.json");

const width = 1080;
const height = 1920;
const fps = 30;

// Márgenes configurables: izquierda, superior, derecha, inferior.
const args = process.argv.slice(2);

if (args.length !== 0 && args.length !== 4) {
  throw new Error("Expected four safe area margins.");
}

const [left, top, right, bottom] = args.length
  ? args.map(Number)
  : [80, 220, 220, 360];

const margins = { left, top, right, bottom };

if (
  !Object.values(margins).every(value => Number.isSafeInteger(value) && value >= 0) ||
  left + right >= width ||
  top + bottom >= height
) {
  throw new Error("Invalid safe area margins.");
}

const area = {
  x: left,
  y: top,
  width: width - left - right,
  height: height - top - bottom,
};

const outputDirectory = join(
  poc,
  "outputs",
  `composition-safe-area-${left}-${top}-${right}-${bottom}-v3`
);

const composition = JSON.parse(
  await readFile(join(sourceDirectory, "composition.json"), "utf8")
);

const subtitles = JSON.parse(
  await readFile(subtitlesPath, "utf8")
);

if (composition.fps !== fps || composition.totalFrames !== 300) {
  throw new Error("Unexpected source composition timing.");
}

if (!Array.isArray(subtitles.words) || subtitles.words.length === 0) {
  throw new Error("Missing subtitle words.");
}

const durationSeconds = composition.totalFrames / fps;

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

// Reutiliza los recursos preparados y sus tiempos originales.
const mediaClips = composition.scenes.map(scene => {
  if (!/^assets\/scene-\d{3}\.(png|mp4)$/.test(scene.asset.path)) {
    throw new Error("Invalid prepared asset path.");
  }

  const attributes = [
    `id="media-${scene.index}"`,
    'class="clip media-clip"',
    `data-start="${scene.startSeconds}"`,
    `data-duration="${scene.durationSeconds}"`,
    'data-track-index="0"',
    `src="${scene.asset.path}"`,
  ].join(" ");

  if (scene.asset.type === "image") {
    return `<img ${attributes} alt="" />`;
  }

  if (scene.asset.type === "video") {
    return `<video ${attributes} data-media-start="0" preload="auto" muted playsinline></video>`;
  }

  throw new Error("Unsupported media type.");
}).join("\n");

// Los títulos conservan los tiempos de cada escena.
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

// Agrupa subtitulos por unidades de sentido conservando los tiempos originales.
const subtitleGroups = segmentSubtitles(subtitles.words).map(group => {
  const startFrame = Math.round(group.startMs * fps / 1000);
  const endFrame = Math.round(group.endMs * fps / 1000);

  if (startFrame < 0 || endFrame <= startFrame || endFrame > composition.totalFrames) {
    throw new Error("Invalid subtitle group timing.");
  }

  return {
    ...group,
    startFrame,
    endFrame,
    startSeconds: startFrame / fps,
    durationSeconds: (endFrame - startFrame) / fps
  };
});

const subtitleClips = subtitleGroups.map((group, index) => `
    <div
      id="subtitle-${index}"
      class="clip subtitle-clip"
      data-start="${group.startSeconds}"
      data-duration="${group.durationSeconds}"
      data-track-index="2"
    >
      <div class="subtitle-text">${escapeHtml(group.text)}</div>
    </div>
`).join("\n");

const html = `<!doctype html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Kinetik - Safe Area Experiment</title>
  <style>
    * {
      box-sizing: border-box;
    }

    html, body {
      margin: 0;
      width: ${width}px;
      height: ${height}px;
      overflow: hidden;
      background: #101319;
    }

    #main {
      position: relative;
      width: ${width}px;
      height: ${height}px;
      overflow: hidden;
      background: #101319;
    }

    .media-clip {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: contain;
    }

    .title-clip, .subtitle-clip {
      position: absolute;
      inset: 0;
      pointer-events: none;
    }

    .title-clip {
      z-index: 1;
    }

    .subtitle-clip {
      z-index: 2;
    }
  </style>
</head>
<body>
  <div
    id="main"
    data-composition-id="main"
    data-no-timeline
    data-start="0"
    data-duration="${durationSeconds}"
    data-width="${width}"
    data-height="${height}"
    data-fps="${fps}"
  >
    ${mediaClips}
    ${titleClips}
    ${subtitleClips}
  </div>

  <script src="./assets/text-layout.js"></script>

  <script>
    "use strict";

    (function () {
      const root = document.getElementById("main");
      const engine = globalThis.KinetikTextLayout;
      const area = ${JSON.stringify(area)};

      if (!engine) {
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
              "Text does not fit safe area: " + element.textContent + " | " + JSON.stringify(result)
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
</body>
</html>
`;

// No sobrescribe composiciones anteriores.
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
    join(poc, "src", "composition", "text-layout.js"),
    join(outputDirectory, "assets", "text-layout.js")
  );

  await writeFile(join(outputDirectory, "index.html"), html, {
    encoding: "utf8",
    flag: "wx",
  });

  const manifest = {
    width,
    height,
    fps,
    totalFrames: composition.totalFrames,
    durationSeconds,
    margins,
    safeArea: area,
    subtitleGroups,
  };

  await writeFile(
    join(outputDirectory, "experiment.json"),
    JSON.stringify(manifest, null, 2),
    { encoding: "utf8", flag: "wx" }
  );

  console.log(JSON.stringify({
    outputDirectory,
    ...manifest,
  }, null, 2));
} catch (error) {
  await rm(outputDirectory, { recursive: true, force: true });
  throw error;
}