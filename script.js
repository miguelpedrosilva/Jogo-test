const $ = id => document.getElementById(id);
const canvas = $("gameCanvas"), ctx = canvas.getContext("2d");

const save = {
  xp: 0,
  completed: {},
  avatar: {
    hair: "🧑",
    clothes: "👕",
    accessory: "⭐",
    color: "#8d72ff"
  }
};

let game = null;
let animation = null;
let keys = {};
let lastTime = 0;

function load() {
  try {
    const data = JSON.parse(
      localStorage.getItem("mundoAventura2D") || "null"
    );

    if (data) {
      save.xp = data.xp || 0;
      save.completed = data.completed || {};
      save.avatar = {
        ...save.avatar,
        ...(data.avatar || {})
      };
    }
  } catch (e) {}
}

function persist() {
  localStorage.setItem("mundoAventura2D", JSON.stringify(save));
}

function threshold(level) {
  if (level <= 1) return 0;
  if (level === 2) return 50;
  if (level <= 15) return 50 + (level - 2) * 100;
  return 1700 + (level - 16) * 200;
}

function levelNow() {
  let n = 1;
  while (save.xp >= threshold(n + 1)) n++;
  return n;
}

function updateXP() {
  const lv = levelNow();
  const start = threshold(lv);
  const next = threshold(lv + 1);

  $("headerLevel").textContent = "Nível " + lv;
  $("levelBadge").textContent = "NÍVEL " + lv;
  $("avatarLevel").textContent = "NÍVEL " + lv;

  $("xpText").textContent = `${save.xp} / ${next} XP`;
  $("xpFill").style.width =
    ((save.xp - start) / (next - start) * 100) + "%";

  $("xpNext").textContent =
    `Faltam ${next - save.xp} XP para o próximo nível.`;
}

function avatarText() {
  return save.avatar.accessory +
    save.avatar.hair +
    save.avatar.clothes;
}

function updateAvatar() {
  $("avatarPreview").textContent = avatarText();
  $("heroAvatar").textContent = avatarText();
  $("miniAvatar").textContent = save.avatar.hair;

  $("avatarPreview").style.background = save.avatar.color;
  $("avatarPreview").style.borderRadius = "24px";
  $("avatarPreview").style.padding = "12px";

  $("hair").value = save.avatar.hair;
  $("clothes").value = save.avatar.clothes;
  $("accessory").value = save.avatar.accessory;
  $("color").value = save.avatar.color;
}

function award(id) {
  if (save.completed[id]) {
    $("gameStatus").textContent =
      "Missão concluída! Jogue novamente para treinar.";
    return;
  }

  save.completed[id] = true;
  save.xp += 30;

  persist();
  updateXP();

  $("gameStatus").textContent =
    "🎉 Missão completa! Você ganhou 30 XP!";
}

function openGame(id) {
  game = id;

  $("gameModal").classList.add("open");
  $("gameModal").setAttribute("aria-hidden", "false");

  $("gameStatus").textContent = "Prepare-se para a aventura!";

  const settings = {
    jump: [
      "🏝️ PLATAFORMA 2D",
      "Pula-Pula nas Nuvens",
      "Use ← → ou os botões para andar. Aperte ESPAÇO ou PULAR para saltar. Pegue 5 estrelas!"
    ],
    run: [
      "🌳 AVENTURA 2D",
      "Corrida do Bosque",
      "Use os botões para mover o sapinho para cima e para baixo. Desvie dos cogumelos e pegue 5 folhas!"
    ],
    colors: [
      "🎯 DESAFIO 2D",
      "Jardim das Cores",
      "Leia a cor pedida e clique nos objetos dessa cor. Acerte 5 vezes!"
    ]
  }[id];

  $("gameType").textContent = settings[0];
  $("gameTitle").textContent = settings[1];
  $("gameHelp").textContent = settings[2];

  makeControls();
  resetGame();
}

function closeGame() {
  $("gameModal").classList.remove("open");
  $("gameModal").setAttribute("aria-hidden", "true");

  if (animation) cancelAnimationFrame(animation);
}

