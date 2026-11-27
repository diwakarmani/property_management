import { sampleErrors } from '../validateSample';
import { samples, sampleSchemas } from '../samples';

describe('API samples match contracts/openapi.json (ADR-0011)', () => {
  it.each(Object.entries(sampleSchemas))('%s is a valid %s', (name, schema) => {
    expect(sampleErrors(schema, samples[name as keyof typeof samples])).toEqual([]);
  });

  // The checker itself must catch the drift it exists for.
  it('rejects a field the API does not send', () => {
    const drifted = { ...samples.inquiryPage, page: 0, size: 50 };
    expect(sampleErrors('PageResponseInquiryDTO', drifted)).toEqual(
      expect.arrayContaining([expect.stringContaining('page'), expect.stringContaining('size')]),
    );
  });

  it('rejects a wrong type, including inside nested objects', () => {
    const drifted = { ...samples.inquiryPage, content: [{ ...samples.inquiry, id: 'one' }] };
    expect(sampleErrors('PageResponseInquiryDTO', drifted)).toEqual([
      expect.stringContaining('/content/0/id'),
    ]);
  });

  it('allows null, as Jackson sends for empty fields', () => {
    expect(sampleErrors('InquiryDTO', { ...samples.inquiry, phone: null })).toEqual([]);
  });

  it('names a schema that does not exist', () => {
    expect(sampleErrors('NoSuchDTO', {})).toEqual([expect.stringContaining('NoSuchDTO')]);
  });
});
