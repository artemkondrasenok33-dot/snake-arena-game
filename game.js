(() => {
  const $ = (id) => document.getElementById(id);
  const tg = window.Telegram?.WebApp;
  if (tg) { tg.ready(); tg.expand(); }
  const user = tg?.initDataUnsafe?.user;
  $("player-name").textContent = user?.first_name || "Игрок";

  const KEY = "snakeArenaV1";
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch {}
  let best = Number(saved.best || 0), games = Number(saved.games || 0);
  const save = () => localStorage.setItem(KEY, JSON.stringify({best, games}));
  const updateHome = () => { $("home-best").textContent = best; $("game-best").textContent = best; $("home-games").textContent = games; };
  updateHome();

  const screens = ["home-screen","game-screen","leaderboard-screen","how-screen"];
  function showScreen(id) {
    screens.forEach(s => $(s).classList.toggle("hidden", s !== id));
    if (id === "leaderboard-screen") renderLeaderboard();
  }
  document.querySelectorAll("[data-screen]").forEach(b => b.addEventListener("click", () => showScreen(b.dataset.screen)));
  document.querySelectorAll(".back-home").forEach(b => b.addEventListener("click", () => showScreen("home-screen")));
  $("play-button").addEventListener("click", () => { showScreen("game-screen"); prepareGame(); });
  $("back-button").addEventListener("click", () => { stopLoop(); showScreen("home-screen"); });
  $("pause-button").addEventListener("click", togglePause);

  const canvas = $("game-canvas"), ctx = canvas.getContext("2d");
  const N = 21, CELL = canvas.width / N;
  let snake, dir, nextDir, food, score, running = false, paused = false, over = false, loop = null, speed = 145;
  const rand = (n) => Math.floor(Math.random() * n);
  function spawnFood() {
    const types = ["normal","normal","normal","gold","rare"];
    let pos;
    do { pos = {x:rand(N), y:rand(N), type:types[rand(types.length)]}; }
    while (snake.some(p => p.x === pos.x && p.y === pos.y));
    return pos;
  }
  function prepareGame() {
    stopLoop(); snake = [{x:10,y:11},{x:9,y:11},{x:8,y:11}];
    dir = {x:1,y:0}; nextDir = dir; score = 0; speed = 145; paused = false; over = false;
    food = spawnFood(); updateScore(); draw();
    $("overlay").classList.remove("hidden");
    $("overlay-kicker").textContent = "ГОТОВ?";
    $("overlay-title").textContent = "Начинаем?";
    $("overlay-text").textContent = "Собирай еду и не врезайся в стены или себя.";
    $("overlay-button").textContent = "Старт →";
    $("overlay-button").onclick = startGame;
  }
  function updateScore() {
    $("score").textContent = score;
    $("length").textContent = snake?.length || 3;
    $("game-best").textContent = best;
  }
  function startGame() {
    if (over) prepareGame();
    $("overlay").classList.add("hidden"); running = true; paused = false;
    stopLoop(); loop = setInterval(tick, speed);
  }
  function stopLoop() { if (loop) clearInterval(loop); loop = null; running = false; }
  function togglePause() {
    if (over) return;
    if (paused) { startGame(); return; }
    if (!running) return;
    stopLoop(); paused = true;
    $("overlay").classList.remove("hidden");
    $("overlay-kicker").textContent = "ПАУЗА";
    $("overlay-title").textContent = "Передохнём?";
    $("overlay-text").textContent = "Игра остановлена. Можно продолжить в любой момент.";
    $("overlay-button").textContent = "Продолжить →";
    $("overlay-button").onclick = startGame;
  }
  function endGame() {
    stopLoop(); over = true; games++;
    const isBest = score > best;
    if (isBest) best = score;
    save(); updateHome(); updateScore();
    $("overlay").classList.remove("hidden");
    $("overlay-kicker").textContent = isBest ? "НОВЫЙ РЕКОРД" : "ИГРА ОКОНЧЕНА";
    $("overlay-title").textContent = `${score} очков`;
    $("overlay-text").textContent = isBest ? "Отлично! Ты установил личный рекорд." : "Попробуй ещё раз и побей свой рекорд.";
    $("overlay-button").textContent = "Играть снова →";
    $("overlay-button").onclick = () => { prepareGame(); startGame(); };
  }
  function setDirection(name) {
    const dirs = {up:{x:0,y:-1},down:{x:0,y:1},left:{x:-1,y:0},right:{x:1,y:0}};
    const d = dirs[name]; if (!d || (d.x === -dir.x && d.y === -dir.y)) return;
    nextDir = d;
  }
  document.querySelectorAll("[data-dir]").forEach(b => b.addEventListener("click", () => setDirection(b.dataset.dir)));
  window.addEventListener("keydown", e => {
    const map = {ArrowUp:"up",w:"up",ArrowDown:"down",s:"down",ArrowLeft:"left",a:"left",ArrowRight:"right",d:"right"};
    if (map[e.key]) { e.preventDefault(); setDirection(map[e.key]); }
    if (e.key === " " && running) { e.preventDefault(); togglePause(); }
  });
  let touchStart = null;
  canvas.addEventListener("pointerdown", e => { touchStart = {x:e.clientX,y:e.clientY}; });
  canvas.addEventListener("pointerup", e => {
    if (!touchStart) return;
    const dx=e.clientX-touchStart.x, dy=e.clientY-touchStart.y; touchStart=null;
    if (Math.max(Math.abs(dx),Math.abs(dy)) < 18) return;
    setDirection(Math.abs(dx)>Math.abs(dy) ? (dx>0?"right":"left") : (dy>0?"down":"up"));
  });
  function tick() {
    dir = nextDir;
    const head = {x:snake[0].x+dir.x,y:snake[0].y+dir.y};
    if (head.x<0 || head.x>=N || head.y<0 || head.y>=N) return endGame();
    const eating = head.x===food.x && head.y===food.y;
    const body = eating ? snake : snake.slice(0,-1);
    if (body.some(p => p.x===head.x && p.y===head.y)) return endGame();
    snake.unshift(head);
    if (eating) {
      const growth = food.type==="gold" ? 2 : food.type==="rare" ? 3 : 1;
      for(let i=1;i<growth;i++) snake.push({...snake[snake.length-1]});
      score += food.type==="gold" ? 2 : food.type==="rare" ? 3 : 1;
      food = spawnFood();
      speed = Math.max(75, 145 - Math.floor(score/5)*5);
      stopLoop(); running=true; loop=setInterval(tick,speed);
    } else snake.pop();
    updateScore(); draw();
  }
  function roundedRect(x,y,w,h,r) { ctx.beginPath(); ctx.roundRect(x,y,w,h,r); }
  function draw() {
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle="#141a16"; ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.strokeStyle="#202a23"; ctx.lineWidth=1;
    for(let i=0;i<=N;i++){ctx.beginPath();ctx.moveTo(i*CELL,0);ctx.lineTo(i*CELL,canvas.height);ctx.stroke();ctx.beginPath();ctx.moveTo(0,i*CELL);ctx.lineTo(canvas.width,i*CELL);ctx.stroke();}
    const colors={normal:"#a6f36b",gold:"#f5c451",rare:"#a98bff"};
    ctx.fillStyle=colors[food.type]; ctx.shadowColor=colors[food.type];ctx.shadowBlur=15;
    ctx.beginPath();ctx.arc((food.x+.5)*CELL,(food.y+.5)*CELL,CELL*.29,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
    snake.forEach((p,i)=>{ctx.fillStyle=i===0?"#d1ffad":"#8bd65a";roundedRect(p.x*CELL+1.5,p.y*CELL+1.5,CELL-3,CELL-3, i===0?6:4);ctx.fill();});
    const h=snake[0];ctx.fillStyle="#26391f";
    const ex=(h.x+.5)*CELL+(dir.x===0?CELL*.16:dir.x*CELL*.15), ey=(h.y+.5)*CELL+(dir.y===0?-CELL*.15:dir.y*CELL*.15);
    ctx.beginPath();ctx.arc(ex-dir.y*CELL*.16,ey+dir.x*CELL*.16,1.8,0,Math.PI*2);ctx.arc(ex+dir.y*CELL*.16,ey-dir.x*CELL*.16,1.8,0,Math.PI*2);ctx.fill();
  }
  function renderLeaderboard() {
    const rows = [
      {name:"NeonFox",score:2480},{name:"GreenByte",score:1920},{name:"PixelSnake",score:1540},
      {name:"LimeRunner",score:980},{name:"NightPlayer",score:760}
    ];
    if (best>0) rows.push({name:user?.first_name || "Ты",score:best});
    rows.sort((a,b)=>b.score-a.score);
    $("leader-list").innerHTML = rows.slice(0,10).map((r,i)=>`<div class="leader-row"><span class="rank">${String(i+1).padStart(2,"0")}</span><span class="avatar">${escapeHtml(r.name[0].toUpperCase())}</span><span class="leader-name">${escapeHtml(r.name)}</span><span class="leader-score">${r.score.toLocaleString("ru-RU")}</span></div>`).join("");
  }
  function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
  draw();
})();