$("closeGame").onclick = closeGame;

$("gameModal").addEventListener("click", e => {
  if (e.target === $("gameModal")) closeGame();
});

document.querySelectorAll(".launch").forEach(b => {
  b.addEventListener("click", () => openGame(b.dataset.game));
});

$("restartGame").onclick = resetGame;

function makeControls() {
  const area = $("gameControls");
  area.innerHTML = "";

  if (game === "jump") {
    area.innerHTML =
      '<button data-key="left">◀</button>' +
      '<button data-key="jump">⬆ PULAR</button>' +
      '<button data-key="right">▶</button>';

  } else if (game === "run") {
    area.innerHTML =
      '<button data-key="up">⬆</button>' +
      '<button data-key="down">⬇</button>';

  } else {
    area.innerHTML =
      '<span style="font-size:12px;font-weight:800;color:#777">' +
      'Toque nos objetos da cor indicada!</span>';
  }

  area.querySelectorAll("button").forEach(btn => {
    const k = btn.dataset.key;

    btn.addEventListener("pointerdown", e => {
      e.preventDefault();
      keys[k] = true;

      if (k === "jump" && game === "jump") jump();
    });

    ["pointerup", "pointerleave", "pointercancel"].forEach(ev => {
      btn.addEventListener(ev, () => keys[k] = false);
    });
  });
}

window.addEventListener("keydown", e => {
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].includes(e.key)) {
    e.preventDefault();
  }

  keys[
    e.key === "ArrowLeft" ? "left" :
    e.key === "ArrowRight" ? "right" :
    e.key === "ArrowUp" ? "up" :
    e.key === "ArrowDown" ? "down" :
    e.key === " " ? "jump" : e.key
  ] = true;

  if (e.key === " " && game === "jump") jump();
});

window.addEventListener("keyup", e => {
  keys[
    e.key === "ArrowLeft" ? "left" :
    e.key === "ArrowRight" ? "right" :
    e.key === "ArrowUp" ? "up" :
    e.key === "ArrowDown" ? "down" :
    e.key === " " ? "jump" : e.key
  ] = false;
});

function resetGame() {
  if (animation) cancelAnimationFrame(animation);

  keys = {};
  lastTime = 0;

  if (game === "jump") {
    window.g = {
      x: 75,
      y: 280,
      vy: 0,
      on: false,
      stars: 0,
      platforms: [
        {x:0, y:350, w:720, h:50},
        {x:175, y:285, w:115, h:15},
        {x:350, y:220, w:115, h:15},
        {x:525, y:155, w:115, h:15}
      ],
      items: [
        {x:220, y:250},
        {x:395, y:185},
        {x:570, y:120},
        {x:315, y:315},
        {x:640, y:315}
      ],
      done: false
    };

  } else if (game === "run") {
    window.g = {
      y: 190,
      obstacles: [],
      leaves: 0,
      frame: 0,
      done: false,
      speed: 3.4
    };

  } else {
    const colors = [
      ["VERMELHO", "#ef5350"],
      ["AZUL", "#438ee8"],
      ["AMARELO", "#f4c542"],
      ["VERDE", "#35b77a"],
      ["ROXO", "#9864df"]
    ];

    window.g = {
      round: 0,
      score: 0,
      colors,
      targets: [],
      done: false
    };

    newColorRound();
  }

  drawStatic();

  if (game !== "colors") {
    animation = requestAnimationFrame(loop);
  }
}

function jump() {
  if (game === "jump" && g.on && !g.done) {
    g.vy = -10.8;
    g.on = false;
  }
}

function loop(time) {
  if (!g || g.done) return;

  const dt = Math.min((time - lastTime) / 16.67 || 1, 2);
  lastTime = time;

  if (game === "jump") updateJump(dt);
  else if (game === "run") updateRun(dt);

  drawStatic();
  animation = requestAnimationFrame(loop);
}

