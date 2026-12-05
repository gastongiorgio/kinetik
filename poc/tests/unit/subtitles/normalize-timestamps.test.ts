import assert from "node:assert/strict";
import { test } from "node:test";

import {
    normalizeSubtitles,
    type NormalizeSubtitlesOptions,
} from "../../../src/subtitles/normalize-timestamps.js";

const options: NormalizeSubtitlesOptions = {
    engineVersion: "1.9.6",
    model: "small",
    method: "conventional",
    language: "es",
    durationMs: 2000,
};

test("preserves valid conventional timestamps", () => {
    const result = normalizeSubtitles(
        {
            transcription: [
                {
                    text: " Hola",
                    offsets: { from: 100, to: 500 },
                },
                {
                    text: " mundo.",
                    offsets: { from: 600, to: 1200 },
                },
            ],
        },
        options,
    );

    assert.equal(result.text, "Hola mundo.");

    assert.deepEqual(result.words, [
        { text: "Hola", startMs: 100, endMs: 500 },
        { text: "mundo.", startMs: 600, endMs: 1200 },
    ]);

    assert.equal(result.warnings.length, 0);
});

test("ignores empty segments with a warning", () => {
    const result = normalizeSubtitles(
        {
            transcription: [
                {
                    text: "",
                    offsets: { from: 0, to: 0 },
                },
                {
                    text: " Hola",
                    offsets: { from: 100, to: 500 },
                },
            ],
        },
        options,
    );

    assert.equal(result.words.length, 1);

    assert.ok(
        result.warnings.some(
            (warning) => warning.code === "EMPTY_SEGMENT",
        ),
    );
});

test("repairs zero and short durations without losing words", () => {
    const result = normalizeSubtitles(
        {
            transcription: [
                {
                    text: " En",
                    offsets: { from: 100, to: 200 },
                },
                {
                    text: " un",
                    offsets: { from: 200, to: 200 },
                },
                {
                    text: " año",
                    offsets: { from: 200, to: 600 },
                },
            ],
        },
        options,
    );

    assert.equal(result.text, "En un año");
    assert.equal(result.words.length, 3);

    for (const word of result.words) {
        assert.ok(word.endMs - word.startMs >= 34);
    }

    assert.ok(
        result.warnings.some(
            (warning) => warning.code === "INVALID_TIMESTAMP",
        ),
    );

    assert.ok(
        result.warnings.some(
            (warning) => warning.code === "TIMESTAMP_ADJUSTED",
        ),
    );
});

test("repairs overlapping and out-of-range timestamps", () => {
    const result = normalizeSubtitles(
        {
            transcription: [
                {
                    text: " Hola",
                    offsets: { from: -50, to: 500 },
                },
                {
                    text: " mundo",
                    offsets: { from: 400, to: 2500 },
                },
            ],
        },
        options,
    );

    assert.deepEqual(result.words, [
        { text: "Hola", startMs: 0, endMs: 500 },
        { text: "mundo", startMs: 500, endMs: 2000 },
    ]);

    assert.ok(
        result.warnings.some(
            (warning) =>
                warning.code === "OVERLAPPING_TIMESTAMPS",
        ),
    );
});

test("reconstructs DTW words from multiple tokens", () => {
    const result = normalizeSubtitles(
        {
            transcription: [
                {
                    text: " Recibes tu sueldo?",
                    offsets: { from: 0, to: 2000 },
                    tokens: [
                        { text: "[_BEG_]", id: 50364, t_dtw: -1 },
                        { text: " Re", id: 1300, t_dtw: 20 },
                        { text: "ci", id: 537, t_dtw: 30 },
                        { text: "bes", id: 6446, t_dtw: 40 },
                        { text: " tu", id: 2604, t_dtw: 60 },
                        { text: " su", id: 459, t_dtw: 80 },
                        { text: "el", id: 338, t_dtw: 90 },
                        { text: "do", id: 2595, t_dtw: 100 },
                        { text: "?", id: 30, t_dtw: 120 },
                        { text: "[_TT_100]", id: 50464, t_dtw: -1 },
                    ],
                },
            ],
        },
        { ...options, method: "dtw" },
    );

    assert.equal(result.text, "Recibes tu sueldo?");

    assert.deepEqual(result.words, [
        { text: "Recibes", startMs: 200, endMs: 600 },
        { text: "tu", startMs: 600, endMs: 800 },
        { text: "sueldo?", startMs: 800, endMs: 2000 },
    ]);
});

test("rejects missing DTW timestamps", () => {
    assert.throws(
        () =>
            normalizeSubtitles(
                {
                    transcription: [
                        {
                            text: " Hola",
                            offsets: { from: 0, to: 500 },
                            tokens: [
                                { text: " Hola", id: 100, t_dtw: -1 },
                            ],
                        },
                    ],
                },
                { ...options, method: "dtw" },
            ),
        /Missing DTW timestamp/,
    );
});

test("rejects incomplete DTW reconstructions", () => {
    assert.throws(
        () =>
            normalizeSubtitles(
                {
                    transcription: [
                        {
                            text: " Hola mundo",
                            offsets: { from: 0, to: 1000 },
                            tokens: [
                                { text: " Hola", id: 100, t_dtw: 20 },
                            ],
                        },
                    ],
                },
                { ...options, method: "dtw" },
            ),
        /Reconstructed words do not match/,
    );
});

test("rejects audio that is too short for all words", () => {
    assert.throws(
        () =>
            normalizeSubtitles(
                {
                    transcription: [
                        {
                            text: " Hola",
                            offsets: { from: 0, to: 10 },
                        },
                        {
                            text: " mundo",
                            offsets: { from: 10, to: 20 },
                        },
                    ],
                },
                { ...options, durationMs: 20 },
            ),
        /Audio is too short/,
    );
});
