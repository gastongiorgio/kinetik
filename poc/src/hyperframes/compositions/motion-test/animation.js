const BAR_HEIGHTS = [80, 130, 180, 230];

/**
 * Construye la línea temporal de la composición Motion Test.
 *
 * @returns {gsap.core.Timeline} Línea temporal pausada y preparada
 * para ser controlada por HyperFrames.
 */
function createMotionTimeline() {
  const tl = gsap.timeline({ paused: true });

  tl.fromTo(
    "#heading",
    {
      opacity: 0,
      scale: 0.8,
    },
    {
      opacity: 1,
      scale: 1,
      duration: 1,
      ease: "none",
    },
    0,
  );

  const bars = document.querySelectorAll(".bar");

  bars.forEach((bar, index) => {
    // Escalona el inicio de las barras en intervalos de 0,25 segundos.
    const startTime = 1 + index * 0.25;

    tl.fromTo(
      bar,
      {
        height: 0,
      },
      {
        height: BAR_HEIGHTS[index],
        duration: 1,
        ease: "none",
      },
      startTime,
    );
  });

  return tl;
}