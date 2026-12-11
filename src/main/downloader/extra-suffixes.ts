import type { EdicaoDia } from '../scraper/types.js';

/**
 * O site publica mais de uma edição no mesmo dia e nomeia a segunda em diante
 * como `_extraA`, `_extraB`... A ordem vem do número da edição (`7542`,
 * `7542a`, `7542b`), não do id interno, que não é sequencial entre as extras.
 *
 * A chave do mapa é `data|id`; a primeira edição do dia não recebe sufixo.
 */
export function buildExtraSuffixes(edicoes: EdicaoDia[]): Map<string, string> {
  const extras = new Map<string, string>();
  const porData = new Map<string, number>();
  const ordenadas = [...edicoes].sort((a, b) => {
    const byDate = a.date.localeCompare(b.date);
    if (byDate !== 0) return byDate;

    const numeroA = a.numeroEdicao ?? a.edicaoId;
    const numeroB = b.numeroEdicao ?? b.edicaoId;
    return numeroA.localeCompare(numeroB, 'pt-BR', { numeric: true });
  });

  for (const edicao of ordenadas) {
    const indice = porData.get(edicao.date) ?? 0;
    const sufixo = indice === 0 ? '' : `_extra${String.fromCharCode(64 + indice)}`;
    extras.set(`${edicao.date}|${edicao.edicaoId}`, sufixo);
    porData.set(edicao.date, indice + 1);
  }

  return extras;
}
