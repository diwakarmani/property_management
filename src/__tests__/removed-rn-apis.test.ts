import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';
import { StyleSheet } from 'react-native';

// S6: React Native 0.85 removed StyleSheet.absoluteFillObject. Spreading the undefined value failed
// silently (overlays lost position: absolute) while every test passed, so guard the source.
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (name === '__tests__' || name === 'generated') return [];
    return statSync(path).isDirectory() ? files(path) : /\.tsx?$/.test(name) ? [path] : [];
  });

describe('React Native APIs removed by the SDK 56 upgrade', () => {
  it('absoluteFill is a real style object', () => {
    expect(StyleSheet.absoluteFill).toMatchObject({
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
    });
  });

  it('no source file uses StyleSheet.absoluteFillObject', () => {
    const offenders = files(join(__dirname, '..')).filter((f) =>
      readFileSync(f, 'utf8').includes('absoluteFillObject'),
    );
    expect(offenders).toEqual([]);
  });
});
