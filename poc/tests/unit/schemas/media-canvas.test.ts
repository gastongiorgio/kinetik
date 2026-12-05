import assert from "node:assert/strict";
import { test } from "node:test";

import { mediaTestSchema } from "../../../src/schemas/media-test.schema.js";
import { buildTimeline } from "../../../src/composition/build-timeline.js";

function createConfig(width: number, height: number, fps = 30) {
    return {
        schemaVersion: 1,
        visualStyle: "realistic",
        canvas: {
            width,
            height,
            fps
        },
        preferences: {
            backgroundColor: "#101319",
            fit: "cover",
            title: {
                position: "auto",
                size: "auto"
            },
            transition: {
                type: "cut"
            }
        },
        scenes: [
            {
                id: "scene-01",
                durationFrames: 90,
                title: "Test scene",
                resource: {
                    type: "image",
                    path: "image.png",
                    visualStyle: "realistic"
                }
            }
        ]
    };
}

test("preserves compatibility with vertical HD compositions", () => {
    const config = mediaTestSchema.parse(createConfig(720, 1280));
    const timeline = buildTimeline(config);

    assert.equal(timeline.width, 720);
    assert.equal(timeline.height, 1280);
    assert.equal(timeline.fps, 30);
    assert.equal(timeline.totalFrames, 90);
    assert.equal(timeline.durationSeconds, 3);
});

test("supports vertical Full HD compositions", () => {
    const config = mediaTestSchema.parse(createConfig(1080, 1920));
    const timeline = buildTimeline(config);

    assert.equal(timeline.width, 1080);
    assert.equal(timeline.height, 1920);
    assert.equal(timeline.fps, 30);
    assert.equal(timeline.totalFrames, 90);
    assert.equal(timeline.durationSeconds, 3);
});

test("rejects unsupported canvas dimension combinations", () => {
    const dimensions: [number, number][] = [
        [720, 1920],
        [1080, 1280],
        [1920, 1080],
        [1000, 1000]
    ];

    for (const [width, height] of dimensions) {
        const result = mediaTestSchema.safeParse(createConfig(width, height));

        assert.equal(result.success, false);
    }
});

test("rejects unsupported canvas frame rates", () => {
    for (const fps of [24, 25, 60]) {
        assert.equal(
            mediaTestSchema.safeParse(createConfig(720, 1280, fps)).success,
            false
        );

        assert.equal(
            mediaTestSchema.safeParse(createConfig(1080, 1920, fps)).success,
            false
        );
    }
});