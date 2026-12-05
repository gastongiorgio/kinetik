import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { access, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { CompositionPreparationResult, PreparedComposition, PreparedScene } from "../../../src/composition/prepare-composition.js";
import { buildFadeTransitionPlan } from "../../../src/hyperframes/build-fade-transition.js";
import { buildMediaProjectHtml, writeMediaProject } from "../../../src/hyperframes/build-media-project.js";

/**
 * Crea una composición sintética de dos escenas
 * con una duración total de seis segundos.
 */
function createComposition(): PreparedComposition {
  const scenes: PreparedScene[] = [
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
      fadeOutFrames: 9,
      fadeInSeconds: 0,
      fadeOutSeconds: 0.3,

      asset: {
        type: "image",
        path: "assets/scene-001.png",
        width: 720,
        height: 1280,
        format: "png",
        fit: "cover",
        sizeBytes: 100,
      },
    },
    {
      id: "second-scene",
      index: 1,
      title: "Controlá tus gastos",
      fit: "cover",

      startFrame: 90,
      endFrame: 180,
      durationFrames: 90,

      startSeconds: 3,
      endSeconds: 6,
      durationSeconds: 3,

      fadeInFrames: 9,
      fadeOutFrames: 0,
      fadeInSeconds: 0.3,
      fadeOutSeconds: 0,

      asset: {
        type: "image",
        path: "assets/scene-002.png",
        width: 720,
        height: 1280,
        format: "png",
        fit: "cover",
        sizeBytes: 100,
      },
    },
  ];

  return {
    schemaVersion: 1,
    visualStyle: "realistic",
    width: 720,
    height: 1280,
    fps: 30,
    totalFrames: 180,
    durationSeconds: 6,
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
 * Convierte la composición a cortes directos.
 */
function createCutComposition(): PreparedComposition {
  const composition = createComposition();

  for (const scene of composition.scenes) {
    scene.fadeInFrames = 0;
    scene.fadeOutFrames = 0;
    scene.fadeInSeconds = 0;
    scene.fadeOutSeconds = 0;
  }

  return composition;
}

/**
 * Crea un directorio temporal independiente por prueba.
 *
 * Los recursos son archivos sintéticos porque estas
 * pruebas no necesitan decodificar ni renderizar imágenes.
 */
async function createPreparedProject(
  context: TestContext,
  composition: PreparedComposition = createComposition(),
): Promise<CompositionPreparationResult> {
  const outputDirectory = await mkdtemp(join(tmpdir(), "kinetik-fade-integration-"));

  context.after(async () => {
    await rm(outputDirectory, {
      recursive: true,
      force: true,
      maxRetries: 3,
      retryDelay: 100,
    });
  });

  await mkdir(join(outputDirectory, "assets"));

  for (const scene of composition.scenes) {
    await writeFile(
      join(outputDirectory, scene.asset.path),
      `Synthetic resource: ${scene.id}`,
      "utf8",
    );
  }

  const manifestPath = join(outputDirectory, "composition.json");

  await writeFile(
    manifestPath,
    JSON.stringify(composition, null, 2),
    "utf8",
  );

  return {
    outputDirectory,
    manifestPath,
    composition,
  };
}

test("transitions are disabled by default", () => {
  const composition = createComposition();
  const html = buildMediaProjectHtml(composition);

  assert.match(html, /data-no-timeline/);
  assert.doesNotMatch(html, /gsap\.min\.js/);
  assert.doesNotMatch(html, /transition-overlay/);
  assert.doesNotMatch(html, /window\.__timelines/);
});

test("direct cuts do not require a GSAP timeline", () => {
  const composition = createCutComposition();

  const html = buildMediaProjectHtml(composition, {
    includeTitles: true,
    includeTransitions: true,
  });

  assert.match(html, /data-no-timeline/);
  assert.doesNotMatch(html, /gsap\.min\.js/);
  assert.doesNotMatch(html, /transition-overlay/);

  assert.match(html, /id="media-scene-001"/);
  assert.match(html, /id="title-scene-001"/);
});

test("GSAP is loaded once inside head before runtime initialization", () => {
  const html = buildMediaProjectHtml(createComposition(), {
    includeTitles: true,
    includeTransitions: true,
  });

  const script = '<script src="./assets/gsap.min.js"></script>';

  const headStart = html.indexOf("<head>");
  const headEnd = html.indexOf("</head>");
  const scriptPosition = html.indexOf(script);

  const titleRuntimePosition = html.indexOf("const layoutEngine =");
  const fadeRuntimePosition = html.indexOf("const gsap = globalThis.gsap");

  assert.ok(headStart >= 0);
  assert.ok(headEnd > headStart);
  assert.ok(scriptPosition > headStart);
  assert.ok(scriptPosition < headEnd);

  assert.ok(titleRuntimePosition > scriptPosition);
  assert.ok(fadeRuntimePosition > scriptPosition);

  assert.equal(
    html.split(script).length - 1,
    1,
    "GSAP must be loaded exactly once.",
  );

  assert.doesNotMatch(html, /data-no-timeline/);
});

test("fade overlay covers the composition for its full duration", () => {
  const html = buildMediaProjectHtml(createComposition(), {
    includeTitles: true,
    includeTransitions: true,
  });

  const overlay = html.match(/<div\s+id="transition-overlay"[^>]*>/);

  assert.ok(overlay);

  assert.match(overlay[0], /data-start="0"/);
  assert.match(overlay[0], /data-duration="6"/);
  assert.match(overlay[0], /data-track-index="2"/);
  assert.match(overlay[0], /aria-hidden="true"/);

  const styles = html.match(/\.transition-overlay\s*\{([^}]+)\}/);

  assert.ok(styles);

  assert.match(styles[0], /position:\s*absolute/);
  assert.match(styles[0], /inset:\s*0/);
  assert.match(styles[0], /width:\s*100%/);
  assert.match(styles[0], /height:\s*100%/);
  assert.match(styles[0], /z-index:\s*2/);
  assert.match(styles[0], /opacity:\s*0/);
  assert.match(styles[0], /background:\s*#101319/);
  assert.match(styles[0], /pointer-events:\s*none/);
});

test("fade runtime receives the original frame-based transition plan", () => {
  const composition = createComposition();

  const html = buildMediaProjectHtml(composition, {
    includeTransitions: true,
  });

  const serializedPlan = html.match(/const plan = (\{[^\n]+\});/);

  assert.ok(serializedPlan);
  assert.ok(serializedPlan[1]);

  const actual = JSON.parse(serializedPlan[1]);
  const expected = buildFadeTransitionPlan(composition);

  assert.deepEqual(actual, expected);

  assert.match(
    html,
    /gsap\.timeline\(\{\s*paused:\s*true\s*\}\)/,
  );

  assert.match(html, /immediateRender:\s*false/);
  assert.match(html, /ease:\s*"none"/);

  assert.match(
    html,
    /window\.__timelines\["main"\]\s*=\s*timeline/,
  );

  assert.match(html, /timeline\.seek\(0\)/);
});

test("fade transitions can be enabled without titles", () => {
  const html = buildMediaProjectHtml(createComposition(), {
    includeTransitions: true,
  });

  assert.match(html, /gsap\.min\.js/);
  assert.match(html, /id="transition-overlay"/);

  assert.doesNotMatch(html, /class="clip title-clip"/);
  assert.doesNotMatch(html, /assets\/text-layout\.js/);
  assert.doesNotMatch(html, /data-title-/);
});

test("writeMediaProject copies both local scripts and preserves resources", async (context) => {
  const prepared = await createPreparedProject(context);

  const originalManifest = await readFile(prepared.manifestPath);

  const imagePath = join(prepared.outputDirectory, "assets", "scene-001.png");
  const originalImage = await readFile(imagePath);

  const result = await writeMediaProject(prepared, {
    includeTitles: true,
    includeTransitions: true,
  });

  const gsapSource = new URL("../../../node_modules/gsap/dist/gsap.min.js", import.meta.url);
  const layoutSource = new URL("../../../src/composition/text-layout.js", import.meta.url);

  const gsapPath = join(prepared.outputDirectory, "assets", "gsap.min.js");
  const layoutPath = join(prepared.outputDirectory, "assets", "text-layout.js");

  assert.deepEqual(
    await readFile(gsapPath),
    await readFile(gsapSource),
  );

  assert.deepEqual(
    await readFile(layoutPath),
    await readFile(layoutSource),
  );

  assert.deepEqual(await readFile(prepared.manifestPath), originalManifest);
  assert.deepEqual(await readFile(imagePath), originalImage);

  assert.equal(
    await readFile(result.indexPath, "utf8"),
    buildMediaProjectHtml(prepared.composition, {
      includeTitles: true,
      includeTransitions: true,
    }),
  );
});

test("writeMediaProject does not copy GSAP for direct cuts", async (context) => {
  const prepared = await createPreparedProject(context, createCutComposition());

  await writeMediaProject(prepared, {
    includeTitles: true,
    includeTransitions: true,
  });

  const gsapPath = join(prepared.outputDirectory, "assets", "gsap.min.js");
  const layoutPath = join(prepared.outputDirectory, "assets", "text-layout.js");

  await assert.rejects(access(gsapPath), {
    code: "ENOENT",
  });

  await access(layoutPath);
});

test("writeMediaProject preserves existing GSAP and cleans newly copied scripts", async (context) => {
  const prepared = await createPreparedProject(context);

  const gsapPath = join(prepared.outputDirectory, "assets", "gsap.min.js");
  const layoutPath = join(prepared.outputDirectory, "assets", "text-layout.js");
  const indexPath = join(prepared.outputDirectory, "index.html");

  const originalGsap = "Existing GSAP must remain unchanged.";

  await writeFile(gsapPath, originalGsap, "utf8");

  await assert.rejects(
    () => writeMediaProject(prepared, {
      includeTitles: true,
      includeTransitions: true,
    }),
    {
      code: "EEXIST",
    },
  );

  assert.equal(await readFile(gsapPath, "utf8"), originalGsap);

  await assert.rejects(access(layoutPath), {
    code: "ENOENT",
  });

  await assert.rejects(access(indexPath), {
    code: "ENOENT",
  });
});

test("writeMediaProject cleans both copied scripts when HTML already exists", async (context) => {
  const prepared = await createPreparedProject(context);

  const indexPath = join(prepared.outputDirectory, "index.html");
  const gsapPath = join(prepared.outputDirectory, "assets", "gsap.min.js");
  const layoutPath = join(prepared.outputDirectory, "assets", "text-layout.js");

  const originalHtml = "<!doctype html><html><body>Existing project</body></html>";

  const originalManifest = await readFile(prepared.manifestPath);

  await writeFile(indexPath, originalHtml, "utf8");

  await assert.rejects(
    () => writeMediaProject(prepared, {
      includeTitles: true,
      includeTransitions: true,
    }),
    {
      code: "EEXIST",
    },
  );

  assert.equal(await readFile(indexPath, "utf8"), originalHtml);

  assert.deepEqual(
    await readFile(prepared.manifestPath),
    originalManifest,
  );

  await assert.rejects(access(gsapPath), {
    code: "ENOENT",
  });

  await assert.rejects(access(layoutPath), {
    code: "ENOENT",
  });
});