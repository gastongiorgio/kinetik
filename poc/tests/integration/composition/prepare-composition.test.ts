import assert from "node:assert/strict";
import {
    mkdir,
    mkdtemp,
    readFile,
    readdir,
    rm,
    stat,
    writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import sharp from "sharp";
import { runProcess } from "../../../src/process/run-process.js";
import { prepareComposition } from "../../../src/composition/prepare-composition.js";

// Evita bloqueos de archivos temporales durante
// las pruebas de Sharp en Windows.
sharp.cache(false);

/**
 * Crea una configuración multimedia reproducible
 * con una imagen y un video sintéticos.
 *
 * Cada prueba utiliza un directorio independiente.
 */
async function createFixture(
    context: TestContext,
    startSeconds = 0.4,
) {
    const directory = await mkdtemp(
        join(tmpdir(), "kinetik-composition-test-"),
    );

    context.after(async () => {
        await rm(directory, {
            recursive: true,
            force: true,
            maxRetries: 5,
            retryDelay: 100,
        });
    });

    const mediaDirectory = join(directory, "media");

    await mkdir(mediaDirectory);

    const imagePath = join(mediaDirectory, "image.png");
    const videoPath = join(mediaDirectory, "video.mp4");

    const configPath = join(directory, "config.json");

    const outputDirectory = join(
        directory,
        "production",
    );

    await sharp({
        create: {
            width: 160,
            height: 90,
            channels: 3,
            background: "#2563EB",
        },
    })
        .png()
        .toFile(imagePath);

    await runProcess("ffmpeg", [
        "-hide_banner",
        "-loglevel", "error",
        "-nostdin",
        "-n",

        "-f", "lavfi",
        "-i", "testsrc2=size=160x90:rate=25",

        "-t", "2",

        "-vf", "setsar=1",

        "-c:v", "libx264",
        "-preset", "fast",
        "-pix_fmt", "yuv420p",

        "-an",

        videoPath,
    ]);

    const config = {
        schemaVersion: 1,
        visualStyle: "realistic",

        canvas: {
            width: 720,
            height: 1280,
            fps: 30,
        },

        preferences: {
            backgroundColor: "#101319",
            fit: "cover",

            title: {
                position: "auto",
                size: "auto",
                alignment: "center",
                color: "#FFFFFF",
            },

            transition: {
                type: "fade",
                durationFrames: 3,
            },
        },

        scenes: [
            {
                id: "first-scene",
                durationFrames: 30,
                title: "Primera escena",

                resource: {
                    type: "image",
                    path: "media/image.png",
                    visualStyle: "realistic",
                },
            },
            {
                id: "second-scene",
                durationFrames: 30,
                title: "Segunda escena",
                fit: "contain",

                resource: {
                    type: "video",
                    path: "media/video.mp4",
                    visualStyle: "realistic",
                    startSeconds,
                },
            },
        ],
    };

    await writeFile(
        configPath,
        JSON.stringify(config, null, 2),
        "utf8",
    );

    return {
        directory,
        mediaDirectory,
        imagePath,
        videoPath,
        configPath,
        outputDirectory,
        config,
    };
}

test("prepareComposition prepares all resources and writes a portable manifest", async (t) => {
    const fixture = await createFixture(t);

    const result = await prepareComposition(
        fixture.configPath,
        fixture.outputDirectory,
    );

    const { composition } = result;

    assert.equal(composition.schemaVersion, 1);
    assert.equal(composition.visualStyle, "realistic");
    assert.equal(composition.width, 720);
    assert.equal(composition.height, 1280);
    assert.equal(composition.fps, 30);
    assert.equal(composition.totalFrames, 60);
    assert.equal(composition.durationSeconds, 2);
    assert.equal(composition.scenes.length, 2);

    assert.equal(
        composition.backgroundColor,
        "#101319",
    );

    assert.equal(
        composition.titlePreferences.size,
        "auto",
    );

    const first = composition.scenes[0];
    const second = composition.scenes[1];

    assert.ok(first);
    assert.ok(second);

    assert.equal(first.startFrame, 0);
    assert.equal(first.endFrame, 30);
    assert.equal(first.fadeOutFrames, 3);

    assert.equal(second.startFrame, 30);
    assert.equal(second.endFrame, 60);
    assert.equal(second.fadeInFrames, 3);

    assert.equal(first.asset.type, "image");
    assert.equal(first.asset.path, "assets/scene-001.png");
    assert.equal(first.asset.width, 720);
    assert.equal(first.asset.height, 1280);
    assert.equal(first.asset.fit, "cover");

    assert.equal(second.asset.type, "video");
    assert.equal(second.asset.path, "assets/scene-002.mp4");
    assert.equal(second.asset.width, 720);
    assert.equal(second.asset.height, 1280);
    assert.equal(second.asset.fit, "contain");

    if (second.asset.type === "video") {
        assert.equal(second.asset.durationSeconds, 1);
        assert.equal(second.asset.frameCount, 30);
        assert.equal(second.asset.fps, 30);
        assert.equal(second.asset.hasAudio, false);
        assert.equal(second.asset.startSeconds, 0.4);
    }

    for (const scene of composition.scenes) {
        const assetFile = await stat(
            join(result.outputDirectory, scene.asset.path),
        );

        assert.ok(assetFile.isFile());

        assert.equal(
            assetFile.size,
            scene.asset.sizeBytes,
        );
    }

    const manifestContent = await readFile(
        result.manifestPath,
        "utf8",
    );

    assert.deepEqual(
        JSON.parse(manifestContent),
        composition,
    );

    const outputEntries = await readdir(
        fixture.outputDirectory,
    );

    assert.deepEqual(
        outputEntries.sort(),
        ["assets", "composition.json"],
    );

    const assetEntries = await readdir(
        join(fixture.outputDirectory, "assets"),
    );

    assert.deepEqual(
        assetEntries.sort(),
        ["scene-001.png", "scene-002.mp4"],
    );
});

test("prepareComposition preserves source resources and configuration", async (t) => {
    const fixture = await createFixture(t);

    const imageBefore = await readFile(
        fixture.imagePath,
    );

    const videoBefore = await readFile(
        fixture.videoPath,
    );

    const configBefore = await readFile(
        fixture.configPath,
    );

    await prepareComposition(
        fixture.configPath,
        fixture.outputDirectory,
    );

    assert.deepEqual(
        await readFile(fixture.imagePath),
        imageBefore,
    );

    assert.deepEqual(
        await readFile(fixture.videoPath),
        videoBefore,
    );

    assert.deepEqual(
        await readFile(fixture.configPath),
        configBefore,
    );
});

test("prepareComposition does not overwrite existing productions", async (t) => {
    const fixture = await createFixture(t);

    const first = await prepareComposition(
        fixture.configPath,
        fixture.outputDirectory,
    );

    const manifestBefore = await readFile(
        first.manifestPath,
    );

    const assetsBefore = await Promise.all(
        first.composition.scenes.map((scene) =>
            readFile(
                join(first.outputDirectory, scene.asset.path),
            ),
        ),
    );

    await assert.rejects(
        prepareComposition(
            fixture.configPath,
            fixture.outputDirectory,
        ),
        { code: "EEXIST" },
    );

    assert.deepEqual(
        await readFile(first.manifestPath),
        manifestBefore,
    );

    const assetsAfter = await Promise.all(
        first.composition.scenes.map((scene) =>
            readFile(
                join(first.outputDirectory, scene.asset.path),
            ),
        ),
    );

    assert.deepEqual(
        assetsAfter,
        assetsBefore,
    );

    assert.deepEqual(
        (await readdir(fixture.outputDirectory)).sort(),
        ["assets", "composition.json"],
    );
});

test("prepareComposition cleans incomplete productions after processing failures", async (t) => {
    // El video dura dos segundos. Solicitar un segundo
    // adicional desde el segundo dos debe generar un error.
    const fixture = await createFixture(t, 2);

    const imageBefore = await readFile(
        fixture.imagePath,
    );

    const videoBefore = await readFile(
        fixture.videoPath,
    );

    const unrelatedFile = join(
        fixture.directory,
        "unrelated.txt",
    );

    await writeFile(
        unrelatedFile,
        "Preserve this file",
        "utf8",
    );

    await assert.rejects(
        prepareComposition(
            fixture.configPath,
            fixture.outputDirectory,
        ),
        /Failed to prepare resource in scene "second-scene"/,
    );

    // La producción incompleta debe desaparecer,
    // incluida la imagen preparada anteriormente.
    await assert.rejects(
        stat(fixture.outputDirectory),
        { code: "ENOENT" },
    );

    assert.deepEqual(
        await readFile(fixture.imagePath),
        imageBefore,
    );

    assert.deepEqual(
        await readFile(fixture.videoPath),
        videoBefore,
    );

    assert.equal(
        await readFile(unrelatedFile, "utf8"),
        "Preserve this file",
    );
});

test("prepareComposition rejects invalid configurations before creating output", async (t) => {
    const fixture = await createFixture(t);

    await writeFile(
        fixture.configPath,
        JSON.stringify({
            ...fixture.config,
            visualStyle: "unknown-style",
        }),
        "utf8",
    );

    await assert.rejects(
        prepareComposition(
            fixture.configPath,
            fixture.outputDirectory,
        ),
        { name: "ZodError" },
    );

    await assert.rejects(
        stat(fixture.outputDirectory),
        { code: "ENOENT" },
    );
});