function updateJump(dt) {
  if (keys.left) g.x -= 4 * dt;
  if (keys.right) g.x += 4 * dt;

  g.x = Math.max(8, Math.min(680, g.x));

  const oldY = g.y;

  g.vy += 0.48 * dt;
  g.y += g.vy * dt;
  g.on = false;

  for (const p of g.platforms) {
    if (
      g.vy >= 0 &&
      oldY + 27 <= p.y &&
      g.y + 27 >= p.y &&
      g.x + 22 > p.x &&
      g.x + 4 < p.x + p.w
    ) {
      g.y = p.y - 27;
      g.vy = 0;
      g.on = true;
    }
  }

  if (g.y > 410) {
    g.x = 75;
    g.y = 280;
    g.vy = 0;

    $("gameStatus").textContent =
      "Ops! Tente saltar nas plataformas.";
  }

  g.items = g.items.filter(s => {
    if (Math.hypot(g.x + 12 - s.x, g.y + 12 - s.y) < 27) {
      g.stars++;

      $("gameStatus").textContent =
        `⭐ Estrelas: ${g.stars}/5`;

      if (g.stars >= 5) {
        g.done = true;
        award("jump");
      }

      return false;
    }

    return true;
  });
}

function updateRun(dt) {
  g.frame += dt;

  if (keys.up) g.y -= 4 * dt;
  if (keys.down) g.y += 4 * dt;

  g.y = Math.max(45, Math.min(345, g.y));

  if (g.frame % 62 < dt) {
    g.obstacles.push({
      x: 740,
      y: 55 + Math.random() * 285
    });
  }

  if (g.frame % 85 < dt) {
    g.obstacles.push({
      x: 740,
      y: 55 + Math.random() * 285,
      leaf: true
    });
  }

  g.obstacles.forEach(o => {
    o.x -= (o.leaf ? 3.2 : g.speed) * dt;
  });

  const remaining = [];

  for (const o of g.obstacles) {
    if (
      o.leaf &&
      Math.abs(o.x - 90) < 20 &&
      Math.abs(o.y - g.y) < 30
    ) {
      g.leaves++;

      $("gameStatus").textContent =
        `🍃 Folhas: ${g.leaves}/5`;

      if (g.leaves >= 5) {
        g.done = true;
        award("run");
      }

      continue;
    }

    if (
      !o.leaf &&
      Math.abs(o.x - 90) < 25 &&
      Math.abs(o.y - g.y) < 30
    ) {
      g.y = 190;

      $("gameStatus").textContent =
        "O sapinho esbarrou! Continue tentando.";
    }

    if (o.x > -40) remaining.push(o);
  }

  g.obstacles = remaining;
}

function drawBackground() {
  ctx.clearRect(0, 0, 720, 400);

  const grad = ctx.createLinearGradient(0, 0, 0, 400);
  grad.addColorStop(0, "#9bdfff");
  grad.addColorStop(1, "#e7f8ff");

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 720, 400);

  ctx.fillStyle = "#fff";
  cloud(100, 65);
  cloud(440, 85);
}

function cloud(x, y) {
  ctx.beginPath();
  ctx.arc(x, y, 20, 0, 7);
  ctx.arc(x + 22, y - 10, 26, 0, 7);
  ctx.arc(x + 48, y, 20, 0, 7);
  ctx.fill();
}

function drawStatic() {
  drawBackground();

  if (game === "jump") drawJump();
  else if (game === "run") drawRun();
  else drawColors();
}

function drawJump() {
  ctx.fillStyle = "#74d99d";
  ctx.fillRect(0, 355, 720, 45);

  g.platforms.forEach(p => {
    ctx.fillStyle = "#a96e45";
    ctx.fillRect(p.x, p.y, p.w, p.h);

    ctx.fillStyle = "#57c987";
    ctx.fillRect(p.x, p.y, p.w, 7);
  });

  g.items.forEach(s => {
    ctx.font = "25px sans-serif";
    ctx.fillText("⭐", s.x - 12, s.y + 9);
  });

  drawPlayer(g.x, g.y);

  ctx.fillStyle = "#4f3bb5";
  ctx.font = "bold 18px Nunito";
  ctx.fillText(`ESTRELAS ${g.stars}/5`, 520, 32);
}

