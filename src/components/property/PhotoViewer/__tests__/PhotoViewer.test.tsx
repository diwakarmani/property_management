import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import PhotoViewer from '../index';
import { clampOffset, clampZoom, distance, MAX_ZOOM } from '../zoom';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

const urls = ['https://x.test/a.jpg', 'https://x.test/b.jpg'];
const scaleOf = (screen: ReturnType<typeof render>) => {
  const style = screen.getByTestId('photo-viewer-image').props.style;
  const found = style.transform.find((t: any) => t.scale !== undefined).scale;
  return typeof found === 'number' ? found : found.__getValue();
};

describe('zoom limits', () => {
  it('keeps zoom between 1x and the maximum', () => {
    expect(clampZoom(0.2)).toBe(1);
    expect(clampZoom(9)).toBe(MAX_ZOOM);
    expect(clampZoom(2)).toBe(2);
  });
  it('never drags a photo off the screen', () => {
    expect(clampOffset(500, 1, 400)).toBe(0);
    expect(clampOffset(500, 2, 400)).toBe(200);
    expect(clampOffset(-500, 2, 400)).toBe(-200);
  });
  it('measures the distance between two fingers', () => {
    expect(
      distance([
        { pageX: 0, pageY: 0 },
        { pageX: 3, pageY: 4 },
      ]),
    ).toBe(5);
  });
});

describe('PhotoViewer', () => {
  it('zooms in and out with the buttons', () => {
    const screen = render(<PhotoViewer urls={urls} startIndex={0} onClose={jest.fn()} />);
    expect(scaleOf(screen)).toBe(1);
    fireEvent.press(screen.getByLabelText('Zoom in'));
    screen.rerender(<PhotoViewer urls={urls} startIndex={0} onClose={jest.fn()} />);
    expect(scaleOf(screen)).toBe(2);
    fireEvent.press(screen.getByLabelText('Zoom out'));
    screen.rerender(<PhotoViewer urls={urls} startIndex={0} onClose={jest.fn()} />);
    expect(scaleOf(screen)).toBe(1);
  });

  it('moves between photos and closes', () => {
    const onClose = jest.fn();
    const screen = render(<PhotoViewer urls={urls} startIndex={1} onClose={onClose} />);
    expect(screen.getByText('2 / 2')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Previous photo'));
    expect(screen.getByText('1 / 2')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Close photos'));
    expect(onClose).toHaveBeenCalled();
  });

  const touch = (x: number, timestamp: number, touches: object[] = []) => ({
    nativeEvent: { pageX: x, pageY: 100, timestamp, touches },
  });

  it('double-tap zooms in, and again zooms back out', () => {
    const screen = render(<PhotoViewer urls={urls} startIndex={0} onClose={jest.fn()} />);
    const stage = screen.getByTestId('photo-viewer-stage');
    const tap = (at: number) => {
      fireEvent(stage, 'responderGrant', touch(100, at));
      fireEvent(stage, 'responderRelease', touch(100, at));
    };
    tap(1000);
    tap(1100);
    expect(screen.getByLabelText('Zoom out').props.accessibilityState.disabled).toBe(false);
    tap(2000);
    tap(2100);
    expect(screen.getByLabelText('Zoom out').props.accessibilityState.disabled).toBe(true);
  });

  it('pinching apart zooms, and does not swipe to another photo', () => {
    const screen = render(<PhotoViewer urls={urls} startIndex={0} onClose={jest.fn()} />);
    const stage = screen.getByTestId('photo-viewer-stage');
    const fingers = (gap: number) => [
      { pageX: 100, pageY: 100 },
      { pageX: 100 + gap, pageY: 100 },
    ];
    fireEvent(stage, 'responderGrant', touch(100, 1));
    fireEvent(stage, 'responderMove', touch(100, 2, fingers(50)));
    fireEvent(stage, 'responderMove', touch(100, 3, fingers(150)));
    fireEvent(stage, 'responderRelease', touch(300, 4));
    expect(screen.getByLabelText('Zoom out').props.accessibilityState.disabled).toBe(false);
    expect(screen.getByText('1 / 2')).toBeTruthy();
  });

  it('swiping left shows the next photo', () => {
    const screen = render(<PhotoViewer urls={urls} startIndex={0} onClose={jest.fn()} />);
    const stage = screen.getByTestId('photo-viewer-stage');
    fireEvent(stage, 'responderGrant', touch(300, 1));
    fireEvent(stage, 'responderRelease', touch(100, 2));
    expect(screen.getByText('2 / 2')).toBeTruthy();
  });
});
