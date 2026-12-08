/**
 * Телефонът в един вид: „+“ и цифри. Българските номера, написани по нашенски (0885 28 10 01, 02 123 4567,
 * 359 885…), стават +359…; номер с „+“ или „00“ от друга държава остава какъвто е. Не се отказва валиден
 * международен номер: проверява се само, че са 7 до 15 цифри (E.164).
 */
export type PhoneResult = { ok: true; phone: string } | { ok: false };

export function normalizePhone(input: string): PhoneResult {
  const raw = input.trim();
  if (!raw) return { ok: true, phone: "" };
  // позволени: цифри, интервали, тирета, точки, скоби, наклонена черта и „+“ отпред
  if (!/^\+?[\d\s().\/-]+$/.test(raw)) return { ok: false };
  const plus = raw.startsWith("+");
  let digits = raw.replace(/\D/g, "");
  let international = plus;
  if (!plus && digits.startsWith("00")) {
    digits = digits.slice(2);
    international = true;
  }
  if (!international) {
    // 0 + 8 или 9 цифри: български номер без кода на държавата (02 123 4567, 0885 281 001)
    if (/^0\d{8,9}$/.test(digits)) digits = `359${digits.slice(1)}`;
    // 359 + 8 или 9 цифри: кодът е написан без „+“
    else if (!/^359\d{8,9}$/.test(digits)) {
      // нещо друго без „+“: не знаем държавата, пазим цифрите както са
      return digits.length >= 7 && digits.length <= 15 ? { ok: true, phone: digits } : { ok: false };
    }
  } else if (digits.startsWith("3590")) {
    // „+359 0885…“: излишната нула след кода
    digits = `359${digits.slice(4)}`;
  }
  if (digits.length < 7 || digits.length > 15) return { ok: false };
  return { ok: true, phone: `+${digits}` };
}
