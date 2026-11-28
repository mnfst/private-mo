import { describe, it, expect, vi } from 'vitest';
import { createRoot } from 'solid-js';
import { createCanvasView } from '../../../src/components/workflow/canvas-view';

interface Setup {
  width?: number;
  height?: number;
  content?: { width: number; height: number };
  insetRight?: number;
  insetBottom?: number;
  withViewport?: boolean;
}

function viewportOf(width: number, height: number): HTMLDivElement {
  const el = document.createElement('div');
  Object.defineProperty(el, 'clientWidth', { value: width });
  Object.defineProperty(el, 'clientHeight', { value: height });
  return el;
}

function setup(options: Setup = {}) {
  const el = viewportOf(options.width ?? 1000, options.height ?? 600);
  const onBackgroundClick = vi.fn();
  const view = createRoot(() =>
    createCanvasView({
      viewport: () => (options.withViewport === false ? undefined : el),
      content: () => options.content ?? { width: 400, height: 200 },
      insetRight: () => options.insetRight ?? 0,
      insetBottom: () => options.insetBottom ?? 0,
      onBackgroundClick,
    }),
  );
  return { view, el, onBackgroundClick };
}

function pointer(
  type: string,
  init: { x?: number; y?: number; button?: number; target?: Element },
) {
  const event = new MouseEvent(type, {
    clientX: init.x ?? 0,
    clientY: init.y ?? 0,
    button: init.button ?? 0,
  }) as unknown as PointerEvent;
  Object.defineProperty(event, 'target', { value: init.target ?? document.createElement('div') });
  Object.defineProperty(event, 'pointerId', { value: 1 });
  return event;
}

function wheel(deltaY: number, ctrlKey: boolean) {
  return new WheelEvent('wheel', { deltaY, ctrlKey, cancelable: true });
}

