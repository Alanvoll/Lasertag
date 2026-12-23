// В hits цвет null означает остаток после учёта гарантированных попаданий.
// Каждое такое попадание достанется только одной команде, в личном итоге оно уже есть.
function teamHitLimits(g) {
  const pending = g.hits.filter(h => h[2] == null);
  const count = sum(pending, h => h[3]);
  const range = n => count ? `${fmt(n)}–${fmt(n + count)}` : fmt(n);
  const ratio = (given, taken) => {
    const low = r2(div(given, taken + count)), high = r2(div(given + count, taken));
    return low === high ? low : `${low}–${high}`;
  };
  const note = m => {
    if (!count) return "";
    const pairs = pending.map(([a, b, , n]) =>
      `${esc(g.players[a].name)} → ${esc(g.players[b].name)} · ${n}`);
    const total = sum(g.hits, h => h[3]);
    const scores = hitsOf(m).sort((a, b) => b[1] - a[1]);
    let lead = "";
    if (scores.length === 2) {
      const [[team, first], [, second]] = scores;
      const gap = first - second;
      if (gap > count) lead = `<b>${TEAMS[team].name} впереди на ${fmt(gap - count)}–${plural(gap + count, HIT)}.</b> `;
    }
    return `<p class="note">${lead}Все ${plural(total, HIT)} учтены. Для ${fmt(count)} попаданий неизвестна команда стрелка. ${pairs.join(", ")}.</p>`;
  };
  return { count, range, ratio, note };
}

// rounds.hits хранит по одному массиву на раунд. Запись — [индекс стрелка, индекс цели, урон].
function initRoundChart({ g, P, val }) {
  const root = document.querySelector(".round-chart");
  if (!root || !g.rounds?.hits) return;
  const logged = p => p.gen >= 8;
  // Взаимные и односторонние попадания дают данные для графика в обоих направлениях выбора.
  const rivals = P.map(() => new Set());
  for (const events of g.rounds.hits) {
    for (const [a, b] of events) {
      if (a === b || !P[a] || !P[b]) continue;
      rivals[a].add(b);
      rivals[b].add(a);
    }
  }
  const players = P.filter(p => rivals[p.i].size).sort((a, b) => a.name.localeCompare(b.name, "ru"));
  if (!players.length) {
    root.textContent = "Нет попаданий с разбивкой по раундам.";
    return;
  }
  const generation = p => {
    const raw = g.players[p.i];
    return [...new Set((raw.parts || [raw]).map(x => x.generation ?? x.gen))].join("/");
  };
  const colors = ["#5cbcff", "#ffa655", "#59d5a5", "#da90fc", "#ff7378", "#f7d15c",
    "#8a9bff", "#eb8cba", "#72dfe1", "#abc965", "#c5b8ab"];
  const color = p => colors[p.i % colors.length];
  root.innerHTML = `
    <div class="rc-filters">
      <label>Игрок<select class="rc-player"></select></label>
      <label>Соперники<select class="rc-rival"></select></label>
    </div>
    <div class="rc-legend"></div>
    <p class="rc-log-note">Полученные попадания по раундам доступны для <strong>8-го и 9-го поколений</strong>. Для 7-го — только итог за игру. Прочерк — нет данных.</p>
    <div class="rc-summary" aria-live="polite"></div>
    <div class="rc-rows"></div>`;
  const player = root.querySelector(".rc-player"), rival = root.querySelector(".rc-rival");
  for (const p of players) player.add(new Option(p.name + " · " + p.gun, p.i));
  player.value = String((players.find(p => /p90/i.test(p.gun)) || players[0]).i);
  let opponents = [];

  function draw() {
    const me = P[+player.value];
    const others = rival.value === "all" ? opponents : opponents.filter(p => p.i === +rival.value);
    const canGive = others.some(logged), canReceive = logged(me);
    const rows = g.rounds.hits.map(events => {
      const gave = [], took = [];
      for (const p of others) {
        let hp = 0, hits = 0, received = 0;
        for (const [a, b, damage] of events) {
          if (a === me.i && b === p.i) { hp += damage; hits++; }
          if (a === p.i && b === me.i) received++;
        }
        if (hits) gave.push({ p, value: hp, hits });
        if (received) took.push({ p, value: received });
      }
      return { gave, took, damage: sum(gave, x => x.value), count: sum(took, x => x.value) };
    });
    root.querySelector(".rc-legend").innerHTML = others.map(p =>
      `<span><i style="background:${color(p)}"></i>${esc(p.name)} · ${esc(generation(p))}</span>`).join("");
    const given = sum(rows, r => sum(r.gave, x => x.hits));
    const out = canGive ? `${fmt(sum(rows, r => r.damage))} HP · ${given} поп.` :
      `${sum(others, p => val(me, p))} поп. за игру`;
    const inc = canReceive ? `${sum(rows, r => r.count)} поп.` :
      `${sum(others, p => val(p, me))} поп. за игру`;
    const partial = canGive && others.some(p => !logged(p));
    root.querySelector(".rc-summary").innerHTML =
      `<div>${partial ? "Урон по 8-му и 9-му поколениям" : "Нанесено"}<b>${out}</b></div>
       <div>Получено · ${canReceive ? "по раундам" : "только итог"}<b>${inc}</b></div>`;
    const maxHP = Math.max(100, ...rows.map(r => r.damage));
    const maxCount = Math.max(4, ...rows.map(r => r.count));
    function bar(parts, total, max, unit, available) {
      if (!available) return '<span class="rc-na">—</span>';
      const segments = parts.map(({ p, value }) =>
        `<i style="width:${100 * value / max}%;background:${color(p)}" title="${esc(p.name)} · ${value} ${unit}"></i>`).join("");
      return `<div class="rc-bar"><span>${segments}</span><b>${total}</b></div>`;
    }
    root.querySelector(".rc-rows").innerHTML = rows.map((r, i) =>
      `<div class="rc-row${g.rounds.swaps?.includes(i) ? " rc-swap" : ""}">
        <span aria-label="Раунд ${i+1}">${i+1}</span>
        ${bar(r.gave, r.damage, maxHP, "HP", canGive)}
        ${bar(r.took, r.count, maxCount, "поп.", canReceive)}
      </div>`).join("");
  }
  function choosePlayer() {
    const me = P[+player.value], last = rival.value;
    opponents = players.filter(p => rivals[me.i].has(p.i));
    rival.replaceChildren();
    if (opponents.length > 1) rival.add(new Option("Все соперники", "all"));
    for (const p of opponents) {
      rival.add(new Option(p.name + " · " + generation(p), p.i));
    }
    rival.disabled = rival.options.length === 1;
    if ([...rival.options].some(o => o.value === last)) rival.value = last;
    draw();
  }
  player.addEventListener("change", choosePlayer);
  rival.addEventListener("change", draw);
  choosePlayer();
}
