import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";

import type { PreparedComposition } from "../../../src/composition/prepare-composition.js";
import { buildMediaProjectHtml, writeMediaProject } from "../../../src/hyperframes/build-media-project.js";

/**
 * Manifiesto sintético independiente de archivos
 * multimedia y motores externos.
 */
function createComposition(): PreparedComposition {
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

        scenes: [
            {
                id: "first-scene",
                index: 0,
                title: "Primera escena",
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
                    sizeBytes: 1000,
                },
            },
            {
                id: "second-scene",
                index: 1,
                title: "Segunda escena",
                fit: "contain",

                startFrame: 90,
                endFrame: 210,
                durationFrames: 120,

                startSeconds: 3,
                endSeconds: 7,
                durationSeconds: 4,

                fadeInFrames: 9,
                fadeOutFrames: 9,

                fadeInSeconds: 0.3,
                fadeOutSeconds: 0.3,

                asset: {
                    type: "video",
                    path: "assets/scene-002.mp4",
                    streamIndex: 0,
                    width: 720,
                    height: 1280,
                    aspectRatio: 0.5625,
                    durationSeconds: 4,
                    fps: 30,
                    codec: "h264",
                    pixelFormat: "yuv420p",
                    frameCount: 120,
                    hasAudio: false,
                    sizeBytes: 2000,
                    fit: "contain",
                    startSeconds: 3,
                },
            },
            {
                id: "third-scene",
                index: 2,
                title: "Tercera escena",
                fit: "cover",

                startFrame: 210,
                endFrame: 300,
                durationFrames: 90,

                startSeconds: 7,
                endSeconds: 10,
                durationSeconds: 3,

                fadeInFrames: 9,
                fadeOutFrames: 0,

                fadeInSeconds: 0.3,
                fadeOutSeconds: 0,

                asset: {
                    type: "image",
                    path: "assets/scene-003.png",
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

/**
 * Crea un directorio temporal para comprobar
 * la escritura y protección de proyectos.
 */
async function createProjectFixture(context: TestContext) {
    const outputDirectory = await mkdtemp(join(tmpdir(), "kinetik-hyperframes-test-"));

    context.after(async () => {
        await rm(outputDirectory, {
            recursive: true,
            force: true,
            maxRetries: 5,
            retryDelay: 100,
        });
    });

    const composition = createComposition();
    const manifestPath = join(outputDirectory, "composition.json");
    const assetsDirectory = join(outputDirectory, "assets");

    await mkdir(assetsDirectory);
    await writeFile(manifestPath, JSON.stringify(composition, null, 2), "utf8");

    // Los archivos son marcadores de prueba.
    // No se utilizan para renderizar.
    for (const scene of composition.scenes) {
        await writeFile(
            join(outputDirectory, scene.asset.path),
            `Original asset: ${scene.id}`,
            "utf8",
        );
    }

    return {
        outputDirectory,
        manifestPath,
        composition,
    };
}

// ============================================================
// Generación de composiciones multimedia
// ============================================================

test("buildMediaProjectHtml generates valid root composition attributes", () => {
    const html = buildMediaProjectHtml(createComposition());

    assert.match(html, /<!doctype html>/);
    assert.match(html, /data-composition-id="main"/);
    assert.match(html, /data-no-timeline/);
    assert.match(html, /data-start="0"/);
    assert.match(html, /data-duration="10"/);
    assert.match(html, /data-width="720"/);
    assert.match(html, /data-height="1280"/);
    assert.match(html, /data-fps="30"/);
    assert.match(html, /background: #101319;/);
});

test("buildMediaProjectHtml generates all clips with correct timing and track", () => {
    const html = buildMediaProjectHtml(createComposition());

    const clips = Array.from(
        html.matchAll(/<(?:img|video)\s[^>]+>/g),
        (match) => match[0],
    );

    assert.equal(clips.length, 3);

    const expected = [
        {
            type: "img",
            start: 0,
            duration: 3,
            path: "assets/scene-001.png",
        },
        {
            type: "video",
            start: 3,
            duration: 4,
            path: "assets/scene-002.mp4",
        },
        {
            type: "img",
            start: 7,
            duration: 3,
            path: "assets/scene-003.png",
        },
    ];

    for (const [index, item] of expected.entries()) {
        const clip = clips[index];

        assert.ok(clip);
        assert.ok(clip.startsWith(`<${item.type} `));
        assert.ok(clip.includes(`data-start="${item.start}"`));
        assert.ok(clip.includes(`data-duration="${item.duration}"`));
        assert.ok(clip.includes('data-track-index="0"'));
        assert.ok(clip.includes(`src="${item.path}"`));
    }
});

test("buildMediaProjectHtml starts prepared video playback from zero", () => {
    const html = buildMediaProjectHtml(createComposition());
    const video = html.match(/<video\s[^>]+>/)?.[0];

    assert.ok(video);
    assert.ok(video.includes('data-media-start="0"'));
    assert.ok(!video.includes('data-media-start="3"'));
    assert.match(video, /\bmuted\b/);
    assert.match(video, /\bplaysinline\b/);
    assert.match(video, /preload="auto"/);
});

test("buildMediaProjectHtml supports a variable number of scenes", () => {
    const composition = createComposition();
    const first = composition.scenes[0];

    assert.ok(first);

    composition.scenes = [
        {
            ...first,
            fadeOutFrames: 0,
            fadeOutSeconds: 0,
        },
    ];

    composition.totalFrames = 90;
    composition.durationSeconds = 3;

    const html = buildMediaProjectHtml(composition);
    const clips = Array.from(html.matchAll(/<(?:img|video)\s[^>]+>/g));

    assert.equal(clips.length, 1);
    assert.match(html, /data-duration="3"/);
    assert.doesNotMatch(html, /scene-002\.mp4/);
});

test("buildMediaProjectHtml rejects invalid asset paths", () => {
    const invalidPaths = [
        "../outside.png",
        "assets/../outside.png",
        "https://example.com/image.png",
        "C:/outside.png",
        'assets/image.png" onerror="alert(1)',
        "assets/scene-999.png",
    ];

    for (const path of invalidPaths) {
        const composition = createComposition();
        const first = composition.scenes[0];

        assert.ok(first);

        first.asset.path = path;

        assert.throws(
            () => buildMediaProjectHtml(composition),
            /Invalid prepared asset path/,
        );
    }
});

test("buildMediaProjectHtml rejects invalid background colors", () => {
    const composition = createComposition();

    composition.backgroundColor = "red; display: none";

    assert.throws(
        () => buildMediaProjectHtml(composition),
        /Invalid composition background color/,
    );
});

test("buildMediaProjectHtml is deterministic and preserves its input", () => {
    const composition = createComposition();
    const original = structuredClone(composition);

    const first = buildMediaProjectHtml(composition);
    const second = buildMediaProjectHtml(composition);

    assert.equal(first, second);
    assert.deepEqual(composition, original);
});

test("writeMediaProject writes HTML and preserves manifest and assets", async (t) => {
    const prepared = await createProjectFixture(t);
    const manifestBefore = await readFile(prepared.manifestPath);

    const assetPaths = prepared.composition.scenes.map((scene) =>
        join(prepared.outputDirectory, scene.asset.path)
    );

    const assetsBefore = await Promise.all(assetPaths.map((path) => readFile(path)));
    const result = await writeMediaProject(prepared);

    assert.equal(result.projectDirectory, prepared.outputDirectory);
    assert.equal(result.indexPath, join(prepared.outputDirectory, "index.html"));

    assert.equal(
        await readFile(result.indexPath, "utf8"),
        buildMediaProjectHtml(prepared.composition),
    );

    assert.deepEqual(await readFile(prepared.manifestPath), manifestBefore);

    const assetsAfter = await Promise.all(assetPaths.map((path) => readFile(path)));

    assert.deepEqual(assetsAfter, assetsBefore);
});

test("writeMediaProject does not overwrite existing HTML", async (t) => {
    const prepared = await createProjectFixture(t);
    const result = await writeMediaProject(prepared);
    const original = await readFile(result.indexPath);

    prepared.composition.backgroundColor = "#FFFFFF";

    await assert.rejects(
        writeMediaProject(prepared),
        { code: "EEXIST" },
    );

    assert.deepEqual(await readFile(result.indexPath), original);
});

// ============================================================
// Integración del motor de títulos
// ============================================================

test("titles are disabled by default", async (t) => {
    const prepared = await createProjectFixture(t);
    const html = buildMediaProjectHtml(prepared.composition);

    assert.doesNotMatch(html, /class="clip title-clip"/);
    assert.doesNotMatch(html, /assets\/text-layout\.js/);
    assert.match(html, /data-no-timeline/);

    const result = await writeMediaProject(prepared);

    assert.equal(await readFile(result.indexPath, "utf8"), html);

    await assert.rejects(
        readFile(join(prepared.outputDirectory, "assets", "text-layout.js")),
        { code: "ENOENT" },
    );
});

test("enabled titles match scene timing and use an independent track", () => {
    const composition = createComposition();
    const html = buildMediaProjectHtml(composition, { includeTitles: true });

    const clips = Array.from(
        html.matchAll(/<div\s+id="title-scene-\d+"[^>]*>/g),
        (match) => match[0],
    );

    assert.equal(clips.length, composition.scenes.length);

    for (const [index, scene] of composition.scenes.entries()) {
        const clip = clips[index];

        assert.ok(clip);
        assert.ok(clip.includes(`data-start="${scene.startSeconds}"`));
        assert.ok(clip.includes(`data-duration="${scene.durationSeconds}"`));
        assert.ok(clip.includes('data-track-index="1"'));
        assert.ok(html.includes(`<div class="title-text">${scene.title}</div>`));
    }

    assert.match(html, /assets\/text-layout\.js/);
});

test("title preferences are transferred to the generated composition", () => {
    const composition = createComposition();

    composition.titlePreferences = {
        position: "bottom",
        size: "large",
        alignment: "right",
        color: "#FACC15",
    };

    const html = buildMediaProjectHtml(composition, { includeTitles: true });

    assert.match(html, /data-title-position="bottom"/);
    assert.match(html, /data-title-size="large"/);
    assert.match(html, /data-title-alignment="right"/);
    assert.match(html, /data-title-color="#FACC15"/);
});

test("title content is escaped before insertion into HTML", () => {
    const composition = createComposition();
    const first = composition.scenes[0];

    assert.ok(first);

    first.title = `<script>alert("x")</script> & 'texto'`;

    const html = buildMediaProjectHtml(composition, { includeTitles: true });
    const expected = "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;texto&#39;";

    assert.ok(html.includes(expected));
    assert.doesNotMatch(html, /<script>alert/);
});

test("empty titles do not generate timeline clips", () => {
    const composition = createComposition();
    const first = composition.scenes[0];

    assert.ok(first);

    first.title = "   ";

    const html = buildMediaProjectHtml(composition, { includeTitles: true });

    assert.doesNotMatch(html, /id="title-scene-001"/);
    assert.match(html, /id="title-scene-002"/);
    assert.match(html, /id="title-scene-003"/);

    // El recurso multimedia permanece en la composición.
    assert.match(html, /id="media-scene-001"/);
});

test("writeMediaProject copies the original text layout engine", async (t) => {
    const prepared = await createProjectFixture(t);
    const source = new URL("../../../src/composition/text-layout.js", import.meta.url);
    const original = await readFile(source);

    const result = await writeMediaProject(prepared, { includeTitles: true });

    const destination = join(prepared.outputDirectory, "assets", "text-layout.js");

    assert.deepEqual(await readFile(destination), original);
    assert.deepEqual(await readFile(source), original);

    const html = await readFile(result.indexPath, "utf8");

    assert.match(html, /assets\/text-layout\.js/);
    assert.match(html, /KinetikTitleLayoutResults/);
});

test("writeMediaProject preserves an existing text layout engine", async (t) => {
    const prepared = await createProjectFixture(t);
    const destination = join(prepared.outputDirectory, "assets", "text-layout.js");

    await writeFile(destination, "Existing script", "utf8");

    await assert.rejects(
        writeMediaProject(prepared, { includeTitles: true }),
        { code: "EEXIST" },
    );

    assert.equal(await readFile(destination, "utf8"), "Existing script");

    await assert.rejects(
        readFile(join(prepared.outputDirectory, "index.html")),
        { code: "ENOENT" },
    );
});

test("writeMediaProject cleans its copied script if HTML creation fails", async (t) => {
    const prepared = await createProjectFixture(t);
    const indexPath = join(prepared.outputDirectory, "index.html");

    await writeFile(indexPath, "Existing composition", "utf8");

    await assert.rejects(
        writeMediaProject(prepared, { includeTitles: true }),
        { code: "EEXIST" },
    );

    assert.equal(await readFile(indexPath, "utf8"), "Existing composition");

    await assert.rejects(
        readFile(join(prepared.outputDirectory, "assets", "text-layout.js")),
        { code: "ENOENT" },
    );
});