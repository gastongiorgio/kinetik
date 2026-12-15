import {
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent
} from 'react';
import { Minus, Plus } from 'lucide-react';

import { Button } from '@/components/ui/button';

import type { InitialElementKind } from '@/features/productions/create-initial-element';

import { EditorInsertionTools } from './editor-insertion-tools';

import { EditorContextToolbar } from './editor-context-toolbar';
import {
  EditorSelectionOutline,
  EditorResizeHandles,
  EditorRotationHandle
} from './editor-selection-outline';

import {
  createElementResizeUpdate,
  type ResizeHandle
} from './editor-element-resize';

import { createElementRotationUpdate } from './editor-element-rotation';

import {
  ELEMENT_DRAG_THRESHOLD,
  getCanvasPointer,
  getElementDragPosition,
  type DragPoint
} from './editor-element-drag';

import {
  applyElementUpdate,
  type ElementUpdate
} from '../editor-element-update';

import type { MediaInsertionPoint } from '../create-media-insertion';

import {
  EDITOR_MEDIA_DRAG_TYPE,
  getCanvasDropPoint
} from './editor-media-drag';

import type {
  CompositionDocument,
  CompositionTemporalElement,
  CompositionTextElement,
  CompositionTransform,
  MediaAsset
} from '@kinetik/contracts';

import { getMediaAssetContentUrl } from '@/lib/api/resources';

const MIN_ZOOM = 75;
const MAX_ZOOM = 300;
const ZOOM_STEP = 1;
const FIT_ZOOM = 100;

interface ElementDrag {
  elementId: string;
  pointerId: number;
  zoom: number;
  canvasWidth: number;
  canvasHeight: number;
  initialPointer: DragPoint;
  initialClient: DragPoint;
  initialTransform: CompositionTransform;
  position: DragPoint | null;
}

interface ElementTransformPreview {
  element: CompositionTemporalElement;
  changes: ElementUpdate;
}

interface ElementTransformSession {
  elementId: string;
  pointerId: number;
  handle: ResizeHandle | 'rotate';
  initialElement: CompositionTemporalElement;
  initialPointer: DragPoint;
  initialClient: DragPoint;
  zoom: number;
  canvasWidth: number;
  canvasHeight: number;
  preview: ElementTransformPreview | null;
}

interface EditorCanvasProps {
  onGeometryPreview: (
    preview: {
      elementId: string;
      transform: CompositionTransform;
    } | null
  ) => void;
  onUpdateElementById: (elementId: string, changes: ElementUpdate) => boolean;
  composition: CompositionDocument;
  elements: readonly CompositionTemporalElement[];
  selectedElementId: string | null;
  propertiesOpen: boolean;
  onUpdateElement: (changes: ElementUpdate) => boolean;
  positionOpen: boolean;
  onTogglePosition: () => void;
  onToggleProperties: () => void;
  assets: readonly MediaAsset[];
  onSelectElement: (id: string | null) => void;
  canEdit: boolean;
  onAddElement: (kind: InitialElementKind) => void;
  draggedAssetId: string | null;
  onDropAsset: (assetId: string, point: MediaInsertionPoint) => void;
}

function canvasUnit(value: number, canvasWidth: number): string {
  return `${(value / canvasWidth) * 100}cqw`;
}

function resolveMediaAsset(
  element: CompositionTemporalElement,
  composition: CompositionDocument,
  assets: readonly MediaAsset[]
): MediaAsset | undefined {
  if (element.type !== 'IMAGE' && element.type !== 'VIDEO') {
    return undefined;
  }

  const resourceId = element.properties.resourceId;

  const resource = composition.resources.find(
    (candidate) => candidate.id.toLowerCase() === resourceId.toLowerCase()
  );

  if (
    !resource ||
    !resource.assetFileId ||
    resource.mediaType !== element.type
  ) {
    return undefined;
  }

  const assetFileId = resource.assetFileId.toLowerCase();

  return assets.find(
    (asset) =>
      asset.file.id.toLowerCase() === assetFileId &&
      asset.file.checksum.toLowerCase() === resource.checksum.toLowerCase() &&
      asset.file.metadata.mediaType === resource.mediaType &&
      asset.file.availability === 'AVAILABLE'
  );
}

