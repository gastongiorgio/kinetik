import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import sharp from "sharp";
import { inspectImage, prepareImage } from "../../../src/media/image.js";

// Evita que libvips mantenga bloqueados los archivos
// temporales durante las pruebas en Windows.
sharp.cache(false);

/**
 * Crea un directorio temporal independiente para cada prueba.
 *
 * Se elimina automáticamente al finalizar.
 */
async function createTestDirectory(context: TestContext): Promise<string> {
    const directory = await mkdtemp(
        join(tmpdir(), "kinetik-image-test-"),
    );

    context.after(async () => {
        await rm(directory, {
            recursive: true,
            force: true,
            maxRetries: 5,
            retryDelay: 100,
        });
    });

    return directory;
}

/**
 * Genera una imagen horizontal con tres franjas de color.
 *
 * Permite comprobar que el redimensionamiento conserva
 * las proporciones y realiza correctamente los recortes.
 */
async function createLandscapeImage(outputPath: string): Promise<void> {
    const width = 400;
    const height = 200;
    const pixels = Buffer.alloc(width * height * 3);

    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const index = (y * width + x) * 3;

            pixels[index] = x < 100 ? 255 : 0;

            pixels[index + 1] =
                x >= 100 && x < 300 ? 255 : 0;

            pixels[index + 2] = x >= 300 ? 255 : 0;
        }
    }

    await sharp(pixels, {
        raw: {
            width,
            height,
            channels: 3,
        },
    })
        .png()
        .toFile(outputPath);
}

/**
 * Obtiene los valores RGBA de un píxel determinado.
 */
async function readPixel(
    imagePath: string,
    x: number,
    y: number,
): Promise<number[]> {
    const { data, info } = await sharp(imagePath)
        .ensureAlpha()
        .raw()
        .toBuffer({
            resolveWithObject: true,
        });

    const index =
        (y * info.width + x) * info.channels;

    return Array.from(
        data.subarray(index, index + 4),
    );
}

test("inspectImage returns normalized PNG metadata", async (t) => {
    const directory = await createTestDirectory(t);
    const input = join(directory, "input.png");

    await createLandscapeImage(input);

    const metadata = await inspectImage(input);

    assert.equal(metadata.format, "png");
    assert.equal(metadata.width, 400);
    assert.equal(metadata.height, 200);
    assert.equal(metadata.aspectRatio, 2);
    assert.equal(metadata.hasAlpha, false);
    assert.ok(metadata.sizeBytes > 0);
});

test("inspectImage supports JPEG images", async (t) => {
    const directory = await createTestDirectory(t);
    const input = join(directory, "input.jpg");

    await sharp({
        create: {
            width: 400,
            height: 200,
            channels: 3,
            background: "#2563EB",
        },
    })
        .jpeg()
        .toFile(input);

    const metadata = await inspectImage(input);

    assert.equal(metadata.format, "jpeg");
    assert.equal(metadata.width, 400);
    assert.equal(metadata.height, 200);
});

test("contain preserves proportions and adds transparent padding", async (t) => {
    const directory = await createTestDirectory(t);
    const input = join(directory, "input.png");
    const output = join(directory, "contain.png");

    await createLandscapeImage(input);

    const result = await prepareImage(input, output, {
        width: 200,
        height: 400,
        fit: "contain",
    });

    assert.equal(result.width, 200);
    assert.equal(result.height, 400);
    assert.equal(result.fit, "contain");

    assert.equal(
        (await readPixel(output, 100, 0))[3],
        0,
    );

    assert.deepEqual(
        await readPixel(output, 20, 200),
        [255, 0, 0, 255],
    );

    assert.deepEqual(
        await readPixel(output, 100, 200),
        [0, 255, 0, 255],
    );

    assert.deepEqual(
        await readPixel(output, 180, 200),
        [0, 0, 255, 255],
    );
});

test("cover fills the target area and crops the image centrally", async (t) => {
    const directory = await createTestDirectory(t);
    const input = join(directory, "input.png");
    const output = join(directory, "cover.png");

    await createLandscapeImage(input);

    const result = await prepareImage(input, output, {
        width: 200,
        height: 400,
        fit: "cover",
    });

    assert.equal(result.width, 200);
    assert.equal(result.height, 400);

    for (const x of [0, 100, 199]) {
        assert.deepEqual(
            await readPixel(output, x, 200),
            [0, 255, 0, 255],
        );
    }
});

test("prepareImage preserves existing transparency", async (t) => {
    const directory = await createTestDirectory(t);
    const input = join(directory, "transparent.png");
    const output = join(directory, "prepared.png");

    await sharp({
        create: {
            width: 100,
            height: 100,
            channels: 4,
            background: {
                r: 0,
                g: 0,
                b: 0,
                alpha: 0,
            },
        },
    })
        .png()
        .toFile(input);

    await prepareImage(input, output, {
        width: 200,
        height: 200,
        fit: "cover",
    });

    const metadata = await inspectImage(output);

    assert.equal(metadata.hasAlpha, true);

    assert.equal(
        (await readPixel(output, 100, 100))[3],
        0,
    );
});

test("prepareImage rejects invalid target dimensions", async (t) => {
    const directory = await createTestDirectory(t);
    const input = join(directory, "input.png");
    const output = join(directory, "output.png");

    await createLandscapeImage(input);

    for (const width of [0, -1, 1.5, 4097, NaN]) {
        await assert.rejects(
            prepareImage(input, output, {
                width,
                height: 200,
            }),
            /Invalid target dimensions/,
        );
    }
});

test("inspectImage rejects unsupported formats", async (t) => {
    const directory = await createTestDirectory(t);
    const input = join(directory, "input.webp");

    await sharp({
        create: {
            width: 100,
            height: 100,
            channels: 3,
            background: "#2563EB",
        },
    })
        .webp()
        .toFile(input);

    await assert.rejects(
        inspectImage(input),
        /Unsupported image format/,
    );
});

test("prepareImage does not overwrite files or modify originals", async (t) => {
    const directory = await createTestDirectory(t);
    const input = join(directory, "input.png");
    const output = join(directory, "output.png");

    await createLandscapeImage(input);

    const originalBefore = await readFile(input);

    await prepareImage(input, output, {
        width: 200,
        height: 400,
    });

    const outputBefore = await readFile(output);

    await assert.rejects(
        prepareImage(input, output, {
            width: 400,
            height: 400,
        }),
        { code: "EEXIST" },
    );

    assert.deepEqual(
        await readFile(input),
        originalBefore,
    );

    assert.deepEqual(
        await readFile(output),
        outputBefore,
    );
});
