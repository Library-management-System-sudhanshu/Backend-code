import { Op } from 'sequelize';
import { expirationWindow } from './expiration-window';

describe('expirationWindow', () => {
  const now = new Date(2026, 9, 16, 14, 30);
  it.each([1, 7, 15, 30])('includes today through the entire final day for %s days', (days) => {
    const range = expirationWindow(days, now);
    expect(range[Op.gte]).toEqual(new Date(2026, 9, 16));
    expect(range[Op.lt]).toEqual(new Date(2026, 9, 16 + days + 1));
    expect(now).toEqual(new Date(2026, 9, 16, 14, 30));
  });
  it.each([undefined, '', 'invalid', 0, -1, 1.5, 366])('defaults invalid input %s to seven days', (value) => {
    expect(expirationWindow(value, now)).toEqual(expirationWindow(7, now));
  });
  it('accepts query strings and crosses year boundaries', () => {
    const range = expirationWindow('7', new Date(2026, 11, 29, 23));
    expect(range[Op.lt]).toEqual(new Date(2027, 0, 6));
  });
});
