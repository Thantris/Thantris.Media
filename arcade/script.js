const games = [
  { id: "snake", icon: "🐍", title: "Snake", desc: "Apfel sammeln" },
  { id: "pong", icon: "🏓", title: "Pong", desc: "Gegen die KI" },
  { id: "tetris", icon: "🧱", title: "Tetris", desc: "Blöcke stapeln" },
  { id: "memory", icon: "🎴", title: "Memory", desc: "Paare finden" },
  { id: "reaction", icon: "⚡", title: "Reaktion", desc: "Schnell tippen" }
];

const menuView = document.querySelector("#menuView");
const gameView = document.querySelector("#gameView");
const gameGrid = document.querySelector("#gameGrid");
const gameStage = document.querySelector("#gameStage");
const touchControls = document.querySelector("#touchControls");
const liveScore = document.querySelector("#liveScore");
const highScore = document.querySelector("#highScore");
let activeCleanup = null;
let activeGame = null;

function readHighScore() {
  return Number(localStorage.getItem("thantris-highscore") || 0);
}
function setScore(score) {
  liveScore.textContent = score;
  const best = readHighScore();
  if (score > best) {
    localStorage.setItem("thantris-highscore", String(score));
    highScore.textContent = score;
  }
}
highScore.textContent = readHighScore();

games.forEach(game => {
  const card = document.createElement("button");
  card.className = "game-card";
  card.innerHTML = `<span class="game-icon">${game.icon}</span><div><h3>${game.title}</h3><p>${game.desc}</p></div>`;
  card.addEventListener("click", () => startGame(game));
  gameGrid.appendChild(card);
});

function startGame(game) {
  if (activeCleanup) activeCleanup();
  activeGame = game;
  activeCleanup = null;
  menuView.classList.add("hidden");
  gameView.classList.remove("hidden");
  document.querySelector("#gameTitle").textContent = game.title;
  liveScore.textContent = "0";
  gameStage.innerHTML = "";
  touchControls.innerHTML = "";

  if (game.id === "snake") startSnake();
  if (game.id === "pong") startPong();
  if (game.id === "tetris") startTetris();
  if (game.id === "memory") startMemory();
  if (game.id === "reaction") startReaction();
}

function showMenu() {
  if (activeCleanup) activeCleanup();
  activeCleanup = null;
  activeGame = null;
  gameView.classList.add("hidden");
  menuView.classList.remove("hidden");
  liveScore.textContent = "0";
  highScore.textContent = readHighScore();
}
document.querySelector("#backButton").addEventListener("click", showMenu);
document.querySelector("#homeButton").addEventListener("click", showMenu);

function makeCanvas(width = 600, height = 440) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  gameStage.appendChild(canvas);
  return canvas;
}

function addOverlay(title, text, buttonText, onClick) {
  const panel = document.createElement("div");
  panel.className = "overlay";
  panel.innerHTML = `<div class="overlay-panel"><h3>${title}</h3><p>${text}</p><button class="action-button">${buttonText}</button></div>`;
  gameStage.appendChild(panel);
  panel.querySelector("button").addEventListener("click", onClick);
  return panel;
}

function setupDPad(onDir) {
  touchControls.innerHTML = ["up","left","down","right"].map(dir =>
    `<button data-dir="${dir}" aria-label="${dir}">${dir === "up" ? "▲" : dir === "down" ? "▼" : dir === "left" ? "◀" : "▶"}</button>`
  ).join("");
  touchControls.querySelectorAll("button").forEach(button => {
    button.addEventListener("pointerdown", event => {
      event.preventDefault();
      onDir(button.dataset.dir);
    });
  });
}

