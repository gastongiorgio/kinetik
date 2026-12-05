import assert from "node:assert/strict";
import { test } from "node:test";

import { titlePreferencesSchema } from "../../../src/schemas/media-test.schema.js";

test("title preferences preserve previous default values", () => {
  const result = titlePreferencesSchema.parse({});

  assert.deepEqual(result, {
    position: "auto",
    size: "auto",
    alignment: "center",
    color: "#FFFFFF",
  });
});

test("title preferences preserve previous preset configurations", () => {
  const preferences = {
    position: "bottom",
    size: "large",
    alignment: "right",
    color: "#FACC15",
  };

  assert.deepEqual(titlePreferencesSchema.parse(preferences), preferences);
});

test("title preferences accept complete manual configurations", () => {
  const preferences = {
    position: "manual",
    size: "manual",
    alignment: "center",
    color: "#FFFFFF",

    fontFamily: "Georgia",
    fontWeight: 700,
    fontSize: 54,

    x: 80,
    y: 300,
    blockWidth: 480,

    lineHeight: 1.2,

    backgroundColor: "#101319",
    backgroundOpacity: 0.65,
    borderRadius: 16,
  };

  assert.deepEqual(titlePreferencesSchema.parse(preferences), preferences);
});

test("title preferences support automatic size and manual position independently", () => {
  const result = titlePreferencesSchema.parse({
    size: "auto",
    position: "manual",
    x: 80,
    y: 300,
  });

  assert.equal(result.size, "auto");
  assert.equal(result.position, "manual");
  assert.equal(result.x, 80);
  assert.equal(result.y, 300);
  assert.equal(result.fontSize, undefined);
});

test("title preferences support manual size and automatic position independently", () => {
  const result = titlePreferencesSchema.parse({
    size: "manual",
    fontSize: 54,
    position: "auto",
  });

  assert.equal(result.size, "manual");
  assert.equal(result.fontSize, 54);
  assert.equal(result.position, "auto");
  assert.equal(result.x, undefined);
  assert.equal(result.y, undefined);
});

test("title preferences reject missing manual font sizes", () => {
  const result = titlePreferencesSchema.safeParse({ size: "manual" });

  assert.equal(result.success, false);

  if (!result.success) {
    assert.ok(result.error.issues.some((issue) => issue.path.includes("fontSize")));
  }
});

test("title preferences reject missing manual coordinates", () => {
  const invalidPreferences = [
    { position: "manual" },
    { position: "manual", x: 80 },
    { position: "manual", y: 300 },
  ];

  for (const preferences of invalidPreferences) {
    assert.equal(titlePreferencesSchema.safeParse(preferences).success, false);
  }
});

test("title preferences reject conflicting automatic and manual values", () => {
  const invalidPreferences = [
    { size: "auto", fontSize: 54 },
    { size: "large", fontSize: 54 },
    { position: "auto", x: 80 },
    { position: "top", y: 300 },
    { position: "center", x: 80, y: 300 },
  ];

  for (const preferences of invalidPreferences) {
    assert.equal(titlePreferencesSchema.safeParse(preferences).success, false);
  }
});

test("title preferences accept supported font families and weights", () => {
  const families = [
    "Arial",
    "Verdana",
    "Georgia",
    "Impact",
    "Trebuchet MS",
    "Courier New",
  ];

  for (const fontFamily of families) {
    const result = titlePreferencesSchema.parse({ fontFamily });

    assert.equal(result.fontFamily, fontFamily);
  }

  for (let fontWeight = 100; fontWeight <= 900; fontWeight += 100) {
    const result = titlePreferencesSchema.parse({ fontWeight });

    assert.equal(result.fontWeight, fontWeight);
  }
});

test("title preferences reject unsupported typography values", () => {
  const invalidPreferences = [
    { fontFamily: "" },
    { fontFamily: "Unknown Font" },
    { fontFamily: "Arial; display: none" },
    { fontWeight: 0 },
    { fontWeight: 350 },
    { fontWeight: 1000 },
    { fontWeight: "700" },
    { size: "manual", fontSize: 11 },
    { size: "manual", fontSize: 201 },
    { size: "manual", fontSize: 54.5 },
    { size: "manual", fontSize: Infinity },
    { lineHeight: 0 },
    { lineHeight: 3 },
    { lineHeight: NaN },
  ];

  for (const preferences of invalidPreferences) {
    assert.equal(titlePreferencesSchema.safeParse(preferences).success, false);
  }
});

test("title preferences accept coordinate and block width boundaries", () => {
  const minimum = titlePreferencesSchema.parse({
    position: "manual",
    x: 0,
    y: 0,
    blockWidth: 25,
  });

  assert.equal(minimum.x, 0);
  assert.equal(minimum.y, 0);
  assert.equal(minimum.blockWidth, 25);

  const maximum = titlePreferencesSchema.parse({
    position: "manual",
    x: 719,
    y: 1279,
    blockWidth: 720,
  });

  assert.equal(maximum.x, 719);
  assert.equal(maximum.y, 1279);
  assert.equal(maximum.blockWidth, 720);
});

test("title preferences reject invalid coordinates and block widths", () => {
  const invalidPreferences = [
    { position: "manual", x: -1, y: 100 },
    { position: "manual", x: 720, y: 100 },
    { position: "manual", x: 100, y: -1 },
    { position: "manual", x: 100, y: 1280 },
    { position: "manual", x: 10.5, y: 100 },
    { blockWidth: 0 },
    { blockWidth: 24 },
    { blockWidth: 721 },
    { blockWidth: 480.5 },
  ];

  for (const preferences of invalidPreferences) {
    assert.equal(titlePreferencesSchema.safeParse(preferences).success, false);
  }
});

test("title preferences accept transparent and opaque backgrounds", () => {
  for (const backgroundOpacity of [0, 0.5, 1]) {
    const result = titlePreferencesSchema.parse({
      backgroundColor: "#101319",
      backgroundOpacity,
      borderRadius: 16,
    });

    assert.equal(result.backgroundColor, "#101319");
    assert.equal(result.backgroundOpacity, backgroundOpacity);
    assert.equal(result.borderRadius, 16);
  }
});

test("title preferences reject invalid background settings", () => {
  const invalidPreferences = [
    { backgroundColor: "black" },
    { backgroundColor: "#123" },
    { backgroundColor: "#12345678" },
    { backgroundColor: "red; display: none" },
    { backgroundOpacity: -0.1 },
    { backgroundOpacity: 1.1 },
    { backgroundOpacity: NaN },
    { borderRadius: -1 },
    { borderRadius: 101 },
    { borderRadius: 1.5 },
  ];

  for (const preferences of invalidPreferences) {
    assert.equal(titlePreferencesSchema.safeParse(preferences).success, false);
  }
});

test("title preferences reject unknown properties", () => {
  const result = titlePreferencesSchema.safeParse({
    fontFamily: "Arial",
    unknownProperty: true,
  });

  assert.equal(result.success, false);
});