function drawPlayer(x, y) {
  ctx.font = "34px sans-serif";
  ctx.fillText("🧑", x, y + 28);
}

function drawRun() {
  ctx.fillStyle = "#69c98a";
  ctx.fillRect(0, 320, 720, 80);

  ctx.fillStyle = "#329c66";

  for (let x = 0; x < 720; x += 55) {
    ctx.fillRect(x, 320, 30, 7);
  }

  ctx.font = "42px sans-serif";
  ctx.fillText("🐸", 65, g.y + 15);

  g.obstacles.forEach(o => {
    ctx.font = "30px sans-serif";
    ctx.fillText(o.leaf ? "🍃" : "🍄", o.x, o.y);
  });

  ctx.fillStyle = "#315f48";
  ctx.font = "bold 18px Nunito";
  ctx.fillText(`FOLHAS ${g.leaves}/5`, 535, 32);
}

function newColorRound() {
  const item = g.colors[g.round % g.colors.length];
  g.target = item;

  const palette = [
    "#ef5350",
    "#438ee8",
    "#f4c542",
    "#35b77a",
    "#9864df",
    "#f18cbd",
    "#f28b45"
  ];

  g.targets = Array.from({length: 8}, (_, i) => ({
    x: 75 + (i % 4) * 185,
    y: 130 + Math.floor(i / 4) * 145,
    color: palette[Math.floor(Math.random() * palette.length)]
  }));

  const correctIndex = Math.floor(Math.random() * 8);

  g.targets[correctIndex].color = item[1];
  g.correct = correctIndex;

  g.targets.forEach((t, i) => {
    if (i !== correctIndex && t.color === item[1]) {
      t.color = palette.find(c => c !== item[1]);
    }
  });

  $("gameStatus").textContent =
    `Encontre a cor ${item[0]}!`;
}

function drawColors() {
  ctx.fillStyle = "#fff";
  ctx.font = "bold 25px Nunito";
  ctx.fillText("TOQUE NA COR:", 24, 45);

  ctx.fillStyle = g.target[1];
  ctx.beginPath();
  ctx.roundRect(260, 15, 200, 42, 12);
  ctx.fill();

  g.targets.forEach((t, i) => {
    ctx.fillStyle = t.color;
    ctx.beginPath();
    ctx.arc(t.x, t.y, 34, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 5;
    ctx.stroke();
  });

  ctx.fillStyle = "#4e4380";
  ctx.font = "bold 16px Nunito";
  ctx.fillText(`ACERTOS ${g.score}/5`, 555, 385);
}

canvas.addEventListener("click", e => {
  if (game !== "colors" || g.done) return;

  const r = canvas.getBoundingClientRect();

  const x = (e.clientX - r.left) * canvas.width / r.width;
  const y = (e.clientY - r.top) * canvas.height / r.height;

  const idx = g.targets.findIndex(t =>
    Math.hypot(t.x - x, t.y - y) < 38
  );

  if (idx < 0) return;

  if (idx === g.correct) {
    g.score++;
    g.round++;

    if (g.score >= 5) {
      g.done = true;
      award("colors");
    } else {
      newColorRound();
    }
  } else {
    $("gameStatus").textContent =
      "Quase! Procure outra bolinha da cor certa.";
  }

  drawStatic();
});

$("saveAvatar").onclick = () => {
  save.avatar = {
    hair: $("hair").value,
    clothes: $("clothes").value,
    accessory: $("accessory").value,
    color: $("color").value
  };

  persist();
  updateAvatar();

  $("saveMessage").textContent = "Salvo com sucesso! ✨";

  setTimeout(() => {
    $("saveMessage").textContent = "";
  }, 2200);
};

load();
updateXP();
updateAvatar();