describe('createCanvasView', () => {
  it('starts at the origin, unzoomed', () => {
    const { view } = setup();
    expect(view.pan()).toEqual({ x: 0, y: 0 });
    expect(view.zoom()).toBe(1);
    expect(view.dragging()).toBe(false);
  });

  describe('fit', () => {
    it('centres a flow that fits without zooming in past 100%', () => {
      const { view } = setup({ width: 1000, height: 600 });
      view.fit();
      expect(view.zoom()).toBe(1);
      expect(view.pan()).toEqual({ x: 300, y: 200 });
    });

    it('zooms out a flow wider than the canvas, leaving the bottom inset free', () => {
      const { view } = setup({
        width: 664,
        height: 700,
        insetBottom: 100,
        content: { width: 1200, height: 200 },
      });
      view.fit();
      expect(view.zoom()).toBe(0.5);
      expect(view.pan()).toEqual({ x: 32, y: 250 });
    });

    it('never zooms out below 45% and keeps a small margin', () => {
      const { view } = setup({ width: 300, height: 300, content: { width: 5000, height: 5000 } });
      view.fit();
      expect(view.zoom()).toBe(0.45);
      expect(view.pan()).toEqual({ x: 16, y: 16 });
    });

    it('uses a minimum canvas size when the viewport is missing', () => {
      const { view } = setup({ withViewport: false, content: { width: 100, height: 100 } });
      view.fit();
      expect(view.pan()).toEqual({ x: 70, y: 50 });
    });
  });

  describe('zoomBy', () => {
    it('zooms around the centre of the visible area', () => {
      const { view } = setup({ width: 1000, height: 600, insetRight: 200 });
      view.zoomBy(1.2);
      expect(view.zoom()).toBeCloseTo(1.2);
      expect(view.pan().x).toBeCloseTo(-80);
      expect(view.pan().y).toBeCloseTo(-60);
    });

    it('stays between 45% and 150%', () => {
      const { view } = setup();
      view.zoomBy(10);
      expect(view.zoom()).toBe(1.5);
      view.zoomBy(0.01);
      expect(view.zoom()).toBe(0.45);
    });
  });

  describe('reveal', () => {
    it('pans left to bring a box out from under the side panel', () => {
      const { view } = setup({ width: 1000, height: 600, insetRight: 400 });
      view.reveal({ x: 500, y: 100, width: 200, height: 50 });
      expect(view.pan()).toEqual({ x: -128, y: 0 });
    });

    it('pans right and down for a box cut off at the top left', () => {
      const { view } = setup();
      view.reveal({ x: -50, y: -20, width: 100, height: 40 });
      expect(view.pan()).toEqual({ x: 78, y: 48 });
    });

    it('does not move when the box is already visible', () => {
      const { view } = setup();
      view.reveal({ x: 100, y: 100, width: 100, height: 40 });
      expect(view.pan()).toEqual({ x: 0, y: 0 });
    });
  });

  it('converts flow coordinates to canvas coordinates', () => {
    const { view } = setup();
    view.zoomBy(0.5);
    const pan = view.pan();
    expect(view.toScreen(100, 40)).toEqual({ x: pan.x + 50, y: pan.y + 20 });
  });

  describe('dragging', () => {
    it('pans while the pointer moves and does not count as a click', () => {
      const { view, el, onBackgroundClick } = setup();
      const capture = vi.fn();
      el.setPointerCapture = capture;
      view.handlers.onPointerDown(pointer('pointerdown', { x: 10, y: 10 }));
      expect(view.dragging()).toBe(true);
      expect(capture).toHaveBeenCalledWith(1);
      view.handlers.onPointerMove(pointer('pointermove', { x: 60, y: 30 }));
      expect(view.pan()).toEqual({ x: 50, y: 20 });
      view.handlers.onPointerUp();
      expect(view.dragging()).toBe(false);
      expect(onBackgroundClick).not.toHaveBeenCalled();
    });

    it('treats a press without movement as a click on the background', () => {
      const { view, onBackgroundClick } = setup();
      view.handlers.onPointerDown(pointer('pointerdown', { x: 10, y: 10 }));
      view.handlers.onPointerMove(pointer('pointermove', { x: 11, y: 11 }));
      view.handlers.onPointerCancel();
      expect(onBackgroundClick).toHaveBeenCalledTimes(1);
    });

    it('ignores presses on buttons, menus and floating panels, and other mouse buttons', () => {
      const { view, onBackgroundClick } = setup();
      const panel = document.createElement('div');
      panel.className = 'wf-overlay';
      const inner = document.createElement('span');
      panel.appendChild(inner);
      view.handlers.onPointerDown(
        pointer('pointerdown', { target: document.createElement('button') }),
      );
      view.handlers.onPointerDown(pointer('pointerdown', { target: inner }));
      view.handlers.onPointerDown(pointer('pointerdown', { button: 2 }));
      expect(view.dragging()).toBe(false);
      view.handlers.onPointerMove(pointer('pointermove', { x: 100 }));
      view.handlers.onPointerUp();
      expect(view.pan()).toEqual({ x: 0, y: 0 });
      expect(onBackgroundClick).not.toHaveBeenCalled();
    });
  });

  describe('wheel', () => {
    it('zooms in or out with ctrl or cmd held', () => {
      const { view } = setup();
      const zoomIn = wheel(-10, true);
      view.handlers.onWheel(zoomIn);
      expect(zoomIn.defaultPrevented).toBe(true);
      expect(view.zoom()).toBeCloseTo(1.1);
      view.handlers.onWheel(new WheelEvent('wheel', { deltaY: 10, metaKey: true }));
      expect(view.zoom()).toBeCloseTo(1);
    });

    it('leaves plain scrolling alone', () => {
      const { view } = setup();
      const event = wheel(-10, false);
      view.handlers.onWheel(event);
      expect(event.defaultPrevented).toBe(false);
      expect(view.zoom()).toBe(1);
    });
  });
});
