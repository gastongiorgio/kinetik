import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  buildSrt,
  exportSubtitles,
  formatSrtTimestamp
} from "../../../src/subtitles/export-subtitles.js";

import {
  subtitlesSchema,
  type Subtitles
} from "../../../src/schemas/subtitles.schema.js";

const subtitles: Subtitles = {
  schemaVersion: 1,
  engine: "whisper.cpp",
  engineVersion: "1.9.6",
  model: "small",
  method: "dtw",
  language: "es",
  durationMs: 3000,
  text: "Ahorrá 500 dólares.",
  words: [
    { text: "Ahorrá", startMs: 200, endMs: 800 },
    { text: "500", startMs: 800, endMs: 1500 },
    { text: "dólares.", startMs: 1500, endMs: 2500 }
  ],
  warnings: []
};

const expectedSrt = [
  "1",
  "00:00:00,200 --> 00:00:02,500",
  "Ahorrá 500 dólares.",
  ""
].join("\n");

test("formats SRT timestamps correctly", () => {
  assert.equal(formatSrtTimestamp(0), "00:00:00,000");
  assert.equal(formatSrtTimestamp(1234), "00:00:01,234");
  assert.equal(formatSrtTimestamp(61234), "00:01:01,234");
  assert.equal(formatSrtTimestamp(3661234), "01:01:01,234");
});

test("rejects invalid SRT timestamps", () => {
  for (const value of [
    -1,
    1.5,
    NaN,
    Infinity,
    Number.MAX_SAFE_INTEGER + 1
  ]) {
    assert.throws(() => formatSrtTimestamp(value), /Invalid SRT timestamp/);
  }
});

test("builds a valid semantic SRT document", () => {
  assert.equal(buildSrt(subtitles), expectedSrt);
});

test("exports multiple semantic groups preserving their timing", () => {
  const multiple: Subtitles = {
    ...subtitles,
    durationMs: 4500,
    text: "Ahorrá 500 dólares. Invertí con cuidado.",
    words: [
      ...subtitles.words,
      { text: "Invertí", startMs: 2700, endMs: 3200 },
      { text: "con", startMs: 3200, endMs: 3400 },
      { text: "cuidado.", startMs: 3400, endMs: 4200 }
    ]
  };

  const expected = [
    "1",
    "00:00:00,200 --> 00:00:02,500",
    "Ahorrá 500 dólares.",
    "",
    "2",
    "00:00:02,700 --> 00:00:04,200",
    "Invertí con cuidado.",
    ""
  ].join("\n");

  const original = structuredClone(multiple);

  assert.equal(buildSrt(multiple), expected);
  assert.deepEqual(multiple, original);
});

test("applies semantic segmentation to both transcription methods", () => {
  const conventional: Subtitles = {
    ...subtitles,
    method: "conventional"
  };

  assert.equal(buildSrt(subtitles), expectedSrt);
  assert.equal(buildSrt(conventional), expectedSrt);
});

test("rejects invalid subtitle data", () => {
  const invalid: Subtitles = {
    ...subtitles,
    words: [
      {
        text: "Ahorrá",
        startMs: 800,
        endMs: 200
      }
    ]
  };

  assert.throws(() => buildSrt(invalid));
});

test("exports JSON, semantic SRT and TXT preserving UTF-8", async () => {
  const directory = await mkdtemp(join(tmpdir(), "kinetik-subtitles-"));

  try {
    const paths = await exportSubtitles(subtitles, directory);

    const json: unknown = JSON.parse(await readFile(paths.json, "utf8"));

    assert.deepEqual(subtitlesSchema.parse(json), subtitles);

    assert.equal(await readFile(paths.srt, "utf8"), expectedSrt);

    assert.equal(await readFile(paths.txt, "utf8"), "Ahorrá 500 dólares.\n");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("protects existing subtitle files from overwriting", async () => {
  const directory = await mkdtemp(join(tmpdir(), "kinetik-subtitles-"));

  try {
    const paths = await exportSubtitles(subtitles, directory);

    const original = await Promise.all([
      readFile(paths.json, "utf8"),
      readFile(paths.srt, "utf8"),
      readFile(paths.txt, "utf8")
    ]);

    const alternative: Subtitles = {
      ...subtitles,
      method: "conventional"
    };

    await assert.rejects(() => exportSubtitles(alternative, directory), {
      code: "EEXIST"
    });

    const current = await Promise.all([
      readFile(paths.json, "utf8"),
      readFile(paths.srt, "utf8"),
      readFile(paths.txt, "utf8")
    ]);

    assert.deepEqual(current, original);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});