function taggerComparison(players) {
  const splits = players.filter(player => player.parts?.length > 1);
  if (!splits.length) return "";

  const rows = splits.flatMap(player => player.parts.map(part => {
    const countCell = key => {
      const total = part[key];
      if (!Number.isFinite(total)) return "<td>—</td>";
      const average = part.gr > 0 ? r2(total / part.gr) : "—";
      return `<td class="num"><b>${fmt(total)}</b>&nbsp;<span class="muted">(${average})</span></td>`;
    };
    const ratio = Number.isFinite(part.dealt) && Number.isFinite(part.recv) ? r2(div(part.dealt, part.recv)) : "—";
    const accuracy = part.shots > 0 && Number.isFinite(part.dealt) ? pct(part.dealt / part.shots) : "—";
    return `<tr><th scope="row" class="l">${esc(player.name)}</th><td class="l">${esc(part.gun)}</td><td>${part.gr || "—"}</td>${countCell("dealt")}${countCell("recv")}<td class="num"><b>${ratio}</b></td>${countCell("deaths")}${countCell("shots")}<td>${accuracy}</td></tr>`;
  })).join("");

  return `<p class="note ft">В скобках — среднее за раунд с этим тагером.</p>
    <div class="scroll sc" style="--h:none"><table><thead><tr><th class="l">Игрок</th><th class="l">Тагер</th><th>Раундов</th><th>Попал</th><th>Получил</th><th>Попал / получил</th><th>Смерти</th><th>Выстрелы</th><th>Точность</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
