// Путь отсчитывается от общего скрипта, поэтому все дизайны читают один каталог.
const gamesDirectory = new URL("./games/", document.currentScript.src);
const DATA = { games: [] };

async function loadGames() {
  const response = await fetch(new URL("index.json", gamesDirectory), { cache: "no-store" });
  if (!response.ok) {
    throw new Error("Не удалось прочитать games/index.json. Соберите индекс командой node .github/build-index.mjs.");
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