function startSnake() {
  const canvas = makeCanvas(420, 420);
  const ctx = canvas.getContext("2d");
  const size = 20, cells = 21;
  let snake, food, direction, nextDirection, running, score, timer;
  function reset() {
    snake = [{x:10,y:10},{x:9,y:10},{x:8,y:10}];
    direction = {x:1,y:0}; nextDirection = direction;
    food = placeFood(); score = 0; running = true; setScore(0);
  }
  function placeFood() {
    let spot;
    do { spot = {x:Math.floor(Math.random()*cells), y:Math.floor(Math.random()*cells)}; }
    while (snake.some(part => part.x === spot.x && part.y === spot.y));
    return spot;
  }
  function change(dir) {
    const map = {up:{x:0,y:-1},down:{x:0,y:1},left:{x:-1,y:0},right:{x:1,y:0}};
    const next = map[dir];
    if (next && next.x !== -direction.x && next.y !== -direction.y) nextDirection = next;
  }
  function key(event) {
    const map = {ArrowUp:"up",w:"up",W:"up",ArrowDown:"down",s:"down",S:"down",ArrowLeft:"left",a:"left",A:"left",ArrowRight:"right",d:"right",D:"right"};
    if (map[event.key]) { event.preventDefault(); change(map[event.key]); }
  }
  function draw() {
    ctx.fillStyle = "#080916"; ctx.fillRect(0,0,420,420);
    ctx.strokeStyle = "rgba(255,255,255,.035)";
    for (let i=0;i<=cells;i++) { ctx.beginPath(); ctx.moveTo(i*size,0); ctx.lineTo(i*size,420); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0,i*size); ctx.lineTo(420,i*size); ctx.stroke(); }
    ctx.fillStyle = "#ff6daf"; ctx.beginPath(); ctx.arc(food.x*size+10,food.y*size+10,8,0,Math.PI*2); ctx.fill();
    snake.forEach((part,index) => {
      ctx.fillStyle = index === 0 ? "#42dbe8" : "#9d72ff";
      ctx.fillRect(part.x*size+2,part.y*size+2,size-4,size-4);
    });
  }
  function step() {
    if (!running) return;
    direction = nextDirection;
    const head = {x:snake[0].x+direction.x,y:snake[0].y+direction.y};
    if (head.x<0 || head.y<0 || head.x>=cells || head.y>=cells || snake.some(part => part.x===head.x && part.y===head.y)) {
      running=false; clearInterval(timer);
      addOverlay("Game Over", `${score} Punkte erreicht`, "Nochmal", () => { gameStage.querySelector(".overlay")?.remove(); reset(); timer=setInterval(step,120); });
      return;
    }
    snake.unshift(head);
    if (head.x===food.x && head.y===food.y) { score += 10; setScore(score); food=placeFood(); } else snake.pop();
    draw();
  }
  setupDPad(change);
  window.addEventListener("keydown", key);
  reset(); draw(); timer=setInterval(step,120);
  activeCleanup = () => { clearInterval(timer); window.removeEventListener("keydown", key); };
}

function startPong() {
  const canvas=makeCanvas(600,400), ctx=canvas.getContext("2d");
  let left=160,right=160,ball={x:300,y:200,vx:4,vy:3},score=0,running=true,frame;
  function key(e){ if(e.key==="ArrowUp"||e.key==="w") left-=24; if(e.key==="ArrowDown"||e.key==="s") left+=24; }
  setupDPad(dir=>{ if(dir==="up") left-=24; if(dir==="down") left+=24; });
  window.addEventListener("keydown",key);
  function loop(){
    if(!running)return;
    left=Math.max(20,Math.min(340,left)); right += (ball.y-30-right)*.045;
    ball.x+=ball.vx; ball.y+=ball.vy;
    if(ball.y<10||ball.y>390)ball.vy*=-1;
    if(ball.x<28 && ball.y>left && ball.y<left+80){ball.vx=Math.abs(ball.vx)+.2; score+=1;setScore(score);}
    if(ball.x>572 && ball.y>right && ball.y<right+80){ball.vx=-Math.abs(ball.vx)-.2;}
    if(ball.x<0){ running=false; addOverlay("Game Over",`${score} Punkte`, "Nochmal",()=>{cancelAnimationFrame(frame);gameStage.innerHTML="";startPong();}); }
    if(ball.x>600){ball={x:300,y:200,vx:-4,vy:3};}
    ctx.fillStyle="#080916";ctx.fillRect(0,0,600,400);
    ctx.fillStyle="rgba(255,255,255,.05)";
    for(let y=10;y<400;y+=24){ctx.fillRect(297,y,6,12);}
    ctx.fillStyle="#42dbe8";ctx.fillRect(18,left,12,80);
    ctx.fillStyle="#ff6daf";ctx.fillRect(570,right,12,80);
    ctx.fillStyle="#fff";ctx.beginPath();ctx.arc(ball.x,ball.y,8,0,Math.PI*2);ctx.fill();
    frame=requestAnimationFrame(loop);
  }
  canvas.addEventListener("mousemove",e=>{const r=canvas.getBoundingClientRect();left=(e.clientY-r.top)*(400/r.height)-40;});
  canvas.addEventListener("touchmove",e=>{e.preventDefault();const r=canvas.getBoundingClientRect();left=(e.touches[0].clientY-r.top)*(400/r.height)-40;},{passive:false});
  frame=requestAnimationFrame(loop);
  activeCleanup=()=>{running=false;cancelAnimationFrame(frame);window.removeEventListener("keydown",key);};
}

