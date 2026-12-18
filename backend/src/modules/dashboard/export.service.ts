import { formatIndianTime } from '../../utils/indian-time';
import type { ShopCustomer } from './dashboard.service';

/**
 * Customers type their own names. A name starting with one of these characters would run as a
 * formula in Excel, so it gets a ' in front, which Excel treats as plain text.
 */
const csvCell = (value: string | number): string => {
  const text = String(value);
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
};

const CSV_HEADER = [
  'Name',
  'Phone',
  'Current count',
  'Total visits',
  'Free items taken',
  'Last visit',
  'Joined',
];

export function toCsv(customers: ShopCustomer[]): string {
  const rows = customers.map((c) => [
    c.name,
    c.phone,
    c.count,
    c.totalVisits,
    c.totalRedeemed,
    c.lastVisitAt ? formatIndianTime(c.lastVisitAt) : '',
    formatIndianTime(c.joinedAt),
  ]);
  const lines = [CSV_HEADER, ...rows].map((row) => row.map(csvCell).join(','));
  // The first character tells Excel that the file is UTF-8, so Bengali names stay readable.
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

/** Special characters in names must not end the line or start a new field. */
const vCardText = (text: string): string =>
  text.replace(/[\;,]/g, '\\$&').replace(/[\r\n]+/g, ' ');

export const toVCard = (customers: ShopCustomer[], shopName: string): string =>
  customers
    .map((c) =>
      [
        'BEGIN:VCARD',
        'VERSION:3.0',
        `N:;${vCardText(c.name)};;;`,
        `FN:${vCardText(c.name)}`,
        `TEL;TYPE=CELL:+91${c.phone}`,
        `NOTE:${vCardText(`Customer of ${shopName}`)}`,
        'END:VCARD',
        '',
      ].join('\r\n'),
    )
    .join('');
