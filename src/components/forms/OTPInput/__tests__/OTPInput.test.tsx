import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import OTPInput from '..';

// Each box is named for screen readers, and the code completes once all six digits are in (S18).
describe('OTPInput', () => {
  it('names each digit box and reports the full code', () => {
    const onComplete = jest.fn();
    const screen = render(<OTPInput onComplete={onComplete} />);
    '123456'
      .split('')
      .forEach((digit, i) =>
        fireEvent.changeText(screen.getByLabelText(`Digit ${i + 1} of 6`), digit),
      );
    expect(onComplete).toHaveBeenCalledWith('123456');
  });

  it('ignores letters', () => {
    const onComplete = jest.fn();
    const screen = render(<OTPInput onComplete={onComplete} length={4} />);
    fireEvent.changeText(screen.getByLabelText('Digit 1 of 4'), 'a');
    expect(screen.getByLabelText('Digit 1 of 4').props.value).toBe('');
  });
});
