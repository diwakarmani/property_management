import { renderHook } from '@testing-library/react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useRefetchOnFocus } from '../useRefetchOnFocus';

jest.mock('@react-navigation/native', () => ({ useFocusEffect: jest.fn() }));

it('skips the focus that comes with mounting and refetches on every later one', () => {
  let focus: () => void = () => {};
  (useFocusEffect as jest.Mock).mockImplementation((effect) => {
    focus = effect;
  });
  const first = jest.fn();
  const latest = jest.fn();
  const { rerender } = renderHook(
    ({ refetch }: { refetch: () => void }) => useRefetchOnFocus(refetch),
    {
      initialProps: { refetch: first },
    },
  );

  focus();
  expect(first).not.toHaveBeenCalled();
  rerender({ refetch: latest });
  focus();
  focus();
  expect(latest).toHaveBeenCalledTimes(2);
  expect(first).not.toHaveBeenCalled();
});
