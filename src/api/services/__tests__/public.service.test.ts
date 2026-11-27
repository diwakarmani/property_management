import MockAdapter from 'axios-mock-adapter';
import axiosClient from '@/api/client/axiosClient';
import { PublicService, normalizePhone } from '../public.service';

describe('PublicService (ADR-0007 Am. 2)', () => {
  let mock: MockAdapter;
  beforeEach(() => {
    mock = new MockAdapter(axiosClient);
  });
  afterEach(() => mock.restore());

  it('guest inquiry posts to the public route with source MOBILE', async () => {
    mock.onPost('/api/public/properties/30/inquiries').reply((c) => {
      expect(JSON.parse(c.data)).toEqual({
        name: 'G',
        email: 'g@example.com',
        phone: '+15125550100',
        message: 'Hello there',
        source: 'MOBILE',
      });
      expect(c.headers?.Authorization).toBeUndefined();
      return [202, { success: true, data: { received: true } }];
    });
    const res = await PublicService.guestInquiry(30, {
      name: 'G',
      email: 'g@example.com',
      phone: '+15125550100',
      message: 'Hello there',
    });
    expect(res.status).toBe(202);
  });

  it('guest contact posts to the public route', async () => {
    mock.onPost('/api/public/properties/30/contact').reply(200, {
      success: true,
      data: { agentName: 'Arun', phone: '+15125550100', email: 'a@x.com' },
    });
    const res = await PublicService.guestContact(30);
    expect(res.data.data?.phone).toBe('+15125550100');
  });

  it('normalizePhone keeps a leading + and digits only; empty is undefined', () => {
    expect(normalizePhone('+1 (512) 555-0100')).toBe('+15125550100');
    expect(normalizePhone('512.555.0100')).toBe('5125550100');
    expect(normalizePhone('   ')).toBeUndefined();
    expect(normalizePhone('abc')).toBeUndefined();
  });
});