function MediaPlaceholder() {
  return (
    <div className="flex size-full items-center justify-center overflow-hidden bg-neutral-200 p-1 text-center text-[2cqw] text-neutral-700">
      Recurso no disponible
    </div>
  );
}

interface MediaPreviewProps {
  source: string;
  mediaType: 'IMAGE' | 'VIDEO';
  fit: 'CONTAIN' | 'COVER' | 'STRETCH';
}

function MediaPreview({ source, mediaType, fit }: MediaPreviewProps) {
  const [failed, setFailed] = useState(false);

  const objectFit = {
    CONTAIN: 'contain',
    COVER: 'cover',
    STRETCH: 'fill'
  } as const;

  if (failed) {
    return <MediaPlaceholder />;
  }

  if (mediaType === 'IMAGE') {
    return (
      <img
        src={source}
        alt=""
        draggable={false}
        onError={() => setFailed(true)}
        className="pointer-events-none size-full"
        style={{
          objectFit: objectFit[fit]
        }}
      />
    );
  }

  return (
    <video
      src={source}
      muted
      playsInline
      preload="metadata"
      aria-hidden="true"
      onError={() => setFailed(true)}
      className="pointer-events-none size-full"
      style={{
        objectFit: objectFit[fit]
      }}
    />
  );
}

function ElementContent({
  element,
  composition,
  assets
}: {
  element: CompositionTemporalElement;
  composition: CompositionDocument;
  assets: readonly MediaAsset[];
}) {
  const canvasWidth = composition.canvas.width;

  switch (element.type) {
    case 'TEXT': {
      const properties = element.properties;

      const verticalAlignment = {
        TOP: 'flex-start',
        MIDDLE: 'center',
        BOTTOM: 'flex-end'
      } as const;

      const alignment = {
        LEFT: 'left',
        CENTER: 'center',
        RIGHT: 'right'
      } as const;

      return (
        <div
          className="flex size-full flex-col overflow-hidden"
          style={{
            justifyContent: verticalAlignment[properties.verticalAlignment],
            color: properties.color,
            fontFamily: properties.fontFamily,
            fontSynthesis: 'none',
            fontSize: canvasUnit(properties.fontSize, canvasWidth),
            fontWeight: properties.fontWeight,
            fontStyle: properties.fontStyle === 'ITALIC' ? 'italic' : 'normal',
            textAlign: alignment[properties.alignment],
            lineHeight: properties.lineHeight,
            letterSpacing: canvasUnit(properties.letterSpacing, canvasWidth)
          }}
        >
          <span
            className="w-full shrink-0 whitespace-pre-wrap wrap-break-word after:content-[attr(data-text-end)]"
            data-text-end={
              properties.text === '' || properties.text.endsWith('\n')
                ? '\u200B'
                : undefined
            }
          >
            {properties.text}
          </span>
        </div>
      );
    }

    case 'SHAPE': {
      const properties = element.properties;

      return (
        <div
          className="size-full"
          style={{
            backgroundColor: properties.fillColor ?? 'transparent',
            borderRadius:
              properties.shape === 'ELLIPSE'
                ? '50%'
                : canvasUnit(properties.cornerRadius, canvasWidth),
            borderStyle: properties.stroke ? 'solid' : 'none',
            borderColor: properties.stroke?.color ?? 'transparent',
            borderWidth: properties.stroke
              ? canvasUnit(properties.stroke.width, canvasWidth)
              : 0
          }}
        />
      );
    }

    case 'IMAGE':
    case 'VIDEO': {
      const asset = resolveMediaAsset(element, composition, assets);

      if (!asset) {
        return <MediaPlaceholder />;
      }

      const source = getMediaAssetContentUrl(asset.id);

      return (
        <MediaPreview
          key={source}
          source={source}
          mediaType={element.type}
          fit={element.properties.fit}
        />
      );
    }
  }
}

