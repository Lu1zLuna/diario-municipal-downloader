/**
 * Lista os dias entre `startDate` e `endDate` (inclusive), no formato YYYY-MM-DD.
 * Usa meio-dia local para evitar deslocamento de fuso na virada do horário de verão.
 */
export function eachDate(startDate: string, endDate: string): string[] {
  const dates: string[] = [];
  const current = new Date(`${startDate}T12:00:00`);
  const last = new Date(`${endDate}T12:00:00`);

  while (current <= last) {
    const year = current.getFullYear();
    const month = String(current.getMonth() + 1).padStart(2, '0');
    const day = String(current.getDate()).padStart(2, '0');
    dates.push(`${year}-${month}-${day}`);
    current.setDate(current.getDate() + 1);
  }

  return dates;
}
