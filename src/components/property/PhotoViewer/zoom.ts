export const MAX_ZOOM = 4;
export const DOUBLE_TAP_ZOOM = 2.5;

export const clampZoom = (zoom: number) => Math.min(MAX_ZOOM, Math.max(1, zoom));

/** How far a zoomed photo may be dragged on one axis before its edge would leave the screen. */
export const clampOffset = (offset: number, zoom: number, size: number) => {
  const limit = ((zoom - 1) * size) / 2;
  return Math.min(limit, Math.max(-limit, offset));
};

export const distance = (touches: readonly { pageX: number; pageY: number }[]) =>
  Math.hypot(touches[0].pageX - touches[1].pageX, touches[0].pageY - touches[1].pageY);
