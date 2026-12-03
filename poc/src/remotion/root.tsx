import { Composition } from "remotion";
import { MotionTest } from "./compositions/motion-test.tsx";

const FPS = 30;
const DURATION_SECONDS = 10;

/**
 * Registra las composiciones disponibles y sus parámetros
 * de renderizado en Remotion.
 */
export function RemotionRoot() {
  return (
    <>
      <Composition
        id="MotionTest"
        component={MotionTest}
        durationInFrames={FPS * DURATION_SECONDS}
        fps={FPS}
        width={720}
        height={1280}
      />
    </>
  );
}