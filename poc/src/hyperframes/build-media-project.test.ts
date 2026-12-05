import assert from "node:assert/strict";

import {
    mkdir,
    mkdtemp,
    readFile,
    rm,
    writeFile,
} from "node:fs/promises";

import { tmpdir } from "node:os";
import { join } from "node:path";

import {
    test,
    type TestContext,
} from "node:test";

import type {
    PreparedComposition,
} from "../composition/prepare-composition.js";

import {
    buildMediaProjectHtml,
    writeMediaProject,
} from "./build-media-project.js";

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
    const outputDirectory = await mkdtemp(
        join(tmpdir(), "kinetik-hyperframes-test-"),
    );

    context.after(async () => {
        await rm(outputDirectory, {
            recursive: true,
            force: true,
            maxRetries: 5,
            retryDelay: 100,
        });
    });

    const composition = createComposition();

    const manifestPath = join(
        outputDirectory,
        "composition.json",
    );

    const assetsDirectory = join(
        outputDirectory,
        "assets",
    );

    await mkdir(assetsDirectory);

    await writeFile(
        manifestPath,
        JSON.stringify(composition, null, 2),
        "utf8",
    );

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
            /Invalid prepared asset path/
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

    const assetPaths = prepared.composition.scenes
        .map((scene) =>
            join(
                prepared.outputDirectory,
                scene.asset.path,
            ),
        );

    const assetsBefore = await Promise.all(assetPaths.map((path) => readFile(path)));

    const result = await writeMediaProject(prepared);

    assert.equal(
        result.projectDirectory,
        prepared.outputDirectory,
    );

    assert.equal(
        result.indexPath,
        join(prepared.outputDirectory, "index.html"),
    );

    assert.equal(
        await readFile(result.indexPath, "utf8"),
        buildMediaProjectHtml(prepared.composition),
    );

    assert.deepEqual(
        await readFile(prepared.manifestPath),
        manifestBefore,
    );

    const assetsAfter = await Promise.all(
        assetPaths.map((path) => readFile(path)),
    );

    assert.deepEqual(
        assetsAfter,
        assetsBefore,
    );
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

    assert.deepEqual(
        await readFile(result.indexPath),
        original,
    );
});
