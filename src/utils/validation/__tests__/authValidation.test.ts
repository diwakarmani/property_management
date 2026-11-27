import { loginSchema, otpEmailSchema, otpSchema } from '../authValidation';

describe('sign-in identifier validation', () => {
  it.each([loginSchema, otpSchema])(
    'rejects malformed identifiers in every login mode',
    async (schema) => {
      await expect(
        schema.validate({ identifier: 'not-an-email-or-phone', password: 'Password1!' }),
      ).rejects.toThrow('Enter a valid email or phone number');
    },
  );

  it.each([
    ['email', 'buyer@propertyapp.com'],
    ['phone', '9876543210'],
  ])('accepts a valid %s for OTP login', async (_kind, identifier) => {
    await expect(otpSchema.validate({ identifier })).resolves.toEqual({ identifier });
  });

  it('rejects a malformed address on the email OTP tab', async () => {
    await expect(otpEmailSchema.validate({ identifier: 'not-an-email' })).rejects.toThrow(
      'Enter a valid email address',
    );
  });
});
