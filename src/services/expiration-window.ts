import { Op, WhereOperators } from 'sequelize';

/** Include today and the full final calendar day of the selected window. */
export function expirationWindow(value?: unknown, now = new Date()): WhereOperators<Date> {
  const parsed = Number(value);
  const days = Number.isInteger(parsed) && parsed > 0 && parsed <= 365 ? parsed : 7;
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + days + 1);
  return { [Op.gte]: start, [Op.lt]: end };
}
