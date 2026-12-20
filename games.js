// Путь отсчитывается от общего скрипта, поэтому все дизайны читают один каталог.
const gamesDirectory = new URL("./games/", document.currentScript.src);
const DATA = { games: [] };

const MIN_FEUD_HITS = 10;
const FEUD_RULE = `Коэффициент — попал / получил. От ${MIN_FEUD_HITS} попаданий на двоих.`;

function personalFeuds(rows) {
  const targets = [], nightmares = [];
  for (const row of rows) {
    const total = row.gave + row.took;
    if (total < MIN_FEUD_HITS || row.gave === row.took) continue;
    const ahead = row.gave > row.took;
    const winners = ahead ? targets : nightmares;
    const best = winners[0];
    if (best) {
      // Сравниваем дроби без округления, в том числе при нуле ответных попаданий.
      const difference = row.gave * best.took - best.gave * row.took;
      const order = (ahead ? difference : -difference) || total - (best.gave + best.took);
      if (order < 0) continue;
      if (order > 0) winners.length = 0;
    }
    winners.push(row);
  }
  return { targets, nightmares };
}

async function loadGames() {
  const response = await fetch(new URL("index.json", gamesDirectory), { cache: "no-store" });
  if (!response.ok) {
    throw new Error("Не удалось загрузить список игр.");
  }
  const entries = await response.json();
  const games = await Promise.all(entries.map(async entry => {
    const { file, v } = typeof entry === "string" ? { file: entry } : entry;
    const url = new URL(encodeURIComponent(file), gamesDirectory);
    if (v) url.searchParams.set("v", v);
    try {
      const result = await fetch(url);
      if (!result.ok) return null;
      const game = await result.json();
      if (Array.isArray(game.players) && Array.isArray(game.hits)) return { ...game, file };
    } catch {
      // Если один файл недоступен, остальные игры всё равно появятся на сайте.
    }
    return null;
  }));
  DATA.games = games.filter(Boolean).sort((a, b) =>
    (a.date || "").localeCompare(b.date || "") || a.file.localeCompare(b.file));
}
