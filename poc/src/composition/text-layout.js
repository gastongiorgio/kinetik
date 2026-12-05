"use strict";

/**
 * Motor de ajuste y posicionamiento de textos.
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
    if (!area) {
      throw new Error("Invalid text layout area.");
    }

    const values = [area.x, area.y, area.width, area.height];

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

    const textRects = Array.from(range.getClientRects())
      .filter((rect) => rect.width > 0);

    const tolerance = 0.5;

    const horizontalOverflow =
      element.scrollWidth > element.clientWidth + 1 ||
      textRects.some((rect) =>
        rect.left < bounds.left + padding - tolerance ||
        rect.right > bounds.right - padding + tolerance
      );

    return {
      width: bounds.width,
      height: bounds.height,
      horizontalOverflow,
    };
  }

  /**
   * Comprueba que un color hexadecimal sea válido.
   */
  function isValidColor(color) {
    return typeof color === "string" && /^#[0-9a-fA-F]{6}$/.test(color);
  }

  /**
   * Convierte un color hexadecimal y su opacidad
   * en un color RGBA compatible con CSS.
   */
  function createBackgroundColor(color, opacity) {
    const red = parseInt(color.slice(1, 3), 16);
    const green = parseInt(color.slice(3, 5), 16);
    const blue = parseInt(color.slice(5, 7), 16);

    return `rgba(${red}, ${green}, ${blue}, ${opacity})`;
  }

  /**
   * Calcula el tamaño, la posición y la apariencia
   * de un bloque de texto.
   *
   * El modo automático busca el mayor tamaño de fuente
   * que permite acomodar el contenido.
   *
   * Los valores manuales se respetan. Si el contenido
   * desborda el área disponible, se generan advertencias.
   *
   * @param {HTMLElement} element Elemento de texto.
   * @param {Object} preferences Preferencias visuales.
   * @param {Object} area Área disponible en píxeles.
   * @param {Object} options Parámetros de ajuste.
   * @returns {Object|null} Resultado del posicionamiento.
   */
  function layoutTextBlock(element, preferences, area, options = {}) {
    validateArea(area);

    if (!element || !element.isConnected) {
      throw new Error("Text element must be connected to the document.");
    }

    const {
      fontSizes = DEFAULT_FONT_SIZES,
      padding = 12,
      maxHeightRatio = 0.3,
      autoPosition = "top",
    } = options;

    const position = preferences.position ?? "auto";
    const size = preferences.size ?? "auto";
    const alignment = preferences.alignment ?? "center";
    const color = preferences.color ?? "#FFFFFF";

    const fontFamily = preferences.fontFamily ?? options.fontFamily ?? "Arial, sans-serif";
    const fontWeight = preferences.fontWeight ?? options.fontWeight ?? 700;
    const lineHeight = preferences.lineHeight ?? options.lineHeight ?? 1.15;

    const backgroundColor = preferences.backgroundColor ?? "#000000";
    const backgroundOpacity = preferences.backgroundOpacity ?? 0.72;
    const borderRadius = preferences.borderRadius ?? 12;

    const blockWidth = preferences.blockWidth ?? area.width;

    if (
      !["auto", "top", "center", "bottom", "manual"].includes(position) ||
      !["auto", "small", "medium", "large", "manual"].includes(size) ||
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
      !sizes.every((value) => Number.isSafeInteger(value) && value > 0) ||
      fontSizes.min > fontSizes.max ||
      [fontSizes.small, fontSizes.medium, fontSizes.large].some((value) =>
        value < fontSizes.min || value > fontSizes.max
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
      area.width <= padding * 2
    ) {
      throw new Error("Invalid text layout options.");
    }

    if (
      typeof fontFamily !== "string" ||
      !fontFamily.trim() ||
      !Number.isInteger(fontWeight) ||
      fontWeight < 100 ||
      fontWeight > 900 ||
      fontWeight % 100 !== 0 ||
      !Number.isFinite(lineHeight) ||
      lineHeight <= 0 ||
      !isValidColor(color)
    ) {
      throw new Error("Invalid typography preferences.");
    }

    if (
      preferences.lineHeight !== undefined &&
      (lineHeight < 1 || lineHeight > 2.5)
    ) {
      throw new Error("Invalid typography preferences.");
    }

    if (
      !Number.isFinite(blockWidth) ||
      blockWidth <= padding * 2 ||
      (preferences.blockWidth !== undefined &&
        !Number.isSafeInteger(blockWidth))
    ) {
      throw new Error("Invalid text block width.");
    }

    if (
      !isValidColor(backgroundColor) ||
      !Number.isFinite(backgroundOpacity) ||
      backgroundOpacity < 0 ||
      backgroundOpacity > 1 ||
      !Number.isInteger(borderRadius) ||
      borderRadius < 0 ||
      borderRadius > 100
    ) {
      throw new Error("Invalid text background preferences.");
    }

    // El tamaño manual requiere un valor exacto.
    if (size === "manual") {
      if (
        !Number.isSafeInteger(preferences.fontSize) ||
        preferences.fontSize < 12 ||
        preferences.fontSize > 200
      ) {
        throw new Error("Invalid manual font size.");
      }
    } else if (preferences.fontSize !== undefined) {
      throw new Error("fontSize requires manual title size.");
    }

    // La posición manual requiere ambas coordenadas.
    if (position === "manual") {
      if (
        !Number.isSafeInteger(preferences.x) ||
        !Number.isSafeInteger(preferences.y) ||
        preferences.x < 0 ||
        preferences.y < 0
      ) {
        throw new Error("Invalid manual text position.");
      }
    } else if (
      preferences.x !== undefined ||
      preferences.y !== undefined
    ) {
      throw new Error("Coordinates require manual text position.");
    }

    const text = element.textContent?.trim() ?? "";

    if (text.length === 0) {
      element.style.display = "none";
      return null;
    }

    const resolvedPosition = position === "auto" ? autoPosition : position;

    // Los bloques automáticos más estrechos se centran
    // horizontalmente dentro del área disponible.
    const x = position === "manual"
      ? preferences.x
      : area.x + Math.max(0, (area.width - blockWidth) / 2);

    let y = position === "manual" ? preferences.y : area.y;

    let maxBlockHeight = Math.floor(area.height * maxHeightRatio);

    // Si el bloque manual comienza dentro del área,
    // también se considera el espacio restante por debajo.
    if (
      position === "manual" &&
      y >= area.y &&
      y < area.y + area.height
    ) {
      maxBlockHeight = Math.min(
        maxBlockHeight,
        Math.floor(area.y + area.height - y),
      );
    }

    // Configura un bloque medible antes de animarlo.
    Object.assign(element.style, {
      display: "block",
      position: "absolute",
      boxSizing: "border-box",

      left: `${x}px`,
      top: `${y}px`,
      right: "auto",
      bottom: "auto",

      width: `${blockWidth}px`,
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

      backgroundColor: createBackgroundColor(backgroundColor, backgroundOpacity),
      borderRadius: `${borderRadius}px`,

      whiteSpace: "pre-wrap",
      overflowWrap: "normal",
      wordBreak: "normal",
      overflow: "visible",
    });

    let fontSize;

    if (size === "manual") {
      fontSize = preferences.fontSize;
    } else if (size === "auto") {
      fontSize = fontSizes.max;
    } else {
      fontSize = fontSizes[size];
    }

    element.style.fontSize = `${fontSize}px`;

    let measurement = measureText(element, padding);

    if (measurement.width <= 0 || measurement.height <= 0) {
      throw new Error("Text element cannot be measured. Check its visibility.");
    }

    const fits = (result) =>
      !result.horizontalOverflow &&
      result.height <= maxBlockHeight;

    // Solo el modo automático puede reducir el tamaño.
    if (size === "auto") {
      while (!fits(measurement) && fontSize > fontSizes.min) {
        fontSize -= 1;

        element.style.fontSize = `${fontSize}px`;

        measurement = measureText(element, padding);
      }
    }

    const blockHeight = measurement.height;

    // Las posiciones automáticas y preestablecidas se
    // calculan a partir de la altura real del bloque.
    if (position !== "manual") {
      if (resolvedPosition === "center") {
        y += (area.height - blockHeight) / 2;
      }

      if (resolvedPosition === "bottom") {
        y += area.height - blockHeight;
      }

      y = Math.max(area.y, y);
    }

    element.style.top = `${y}px`;

    const warnings = [];

    if (measurement.horizontalOverflow) {
      warnings.push({
        code: "TEXT_HORIZONTAL_OVERFLOW",
        message: "Text exceeds the available horizontal space.",
      });
    }

    if (blockHeight > maxBlockHeight) {
      warnings.push({
        code: "TEXT_HEIGHT_OVERFLOW",
        message: "Text exceeds the allocated block height.",
      });
    }

    const tolerance = 0.5;

    // Comprueba los cuatro límites del área disponible.
    if (
      x < area.x - tolerance ||
      y < area.y - tolerance ||
      x + measurement.width > area.x + area.width + tolerance ||
      y + blockHeight > area.y + area.height + tolerance
    ) {
      warnings.push({
        code: "TEXT_OUTSIDE_AVAILABLE_AREA",
        message: "Text extends outside the available layout area.",
      });
    }

    return {
      text,

      x,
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
      color,

      backgroundColor,
      backgroundOpacity,
      borderRadius,

      fits: warnings.length === 0,
      warnings,
    };
  }

  // API reutilizable por las composiciones web.
  globalThis.KinetikTextLayout = Object.freeze({
    layoutTextBlock,
  });
})();