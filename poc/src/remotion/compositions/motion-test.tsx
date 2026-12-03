import {
  AbsoluteFill,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

const BAR_HEIGHTS = [80, 130, 180, 230];

const BAR_COLORS = [
  "#2563EB",
  "#2563EB",
  "#3B82F6",
  "#60A5FA",
];

const CLAMP = {
  extrapolateLeft: "clamp",
  extrapolateRight: "clamp",
} as const;

/**
 * Composición de prueba para validar animaciones deterministas
 * de texto, figuras vectoriales y gráficos mediante Remotion.
 */
export function MotionTest() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const opacity = interpolate(
    frame,
    [0, fps],
    [0, 1],
    CLAMP,
  );

  const scale = interpolate(
    frame,
    [0, fps],
    [0.8, 1],
    CLAMP,
  );

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#172554",
        color: "#F1F5F9",
        fontFamily: "Arial, sans-serif",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 60,
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          opacity: opacity,
          transform: `scale(${scale})`,
        }}
      >
        <svg
          width={160}
          height={160}
          viewBox="0 0 160 160"
        >
          <circle
            cx={80}
            cy={80}
            r={80}
            fill="#2563EB"
          />

          <path
            d="M65 45 L115 80 L65 115 Z"
            fill="#FFFFFF"
          />
        </svg>

        <h1
          style={{
            fontSize: 90,
            margin: "30px 0 0",
          }}
        >
          Kinetik
        </h1>

        <p
          style={{
            fontSize: 28,
            color: "#94A3B8",
            margin: 0,
            letterSpacing: 3,
          }}
        >
          MOTION GRAPHICS
        </p>
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "flex-end",
          height: 240,
          gap: 20,
        }}
      >
        {BAR_HEIGHTS.map((height, index) => {
          // Escalona el inicio de cada barra en intervalos de 0,25 segundos.
          const startFrame = fps * (1 + index * 0.25);

          const animatedHeight = interpolate(
            frame,
            [startFrame, startFrame + fps],
            [0, height],
            CLAMP,
          );

          return (
            <div
              key={index}
              style={{
                width: 100,
                height: animatedHeight,
                backgroundColor: BAR_COLORS[index],
                borderRadius: 10,
              }}
            />
          );
        })}
      </div>
    </AbsoluteFill>
  );
}