function startTetris() {
  const canvas=makeCanvas(300,600),ctx=canvas.getContext("2d");
  const cols=10,rows=20,size=30;
  const shapes=[
    [[1,1,1,1]],
    [[1,1],[1,1]],
    [[0,1,0],[1,1,1]],
    [[1,0,0],[1,1,1]],
    [[0,0,1],[1,1,1]],
    [[0,1,1],[1,1,0]],
    [[1,1,0],[0,1,1]]
  ];
  const colors=["#42dbe8","#ffd166","#9d72ff","#ff6daf","#4e8cff","#44c58b","#ff9f43"];
  let board=Array.from({length:rows},()=>Array(cols).fill(0)),piece,score=0,running=true,timer;
  function newPiece(){piece={shape:shapes[Math.floor(Math.random()*shapes.length)],color:Math.floor(Math.random()*colors.length),x:3,y:0};if(collides())end();}
  function collides(dx=0,dy=0,shape=piece.shape){return shape.some((row,y)=>row.some((v,x)=>v&&(piece.x+x+dx<0||piece.x+x+dx>=cols||piece.y+y+dy>=rows||board[piece.y+y+dy]?.[piece.x+x+dx])));}
  function merge(){piece.shape.forEach((row,y)=>row.forEach((v,x)=>{if(v)board[piece.y+y][piece.x+x]=piece.color+1;}));clearRows();newPiece();}
  function clearRows(){let cleared=0;board=board.filter(row=>{if(row.every(v=>v)){cleared++;return false}return true});while(board.length<rows)board.unshift(Array(cols).fill(0));if(cleared){score+=cleared*100;setScore(score);}}
  function move(dx){if(running&&!collides(dx,0))piece.x+=dx;}
  function down(){if(!running)return;if(!collides(0,1))piece.y++;else merge();}
  function rotate(){const rotated=piece.shape[0].map((_,i)=>piece.shape.map(row=>row[i]).reverse());if(!collides(0,0,rotated))piece.shape=rotated;}
  function key(e){const map={ArrowLeft:"left",a:"left",A:"left",ArrowRight:"right",d:"right",D:"right",ArrowDown:"down",s:"down",S:"down",ArrowUp:"rotate",w:"rotate",W:"rotate", " ":"rotate"};if(map[e.key]){e.prevent;}}
  function keyHandler(e){if(e.key==="ArrowLeft"||e.key.toLowerCase()==="a")move(-1);if(e.key==="ArrowRight"||e.key.toLowerCase()==="d")move(1);if(e.key==="ArrowDown"||e.key.toLowerCase()==="s")down();if(e.key==="ArrowUp"||e.key.toLowerCase()==="w"||e.key===" ")rotate();}
  setupDPad(dir=>{if(dir==="left")move(-1);if(dir==="right")move(1);if(dir==="down")down();if(dir==="up")rotate();});
  window.addEventListener("keydown",keyHandler);
  function draw(){ctx.fillStyle="#080916";ctx.fillRect(0,0,300,600);board.forEach((row,y)=>row.forEach((v,x)=>{if(v){ctx.fillStyle=colors[v-1];ctx.fillRect(x*size+1,y*size+1,size-2,size-2);}}));if(piece){piece.shape.forEach((row,y)=>row.forEach((v,x)=>{if(v){ctx.fillStyle=colors[piece.color];ctx.fillRect((piece.x+x)*size+1,(piece.y+y)*size+1,size-2,size-2);}}));}}
  function end(){running=false;clearInterval(timer);addOverlay("Game Over",`${score} Punkte`, "Nochmal",()=>{gameStage.innerHTML="";startTetris();});}
  newPiece();draw();timer=setInterval(()=>{down();draw();},500);
  activeCleanup=()=>{running=false;clearInterval(timer);window.removeEventListener("keydown",keyHandler);};
}

function startMemory() {
  touchControls.innerHTML="";
  const icons=["🌙","🔥","⭐","💎","🎧","🍀","⚡","🎮"];
  let deck=[...icons,...icons].sort(()=>Math.random()-.5),open=[],locked=false,moves=0,matched=0;
  const board=document.createElement("div");board.className="memory-board";
  deck.forEach(icon=>{
    const card=document.createElement("button");card.className="memory-card";card.dataset.icon=icon;card.textContent="?";
    card.addEventListener("click",()=>{
      if(locked||card.classList.contains("flipped"))return;
      card.classList.add("flipped");card.textContent=icon;open.push(card);
      if(open.length===2){moves++;setScore(moves>0?Math.max(0,100-moves*2):0);if(open[0].dataset.icon===open[1].dataset.icon){open.forEach(c=>c.classList.add("matched"));open=[];matched+=2;if(matched===deck.length)setTimeout(()=>addOverlay("Du hast gewonnen!",`${moves} Züge`, "Nochmal",()=>{gameStage.innerHTML="";startMemory();}),250);}else{locked=true;setTimeout(()=>{open.forEach(c=>{c.classList.remove("flipped");c.textContent="?";});open=[];locked=false;},700);}}
    });board.appendChild(card);
  });
  gameStage.appendChild(board);
  activeCleanup=()=>{};
}

function startReaction() {
  touchControls.innerHTML="";
  let state="wait",timeout,start=0,score=0;
  const button=document.createElement("button");button.className="reaction-zone";button.textContent="Bereit?";
  function begin(){
    state="wait";button.className="reaction-zone";button.textContent="Warte auf Grün...";
    const delay=1500+Math.random()*3000;
    timeout=setTimeout(()=>{state="go";start=performance.now();button.className="reaction-zone go";button.textContent="JETZT!";},delay);
  }
  button.addEventListener("click",()=>{
    if(state==="wait"){clearTimeout(timeout);button.className="reaction-zone";button.textContent="Zu früh! Tippe für einen neuen Versuch";state="idle";}
    else if(state==="go"){score=Math.round(performance.now()-start);setScore(Math.max(0,1000-score));button.className="reaction-zone ready";button.textContent=`${score} ms – erneut versuchen`;state="idle";}
    else begin();
  });
  gameStage.appendChild(button);
  begin();
  activeCleanup=()=>clearTimeout(timeout);
}