export function EditorCanvas({
  onGeometryPreview,
  composition,
  elements,
  selectedElementId,
  propertiesOpen,
  onUpdateElement,
  onUpdateElementById,
  positionOpen,
  onTogglePosition,
  onToggleProperties,
  assets,
  onSelectElement,
  canEdit,
  onAddElement,
  draggedAssetId,
  onDropAsset
}: EditorCanvasProps) {
  const { width, height, backgroundColor } = composition.canvas;

  const [zoom, setZoom] = useState(FIT_ZOOM);

  const canvasRef = useRef<HTMLDivElement>(null);

  const [elementTransform, setElementTransform] =
    useState<ElementTransformSession | null>(null);

  if (
    elementTransform &&
    (!canEdit ||
      elementTransform.elementId !== selectedElementId ||
      elementTransform.zoom !== zoom ||
      elementTransform.canvasWidth !== width ||
      elementTransform.canvasHeight !== height ||
      !elements.some(
        (element) =>
          element.id === elementTransform.elementId &&
          element.visible &&
          !element.locked
      ))
  ) {
    setElementTransform(null);
  }

  const [elementDrag, setElementDrag] = useState<ElementDrag | null>(null);

  if (
    elementDrag &&
    (!canEdit ||
      elementDrag.elementId !== selectedElementId ||
      elementDrag.zoom !== zoom ||
      elementDrag.canvasWidth !== width ||
      elementDrag.canvasHeight !== height ||
      !elements.some(
        (element) =>
          element.id === elementDrag.elementId &&
          element.visible &&
          !element.locked
      ))
  ) {
    setElementDrag(null);
  }

  const [textEdit, setTextEdit] = useState<{
    elementId: string;
  } | null>(null);

  const textInputRef = useRef<HTMLTextAreaElement>(null);

  if (
    textEdit &&
    (!canEdit ||
      textEdit.elementId !== selectedElementId ||
      !elements.some(
        (element) =>
          element.id === textEdit.elementId &&
          element.type === 'TEXT' &&
          element.visible &&
          !element.locked
      ))
  ) {
    setTextEdit(null);
  }

  const [elementPreview, setElementPreview] = useState<{
    elementId: string;
    changes: ElementUpdate;
  } | null>(null);

  if (
    elementPreview &&
    (!canEdit ||
      elementPreview.elementId !== selectedElementId ||
      !elements.some(
        (element) => element.id === elementPreview.elementId && !element.locked
      ))
  ) {
    setElementPreview(null);
  }

  const selectedElement = elements.find(
    (element) => element.id === selectedElementId
  );

  // Compartir la geometria temporal sin modificar el documento.
  // El panel recupera los valores definitivos al terminar,
  // cancelar o invalidar la manipulacion.

  useLayoutEffect(() => {
    if (!canEdit || (!positionOpen && !propertiesOpen)) {
      onGeometryPreview(null);
      return;
    }

    if (
      elementTransform &&
      elementTransform.elementId === selectedElementId &&
      elementTransform.preview
    ) {
      onGeometryPreview({
        elementId: elementTransform.elementId,
        transform: elementTransform.preview.element.transform
      });

      return;
    }

    if (
      elementDrag &&
      elementDrag.elementId === selectedElementId &&
      elementDrag.position
    ) {
      onGeometryPreview({
        elementId: elementDrag.elementId,
        transform: {
          ...elementDrag.initialTransform,
          ...elementDrag.position
        }
      });

      return;
    }

    onGeometryPreview(null);
  }, [
    canEdit,
    positionOpen,
    propertiesOpen,
    selectedElementId,
    elementTransform,
    elementDrag,
    onGeometryPreview
  ]);

  const previewMaxHeight = 520;

  const canvasStyle: CSSProperties & {
    '--editor-zoom': number;
  } = {
    '--editor-zoom': zoom / FIT_ZOOM,
    width: `calc(min(100cqw, calc(var(--editor-stage-height, ${previewMaxHeight}px) * ${width / height})) * var(--editor-zoom))`,
    aspectRatio: `${width} / ${height}`,
    containerType: 'inline-size',
    backgroundColor
  };

  function getDisplayedTransform(
    element: CompositionTemporalElement
  ): CompositionTransform {
    if (
      elementTransform?.elementId === element.id &&
      elementTransform.preview
    ) {
      return elementTransform.preview.element.transform;
    }

    if (elementDrag?.elementId === element.id && elementDrag.position) {
      return {
        ...element.transform,
        ...elementDrag.position
      };
    }

    return element.transform;
  }

  function startElementTransform(
    event: PointerEvent<HTMLButtonElement>,
    element: CompositionTemporalElement,
    handle: ResizeHandle | 'rotate'
  ) {
    if (
      !canEdit ||
      !element.visible ||
      element.locked ||
      textEdit?.elementId === element.id ||
      event.button !== 0 ||
      event.isPrimary === false ||
      elementTransform ||
      elementDrag ||
      !canvasRef.current
    ) {
      return;
    }

    const pointer = getCanvasPointer(
      canvasRef.current.getBoundingClientRect(),
      composition.canvas,
      event.clientX,
      event.clientY
    );

    if (!pointer) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    event.currentTarget.focus();

    event.currentTarget.setPointerCapture?.(event.pointerId);

    setElementPreview(null);

    setElementTransform({
      elementId: element.id,
      pointerId: event.pointerId,
      handle,
      initialElement: element,
      initialPointer: pointer,
      initialClient: {
        x: event.clientX,
        y: event.clientY
      },
      zoom,
      canvasWidth: width,
      canvasHeight: height,
      preview: null
    });
  }

  function resolveElementTransform(
    event: PointerEvent<HTMLButtonElement>,
    resize: ElementTransformSession
  ): ElementTransformPreview | null {
    if (!canvasRef.current) {
      return null;
    }

    const distance = Math.hypot(
      event.clientX - resize.initialClient.x,
      event.clientY - resize.initialClient.y
    );

    if (!resize.preview && distance < ELEMENT_DRAG_THRESHOLD) {
      return null;
    }

    const pointer = getCanvasPointer(
      canvasRef.current.getBoundingClientRect(),
      composition.canvas,
      event.clientX,
      event.clientY
    );

    if (!pointer) {
      return null;
    }

    const changes =
      resize.handle === 'rotate'
        ? createElementRotationUpdate(
            resize.initialElement,
            composition.canvas,
            resize.initialPointer,
            pointer,
            event.shiftKey
          )
        : createElementResizeUpdate(
            resize.initialElement,
            composition.canvas,
            resize.handle,
            {
              x: pointer.x - resize.initialPointer.x,
              y: pointer.y - resize.initialPointer.y
            }
          );

    if (!changes) {
      return null;
    }

    const element = applyElementUpdate(resize.initialElement, changes);

    return element ? { element, changes } : null;
  }

  function moveElementTransform(event: PointerEvent<HTMLButtonElement>) {
    if (
      !canEdit ||
      !elementTransform ||
      elementTransform.pointerId !== event.pointerId
    ) {
      return;
    }

    event.stopPropagation();

    const preview = resolveElementTransform(event, elementTransform);

    if (!preview) {
      return;
    }

    setElementTransform({
      ...elementTransform,
      preview
    });
  }

  function finishElementTransform(event: PointerEvent<HTMLButtonElement>) {
    if (!elementTransform || elementTransform.pointerId !== event.pointerId) {
      return;
    }

    event.stopPropagation();

    const preview = resolveElementTransform(event, elementTransform);

    setElementTransform(null);

    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    if (!canEdit || !preview) {
      return;
    }

    const before = elementTransform.initialElement.transform;

    const after = preview.element.transform;

    if (
      before.x === after.x &&
      before.y === after.y &&
      before.width === after.width &&
      before.height === after.height &&
      before.rotation === after.rotation
    ) {
      return;
    }

    onUpdateElementById(elementTransform.elementId, preview.changes);
  }

  function cancelElementTransform() {
    setElementTransform(null);
  }

  function startElementDrag(
    event: PointerEvent<HTMLButtonElement>,
    element: CompositionTemporalElement
  ) {
    if (
      !canEdit ||
      !element.visible ||
      element.locked ||
      event.button !== 0 ||
      event.isPrimary === false ||
      elementDrag ||
      elementTransform ||
      !canvasRef.current
    ) {
      return;
    }

    const pointer = getCanvasPointer(
      canvasRef.current.getBoundingClientRect(),
      composition.canvas,
      event.clientX,
      event.clientY
    );

    if (!pointer) {
      return;
    }

    onSelectElement(element.id);
    setElementPreview(null);

    event.currentTarget.setPointerCapture?.(event.pointerId);

    setElementDrag({
      elementId: element.id,
      pointerId: event.pointerId,
      zoom,
      canvasWidth: width,
      canvasHeight: height,
      initialPointer: pointer,
      initialClient: {
        x: event.clientX,
        y: event.clientY
      },
      initialTransform: { ...element.transform },
      position: null
    });
  }

  function resolveDragPosition(
    event: PointerEvent<HTMLButtonElement>,
    drag: ElementDrag
  ): DragPoint | null {
    if (!canvasRef.current) {
      return null;
    }

    const distance = Math.hypot(
      event.clientX - drag.initialClient.x,
      event.clientY - drag.initialClient.y
    );

    if (drag.position === null && distance < ELEMENT_DRAG_THRESHOLD) {
      return null;
    }

    const pointer = getCanvasPointer(
      canvasRef.current.getBoundingClientRect(),
      composition.canvas,
      event.clientX,
      event.clientY
    );

    if (!pointer) {
      return null;
    }

    const element = elements.find(
      (candidate) => candidate.id === drag.elementId
    );

    return getElementDragPosition(
      drag.initialTransform,
      composition.canvas,
      {
        x: pointer.x - drag.initialPointer.x,
        y: pointer.y - drag.initialPointer.y
      },
      element?.type === 'SHAPE' && element.properties.shape === 'ELLIPSE'
    );
  }

  function moveElementDrag(
    event: PointerEvent<HTMLButtonElement>,
    elementId: string
  ) {
    if (
      !canEdit ||
      !elementDrag ||
      elementDrag.elementId !== elementId ||
      elementDrag.pointerId !== event.pointerId
    ) {
      return;
    }

    const position = resolveDragPosition(event, elementDrag);

    if (!position) {
      return;
    }

    setElementDrag({
      ...elementDrag,
      position
    });
  }

  function finishElementDrag(
    event: PointerEvent<HTMLButtonElement>,
    element: CompositionTemporalElement
  ) {
    if (
      !elementDrag ||
      elementDrag.elementId !== element.id ||
      elementDrag.pointerId !== event.pointerId
    ) {
      return;
    }

    const position = resolveDragPosition(event, elementDrag);

    setElementDrag(null);

    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    if (
      !canEdit ||
      !position ||
      (position.x === element.transform.x && position.y === element.transform.y)
    ) {
      return;
    }

    onUpdateElementById(element.id, {
      type: element.type,
      transform: position
    });
  }

  function cancelElementDrag(elementId: string, pointerId: number) {
    setElementDrag((current) =>
      current?.elementId === elementId && current.pointerId === pointerId
        ? null
        : current
    );
  }

  function startTextEdit(element: CompositionTextElement) {
    if (!canEdit || !element.visible || element.locked) {
      return;
    }

    setElementPreview(null);

    if (textEdit?.elementId === element.id) {
      textInputRef.current?.focus();
      return;
    }

    onSelectElement(element.id);

    setTextEdit({
      elementId: element.id
    });
  }

  function finishTextEdit() {
    setTextEdit(null);
  }
  function zoomOut() {
    setZoom((current) => Math.max(MIN_ZOOM, current - ZOOM_STEP));
  }

  function zoomIn() {
    setZoom((current) => Math.min(MAX_ZOOM, current + ZOOM_STEP));
  }

  return (
    <section
      aria-label="Lienzo de composición"
      className="min-w-0 overflow-hidden rounded-xl border bg-canvas desktop:flex desktop:h-full desktop:min-h-0 desktop:flex-col desktop:rounded-none desktop:border-0"
    >
      <h2 className="sr-only">Lienzo</h2>

      <div className="flex min-w-0 flex-col sm:flex-row desktop:min-h-0 desktop:flex-1">
        <EditorInsertionTools
          key={canEdit ? 'editable' : 'read-only'}
          canEdit={canEdit}
          onAddElement={onAddElement}
        />

        <div className="relative flex min-w-0 flex-1 flex-col desktop:min-h-0">
          {selectedElement && (
            <EditorContextToolbar
              element={
                elementTransform?.elementId === selectedElement.id &&
                elementTransform.preview
                  ? elementTransform.preview.element
                  : selectedElement
              }
              editingText={textEdit?.elementId === selectedElement.id}
              onEditText={() => {
                if (selectedElement.type === 'TEXT') {
                  startTextEdit(selectedElement);
                }
              }}

              canEdit={canEdit && !selectedElement.locked}
              onUpdateElement={onUpdateElement}
              onPreviewElement={(changes) => {
                setElementPreview(
                  changes && canEdit && !selectedElement.locked
                    ? {
                        elementId: selectedElement.id,
                        changes
                      }
                    : null
                );
              }}
              propertiesOpen={propertiesOpen}
              positionOpen={positionOpen}
              onTogglePosition={onTogglePosition}
              onToggleProperties={onToggleProperties}
              onClearSelection={() => onSelectElement(null)}
            />
          )}
          <div
            data-testid="composition-stage"
            className="kinetik-editor-scroll flex min-h-80 max-h-[36rem] min-w-0 overflow-auto overscroll-contain bg-canvas p-4 [container-type:inline-size] sm:p-6 desktop:min-h-0 desktop:max-h-none desktop:flex-1 desktop:p-2 desktop:[container-type:size] desktop:[--editor-stage-height:100cqh]"
            onClick={(event) => {
              if (event.target === event.currentTarget) {
                onSelectElement(null);
              }
            }}
          >
            <div
              ref={canvasRef}
              data-testid="composition-canvas"
              className="workspace-preview relative isolate m-auto shrink-0 overflow-visible"
              style={canvasStyle}
              onDragOver={(event) => {
                if (
                  !canEdit ||
                  !draggedAssetId ||
                  !event.dataTransfer.types.includes(EDITOR_MEDIA_DRAG_TYPE)
                ) {
                  return;
                }

                event.preventDefault();
                event.dataTransfer.dropEffect = 'copy';
              }}
              onDrop={(event) => {
                if (
                  !event.dataTransfer.types.includes(EDITOR_MEDIA_DRAG_TYPE)
                ) {
                  return;
                }

                event.preventDefault();

                const assetId = event.dataTransfer.getData(
                  EDITOR_MEDIA_DRAG_TYPE
                );

                if (!canEdit || !draggedAssetId || assetId !== draggedAssetId) {
                  return;
                }

                const point = getCanvasDropPoint(
                  event.currentTarget.getBoundingClientRect(),
                  composition.canvas,
                  event.clientX,
                  event.clientY
                );

                if (point) {
                  onDropAsset(assetId, point);
                }
              }}
            >
              <div
                data-testid="composition-content-clip"
                className="absolute inset-0 overflow-hidden"
              >
                <button
                  type="button"
                  aria-label="Quitar selección desde el lienzo"
                  className="absolute inset-0 cursor-default"
                  onClick={() => onSelectElement(null)}
                />

                {elements
                  .filter((element) => element.visible)
                  .map((element) => {
                    const previewElement =
                      elementTransform?.elementId === element.id &&
                      elementTransform.preview
                        ? elementTransform.preview.element
                        : canEdit &&
                            elementPreview?.elementId === element.id &&
                            selectedElementId === element.id
                          ? (applyElementUpdate(
                              element,
                              elementPreview.changes
                            ) ?? element)
                          : element;

                    const dragging =
                      elementDrag?.elementId === element.id &&
                      elementDrag.position !== null;

                    const transform = getDisplayedTransform(element);

                    const selected = selectedElementId === element.id;

                    const position: CSSProperties = {
                      left: `${(transform.x / width) * 100}%`,
                      top: `${(transform.y / height) * 100}%`,
                      width: `${(transform.width / width) * 100}%`,
                      height: `${(transform.height / height) * 100}%`,
                      transform: `rotate(${transform.rotation}deg)`
                    };

                    if (
                      canEdit &&
                      element.type === 'TEXT' &&
                      selected &&
                      textEdit?.elementId === element.id
                    ) {
                      const properties =
                        previewElement.type === 'TEXT'
                          ? previewElement.properties
                          : element.properties;

                      return (
                        <div
                          key={element.id}
                          className="absolute"
                          style={position}
                        >
                          <textarea
                            ref={textInputRef}
                            autoFocus
                            aria-label="Editar contenido del texto"
                            title="Escribí libremente. Enter agrega una línea. Hacé clic fuera para finalizar."
                            value={properties.text}
                            placeholder="Escribí tu texto"
                            className="block size-full min-h-0 resize-none appearance-none overflow-hidden border-0 bg-transparent p-0 whitespace-pre-wrap wrap-break-word outline-none"
                            style={{
                              color: properties.color,
                              fontFamily: properties.fontFamily,
                              fontSynthesis: 'none',
                              fontSize: canvasUnit(properties.fontSize, width),
                              fontWeight: properties.fontWeight,
                              fontStyle:
                                properties.fontStyle === 'ITALIC'
                                  ? 'italic'
                                  : 'normal',
                              textAlign:
                                properties.alignment === 'LEFT'
                                  ? 'left'
                                  : properties.alignment === 'RIGHT'
                                    ? 'right'
                                    : 'center',
                              lineHeight: properties.lineHeight,
                              letterSpacing: canvasUnit(
                                properties.letterSpacing,
                                width
                              )
                            }}
                            onChange={(event) => {
                              onUpdateElement({
                                type: 'TEXT',
                                properties: {
                                  text: event.target.value
                                }
                              });
                            }}
                            onBlur={finishTextEdit}
                            onKeyDown={(event) => {
                              if (event.nativeEvent.isComposing) {
                                return;
                              }

                              if (event.key === 'Escape') {
                                event.preventDefault();
                                event.stopPropagation();
                                finishTextEdit();
                              }
                            }}
                          />
                        </div>
                      );
                    }

                    return (
                      <button
                        key={element.id}
                        type="button"
                        aria-label={`Seleccionar en lienzo: ${element.name}`}
                        aria-pressed={selected}
                        data-editor-element-selection={element.id}
                        className={`absolute border-0 bg-transparent p-0 text-left outline-none focus-visible:outline-2 focus-visible:outline-ring ${
                          canEdit && !element.locked
                            ? dragging
                              ? 'touch-none cursor-grabbing select-none'
                              : 'touch-none cursor-grab select-none'
                            : 'cursor-pointer'
                        }`}
                        style={position}
                        onClick={() => onSelectElement(element.id)}
                        onPointerDown={(event) =>
                          startElementDrag(event, element)
                        }
                        onPointerMove={(event) =>
                          moveElementDrag(event, element.id)
                        }
                        onPointerUp={(event) =>
                          finishElementDrag(event, element)
                        }
                        onPointerCancel={(event) =>
                          cancelElementDrag(element.id, event.pointerId)
                        }
                        onLostPointerCapture={(event) =>
                          cancelElementDrag(element.id, event.pointerId)
                        }
                        onKeyDown={(event) => {
                          if (
                            (elementDrag || elementTransform) &&
                            event.key.startsWith('Arrow')
                          ) {
                            event.preventDefault();
                            event.stopPropagation();
                            return;
                          }

                          if (
                            event.key !== 'Escape' ||
                            elementDrag?.elementId !== element.id
                          ) {
                            return;
                          }

                          event.preventDefault();
                          event.stopPropagation();

                          const pointerId = elementDrag.pointerId;

                          setElementDrag(null);

                          if (
                            event.currentTarget.hasPointerCapture?.(pointerId)
                          ) {
                            event.currentTarget.releasePointerCapture(
                              pointerId
                            );
                          }
                        }}
                        title={
                          element.type === 'TEXT' && canEdit && !element.locked
                            ? 'Doble clic para editar el texto'
                            : undefined
                        }
                        onDoubleClick={
                          element.type === 'TEXT' && canEdit && !element.locked
                            ? () => startTextEdit(element)
                            : undefined
                        }
                      >
                        <div
                          className="pointer-events-none size-full overflow-hidden"
                          style={{
                            opacity: element.opacity
                          }}
                        >
                          <ElementContent
                            element={previewElement}
                            composition={composition}
                            assets={assets}
                          />
                        </div>
                      </button>
                    );
                  })}

                {canEdit && draggedAssetId && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-10 border-2 border-dashed border-primary bg-primary/5"
                  >
                    <span className="absolute top-2 left-1/2 max-w-[90%] -translate-x-1/2 rounded-md bg-card px-2 py-1 text-center text-xs text-foreground shadow-sm">
                      Soltá el recurso en el lienzo
                    </span>
                  </div>
                )}
              </div>

              {selectedElement?.visible && (
                <EditorSelectionOutline
                  transform={getDisplayedTransform(selectedElement)}
                  canvas={composition.canvas}
                  isText={selectedElement.type === 'TEXT'}
                />
              )}

              {canEdit &&
                selectedElement?.visible &&
                !selectedElement.locked &&
                textEdit?.elementId !== selectedElement.id && (
                  <EditorResizeHandles
                    isText={selectedElement.type === 'TEXT'}
                    transform={getDisplayedTransform(selectedElement)}
                    canvas={composition.canvas}
                    onStart={(event, handle) =>
                      startElementTransform(event, selectedElement, handle)
                    }
                    onMove={moveElementTransform}
                    onFinish={finishElementTransform}
                    onCancel={cancelElementTransform}
                  />
                )}

              {canEdit &&
                selectedElement?.visible &&
                !selectedElement.locked &&
                textEdit?.elementId !== selectedElement.id && (
                  <EditorRotationHandle
                    transform={getDisplayedTransform(selectedElement)}
                    canvas={composition.canvas}
                    rotating={
                      elementTransform?.handle === 'rotate' &&
                      elementTransform.preview !== null
                    }
                    onStart={(event) =>
                      startElementTransform(event, selectedElement, 'rotate')
                    }
                    onMove={moveElementTransform}
                    onFinish={finishElementTransform}
                    onCancel={cancelElementTransform}
                  />
                )}
            </div>
          </div>

          <footer
            aria-label="Controles de visualización"
            className="m-1.5 ml-auto flex w-fit max-w-[calc(100%-0.75rem)] shrink-0 flex-wrap items-center justify-end gap-1 rounded-lg border bg-card px-1.5 py-1 shadow-sm"
          >
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label="Alejar lienzo"
              title="Alejar lienzo"
              disabled={zoom <= MIN_ZOOM}
              onClick={zoomOut}
            >
              <Minus aria-hidden="true" />
            </Button>

            <input
              type="range"
              aria-label="Zoom del lienzo"
              aria-valuetext={`${zoom}% del ajuste automático`}
              min={MIN_ZOOM}
              max={MAX_ZOOM}
              step={ZOOM_STEP}
              value={zoom}
              onChange={(event) => setZoom(Number(event.target.value))}
              className="h-4 w-24 cursor-pointer accent-primary focus-visible:outline-2 focus-visible:outline-ring sm:w-28 desktop:w-32"
            />

            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label="Acercar lienzo"
              title="Acercar lienzo"
              disabled={zoom >= MAX_ZOOM}
              onClick={zoomIn}
            >
              <Plus aria-hidden="true" />
            </Button>

            <span className="w-11 text-center text-xs font-medium tabular-nums">
              {zoom}%
            </span>

            <Button
              type="button"
              variant="outline"
              size="xs"
              aria-label="Ajustar al espacio disponible"
              title="Restablecer el ajuste automático (100%)"
              disabled={zoom === FIT_ZOOM}
              onClick={() => setZoom(FIT_ZOOM)}
            >
              Ajustar
            </Button>
          </footer>
        </div>
      </div>
    </section>
  );
}
