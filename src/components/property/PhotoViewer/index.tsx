import React, { useRef, useState } from 'react';
import {
  Animated,
  GestureResponderEvent,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing, typography } from '@/theme';
import { clampOffset, clampZoom, distance, DOUBLE_TAP_ZOOM, MAX_ZOOM } from './zoom';

const SWIPE = 60;
const TAP_SLOP = 8;
const DOUBLE_TAP_MS = 300;

type Props = { urls: string[]; startIndex: number; onClose: () => void };

const ViewerButton = ({
  icon,
  label,
  onPress,
  disabled = false,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) => (
  <TouchableOpacity
    style={[styles.button, disabled && styles.buttonDisabled]}
    onPress={onPress}
    disabled={disabled}
    accessibilityRole="button"
    accessibilityLabel={label}
    accessibilityState={{ disabled }}
  >
    <Ionicons name={icon} size={22} color={colors.white} />
  </TouchableOpacity>
);

/**
 * Full-screen photos: pinch or double-tap to zoom, drag to look around, swipe for the next one.
 * The buttons do the same for anyone who cannot make those gestures.
 */
const PhotoViewer = ({ urls, startIndex, onClose }: Props) => {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(startIndex);
  const [zoom, setZoom] = useState(1);
  const [scale] = useState(() => new Animated.Value(1));
  const [offset] = useState(() => new Animated.ValueXY({ x: 0, y: 0 }));
  const view = useRef({ zoom: 1, x: 0, y: 0 });
  const gesture = useRef({
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
    pinchFrom: 0,
    zoomFrom: 1,
    pinched: false,
    lastTap: 0,
  });

  const show = (nextZoom: number, x = view.current.x, y = view.current.y) => {
    const z = clampZoom(nextZoom);
    view.current = { zoom: z, x: clampOffset(x, z, width), y: clampOffset(y, z, height) };
    scale.setValue(z);
    offset.setValue({ x: view.current.x, y: view.current.y });
    setZoom(z);
  };

  const go = (next: number) => {
    if (next < 0 || next >= urls.length) return;
    setIndex(next);
    show(1, 0, 0);
  };

  const onGrant = (event: GestureResponderEvent) => {
    const { pageX, pageY } = event.nativeEvent;
    Object.assign(gesture.current, {
      startX: pageX,
      startY: pageY,
      originX: view.current.x,
      originY: view.current.y,
      pinchFrom: 0,
      pinched: false,
    });
  };

  const onMove = (event: GestureResponderEvent) => {
    const { touches, pageX, pageY } = event.nativeEvent;
    const g = gesture.current;
    if (touches.length >= 2) {
      if (!g.pinchFrom) {
        g.pinchFrom = distance(touches);
        g.zoomFrom = view.current.zoom;
        g.pinched = true;
      }
      show((g.zoomFrom * distance(touches)) / g.pinchFrom);
    } else if (view.current.zoom > 1 && !g.pinched) {
      show(view.current.zoom, g.originX + pageX - g.startX, g.originY + pageY - g.startY);
    }
  };

  const onRelease = (event: GestureResponderEvent) => {
    const g = gesture.current;
    if (g.pinched) return;
    const dx = event.nativeEvent.pageX - g.startX;
    const dy = event.nativeEvent.pageY - g.startY;
    if (Math.abs(dx) < TAP_SLOP && Math.abs(dy) < TAP_SLOP) {
      const now = event.nativeEvent.timestamp;
      if (now - g.lastTap < DOUBLE_TAP_MS) {
        show(view.current.zoom > 1 ? 1 : DOUBLE_TAP_ZOOM, 0, 0);
        g.lastTap = 0;
      } else {
        g.lastTap = now;
      }
    } else if (view.current.zoom === 1 && Math.abs(dx) > SWIPE) {
      go(index + (dx < 0 ? 1 : -1));
    }
  };

  return (
    <Modal visible animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.root}>
        <View
          style={styles.stage}
          testID="photo-viewer-stage"
          onStartShouldSetResponder={() => true}
          onResponderGrant={(e) => onGrant(e)}
          onResponderMove={(e) => onMove(e)}
          onResponderRelease={(e) => onRelease(e)}
          onResponderTerminationRequest={() => false}
        >
          <Animated.Image
            testID="photo-viewer-image"
            source={{ uri: urls[index] }}
            resizeMode="contain"
            accessibilityLabel={`Photo ${index + 1} of ${urls.length}`}
            style={{ width, height, transform: [...offset.getTranslateTransform(), { scale }] }}
          />
        </View>

        <View style={[styles.top, { top: insets.top + spacing.sm }]}>
          <Text style={styles.counter}>
            {index + 1} / {urls.length}
          </Text>
          <ViewerButton icon="close" label="Close photos" onPress={onClose} />
        </View>

        <View style={[styles.bottom, { bottom: insets.bottom + spacing.md }]}>
          <ViewerButton
            icon="chevron-back"
            label="Previous photo"
            onPress={() => go(index - 1)}
            disabled={index === 0}
          />
          <ViewerButton
            icon="remove"
            label="Zoom out"
            onPress={() => show(zoom - 1)}
            disabled={zoom <= 1}
          />
          <ViewerButton
            icon="add"
            label="Zoom in"
            onPress={() => show(zoom + 1)}
            disabled={zoom >= MAX_ZOOM}
          />
          <ViewerButton
            icon="chevron-forward"
            label="Next photo"
            onPress={() => go(index + 1)}
            disabled={index === urls.length - 1}
          />
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  top: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  counter: {
    color: colors.white,
    fontSize: typography.fontSize.md,
    fontWeight: typography.fontWeight.semibold,
  },
  bottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.md,
  },
  button: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonDisabled: { opacity: 0.35 },
});

export default PhotoViewer;
