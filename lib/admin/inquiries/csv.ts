/**
 * Износ на запитванията в CSV (само собственикът, §7). Защитен срещу формули в Excel и подобни: клетка, която
 * започва с =, +, -, @, табулация или нов ред, получава апостроф отпред (OWASP „CSV injection“).
 */

const FORMULA_START = /^[=+\-@\t\r\n]/;

export function csvCell(value: unknown): string {
  let s = value === null || value === undefined ? "" : String(value);
  if (FORMULA_START.test(s)) s = `'${s}`;
  // кавички винаги: запетая, кавичка или нов ред в текста не чупят реда
  return `"${s.replace(/"/g, '""')}"`;
}

export function toCsv(rows: unknown[][]): string {
  // BOM, за да отвори Excel кирилицата правилно; ; като разделител (българските настройки на Excel)
  return "﻿" + rows.map((r) => r.map(csvCell).join(";")).join("\r\n") + "\r\n";
}
