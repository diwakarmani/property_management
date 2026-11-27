/**
 * The phone an enquiry must carry (ADR-0007 Amendment 3), the same rule as the backend and web:
 * digits, spaces and + ( ) - . only, 10 to 15 digits, at most 20 characters.
 */
const ALLOWED = /^[0-9+()\-. ]{1,20}$/;

export const enquiryPhoneError = (raw: string): string => {
  const phone = raw.trim();
  if (!phone) return 'Phone is required';
  const digits = phone.replace(/\D/g, '').length;
  return ALLOWED.test(phone) && digits >= 10 && digits <= 15
    ? ''
    : 'Enter a phone number with 10 to 15 digits';
};
