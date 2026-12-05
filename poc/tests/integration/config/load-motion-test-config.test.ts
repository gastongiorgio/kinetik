import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { loadMotionTestConfig } from "../../../src/config/load-motion-test-config.js";

/**
 * Resuelve la ruta absoluta de una configuración de prueba.
 *
 * @param fileName Nombre del archivo JSON.
 * @returns Ruta absoluta del archivo.
 */
function getConfigPath(fileName: string): string {
  return fileURLToPath(new URL(`../../../configs/${fileName}`, import.meta.url));
}

test("loads the default configuration", async () => {
  const config = await loadMotionTestConfig(getConfigPath("motion-test-default.json"));

  assert.deepEqual(config, {
    title: "Kinetik",
    subtitle: "MOTION GRAPHICS",
    backgroundColor: "#101319",
    accentColor: "#2563EB",
    barHeights: [80, 130, 180, 230],
  });
});

test("loads the alternative configuration", async () => {
  const config = await loadMotionTestConfig(getConfigPath("motion-test-alternative.json"));

  assert.deepEqual(config, {
    title: "Crecimiento",
    subtitle: "CONSTRUÍ TU FUTURO",
    backgroundColor: "#052E16",
    accentColor: "#22C55E",
    barHeights: [220, 100, 160, 60],
  });
});

test("rejects an invalid configuration", async () => {
  await assert.rejects(
    () =>
      loadMotionTestConfig(
        getConfigPath("motion-test-invalid.json"),
      ),
    (error: unknown) => {
      assert.ok(error instanceof Error);

      assert.match(error.message, /title:/);
      assert.match(error.message, /backgroundColor:/);
      assert.match(error.message, /accentColor:/);
      assert.match(error.message, /barHeights\.0:/);
      assert.match(error.message, /barHeights\.2:/);
      assert.match(error.message, /barHeights:/);

      return true;
    },
  );
});