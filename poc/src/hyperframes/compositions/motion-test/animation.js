/**
 * Aplica los parámetros visuales dentro de la composición.
 *
 * @param {HTMLElement} root Contenedor de la composición.
 * @param {Object} variables Variables resueltas por HyperFrames.
 */
function applyVariables(root, variables) {
  const title = root.querySelector("h1");
  const subtitle = root.querySelector("p");
  const icon = root.querySelector("svg circle");
  const bars = root.querySelectorAll(".bar");

  if (!title || !subtitle || !icon || bars.length !== 4) {
    throw new Error("Invalid Motion Test HTML structure.");
  }

  title.textContent = variables.title;
  subtitle.textContent = variables.subtitle;

  root.style.backgroundColor = variables.backgroundColor;

  icon.setAttribute("fill", variables.accentColor);

  bars.forEach((bar) => {
    bar.style.backgroundColor = variables.accentColor;
  });
}

/**
 * Construye la línea temporal parametrizada de Motion Test.
 *
 * @param {HTMLElement} root Contenedor de la composición.
 * @param {Object} variables Variables resueltas por HyperFrames.
 * @returns {gsap.core.Timeline} Línea temporal pausada.
 */
function createMotionTimeline(root, variables) {
  applyVariables(root, variables);

  const heading = root.querySelector("h1")?.parentElement;

  if (!heading) {
    throw new Error("Motion Test heading not found.");
  }

  const barHeights = [
    variables.bar1Height,
    variables.bar2Height,
    variables.bar3Height,
    variables.bar4Height,
  ];

  const tl = gsap.timeline({ paused: true });

  tl.fromTo(
    heading,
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

  const bars = root.querySelectorAll(".bar");

  bars.forEach((bar, index) => {
    const startTime = 1 + index * 0.25;

    tl.fromTo(
      bar,
      {
        height: 0,
      },
      {
        height: barHeights[index],
        duration: 1,
        ease: "none",
      },
      startTime,
    );
  });

  return tl;
}