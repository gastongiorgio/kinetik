"use strict";

/**
 * Motor de ajuste automático de textos para composiciones web.
 *
 * Utiliza las mediciones reales del navegador.
 * Es independiente de HyperFrames y GSAP.
 *
 * Debe ejecutarse después de cargar las fuentes y antes
 * de aplicar animaciones o transformaciones visuales.
 */
(function () {
  const DEFAULT_FONT_SIZES = Object.freeze({
    min: 30,
    max: 64,
    small: 36,
    medium: 48,
    large: 60,
  });

  /**
   * Valida el área disponible dentro del lienzo.
   */
  function validateArea(area) {
    const values = [
      area.x,
      area.y,
      area.width,
      area.height,
    ];

    if (
      !values.every(Number.isFinite) ||
      area.x < 0 ||
      area.y < 0 ||
      area.width <= 0 ||
      area.height <= 0
    ) {
      throw new Error("Invalid text layout area.");
    }
  }

  /**
   * Obtiene las dimensiones reales del bloque
   * y comprueba el desbordamiento horizontal.
   */
  function measureText(element, padding) {
    const bounds = element.getBoundingClientRect();

    const range = element.ownerDocument.createRange();

    range.selectNodeContents(element);

    const textRects = Array.from(
      range.getClientRects(),
    ).filter((rect) => rect.width > 0);

    const tolerance = 0.5;

    const horizontalOverflow =
      element.scrollWidth > element.clientWidth + 1 ||
      textRects.some(
        (rect) =>
          rect.left < bounds.left + padding - tolerance ||
          rect.right > bounds.right - padding + tolerance,
      );

    return {
      width: bounds.width,
      height: bounds.height,
      horizontalOverflow,
    };
  }

  /**
   * Calcula el tamaño y la posición de un bloque de texto.
   *
   * El modo automático busca el mayor tamaño de fuente
   * que permite acomodar el contenido.
   *
   * Los tamaños preestablecidos se respetan.
   * Si el texto no entra, se genera una advertencia.
   *
   * @param {HTMLElement} element Elemento de texto.
   * @param {Object} preferences Preferencias visuales.
   * @param {Object} area Área disponible en píxeles.
   * @param {Object} options Parámetros de ajuste.
   * @returns {Object|null} Resultado del posicionamiento.
   */
  function layoutTextBlock(
    element,
    preferences,
    area,
    options = {},
  ) {
    validateArea(area);

    if (!element || !element.isConnected) {
      throw new Error(
        "Text element must be connected to the document.",
      );
    }

    const {
      fontSizes = DEFAULT_FONT_SIZES,
      fontFamily = "Arial, sans-serif",
      fontWeight = 700,
      lineHeight = 1.15,
      padding = 12,
      maxHeightRatio = 0.3,
      autoPosition = "top",
    } = options;

    const position = preferences.position ?? "auto";
    const size = preferences.size ?? "auto";
    const alignment = preferences.alignment ?? "center";
    const color = preferences.color ?? "#FFFFFF";

    if (
      !["auto", "top", "center", "bottom"].includes(position) ||
      !["auto", "small", "medium", "large"].includes(size) ||
      !["left", "center", "right"].includes(alignment) ||
      !["top", "center", "bottom"].includes(autoPosition)
    ) {
      throw new Error("Invalid text layout preferences.");
    }

    const sizes = [
      fontSizes.min,
      fontSizes.max,
      fontSizes.small,
      fontSizes.medium,
      fontSizes.large,
    ];

    if (
      !sizes.every(
        (value) =>
          Number.isSafeInteger(value) && value > 0,
      ) ||
      fontSizes.min > fontSizes.max ||
      [
        fontSizes.small,
        fontSizes.medium,
        fontSizes.large,
      ].some(
        (value) =>
          value < fontSizes.min ||
          value > fontSizes.max,
      )
    ) {
      throw new Error("Invalid font size configuration.");
    }

    if (
      !Number.isFinite(maxHeightRatio) ||
      maxHeightRatio <= 0 ||
      maxHeightRatio > 1 ||
      !Number.isFinite(padding) ||
      padding < 0 ||
      area.width <= padding * 2 ||
      !Number.isFinite(lineHeight) ||
      lineHeight <= 0
    ) {
      throw new Error("Invalid text layout options.");
    }

    const text = element.textContent?.trim() ?? "";

    if (text.length === 0) {
      element.style.display = "none";
      return null;
    }

    const resolvedPosition =
      position === "auto"
        ? autoPosition
        : position;

    const maxBlockHeight = Math.floor(
      area.height * maxHeightRatio,
    );

    // Configura un bloque medible antes de animarlo.
    Object.assign(element.style, {
      display: "block",
      position: "absolute",
      boxSizing: "border-box",

      left: `${area.x}px`,
      top: `${area.y}px`,
      right: "auto",
      bottom: "auto",

      width: `${area.width}px`,
      minWidth: "0",
      maxWidth: "none",

      height: "auto",
      minHeight: "0",
      maxHeight: "none",

      margin: "0",
      padding: `${padding}px`,
      border: "none",

      fontFamily,
      fontWeight: String(fontWeight),
      lineHeight: String(lineHeight),
      textAlign: alignment,
      color,

      whiteSpace: "pre-wrap",
      overflowWrap: "normal",
      wordBreak: "normal",
      overflow: "visible",
    });

    let fontSize =
      size === "auto"
        ? fontSizes.max
        : fontSizes[size];

    element.style.fontSize = `${fontSize}px`;

    let measurement = measureText(element, padding);

    if (
      measurement.width <= 0 ||
      measurement.height <= 0
    ) {
      throw new Error(
        "Text element cannot be measured. Check its visibility.",
      );
    }

    const fits = (result) =>
      !result.horizontalOverflow &&
      result.height <= maxBlockHeight;

    // Busca el mayor tamaño de fuente compatible
    // sin reducirlo por debajo del mínimo permitido.
    if (size === "auto") {
      while (
        !fits(measurement) &&
        fontSize > fontSizes.min
      ) {
        fontSize -= 1;

        element.style.fontSize = `${fontSize}px`;

        measurement = measureText(element, padding);
      }
    }

    const blockHeight = measurement.height;

    let y = area.y;

    if (resolvedPosition === "center") {
      y += (area.height - blockHeight) / 2;
    }

    if (resolvedPosition === "bottom") {
      y += area.height - blockHeight;
    }

    // Evita posicionar el inicio del bloque
    // por encima del área disponible.
    y = Math.max(area.y, y);

    element.style.top = `${y}px`;

    const warnings = [];

    if (measurement.horizontalOverflow) {
      warnings.push({
        code: "TEXT_HORIZONTAL_OVERFLOW",
        message:
          "Text exceeds the available horizontal space.",
      });
    }

    if (blockHeight > maxBlockHeight) {
      warnings.push({
        code: "TEXT_HEIGHT_OVERFLOW",
        message:
          "Text exceeds the allocated block height.",
      });
    }

    if (y + blockHeight > area.y + area.height) {
      warnings.push({
        code: "TEXT_OUTSIDE_AVAILABLE_AREA",
        message:
          "Text extends outside the available layout area.",
      });
    }

    return {
      text,

      x: area.x,
      y,
      width: measurement.width,
      height: blockHeight,

      fontSize,
      fontFamily,
      fontWeight,
      lineHeight,

      position: resolvedPosition,
      size,
      alignment,

      fits: warnings.length === 0,
      warnings,
    };
  }

  // API reutilizable por las composiciones web.
  globalThis.KinetikTextLayout = Object.freeze({
    layoutTextBlock,
  });
})();
