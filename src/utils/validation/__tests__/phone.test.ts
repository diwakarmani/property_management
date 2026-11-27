import { enquiryPhoneError } from '../phone';

// The same cases as the backend's GuestContactIntegrationTest.aGuestInquiryNeedsAPhone (ADR-0007 Am. 3).
describe('enquiryPhoneError', () => {
  it('asks for a phone', () => {
    expect(enquiryPhoneError('')).toBe('Phone is required');
    expect(enquiryPhoneError('      ')).toBe('Phone is required');
  });

  it.each(['555-0100', '+()-. ()-. ()', '1234567890123456', '512 555 0100 ext 2', 'abcdefghij'])(
    'refuses %s',
    (phone) => {
      expect(enquiryPhoneError(phone)).toBe('Enter a phone number with 10 to 15 digits');
    },
  );

  it.each([' (512) 555-0100 ', '+1 (512) 555-0199', '5125550100', '+919876543210'])(
    'accepts %s',
    (phone) => {
      expect(enquiryPhoneError(phone)).toBe('');
    },
  );
});
