// ==========================
// ELEMENTOS DEL DOM (Y HUD)
// ==========================
const video = document.getElementById("video");
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const scoreElement = document.getElementById("score");
const comboBoard = document.getElementById("comboBoard");
const levelBoard = document.getElementById("levelBoard");
const timerBoard = document.getElementById("timerBoard");
const gameOverScreen = document.getElementById("gameOverScreen");
const finalScore = document.getElementById("finalScore");
const restartBtn = document.getElementById("restartBtn");
const popSound = document.getElementById("popSound");

// ==========================
// CONFIGURACIÓN DEL CANVAS
// ==========================
canvas.width = window.innerWidth;
canvas.height = window.innerHeight;

window.addEventListener("resize", () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
});

// ==========================
// VARIABLES GLOBALES
// ==========================
let score, bubbles, particles, fingerPoints, stars;
let combo, lastHitTime, level, gameTime, gameOver;
let spawnInterval, countdown;

// ==========================
// CLASE: STAR
// ==========================
class Star {
    constructor() {
        this.x = Math.random() * canvas.width;
        this.y = Math.random() * canvas.height;
        this.size = Math.random() * 3 + 1;
        this.speed = Math.random() * 1 + 0.5;
    }
    update() {
        this.y += this.speed;
        if (this.y > canvas.height) {
            this.y = -10;
            this.x = Math.random() * canvas.width;
        }
    }
    draw() {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fillStyle = "white";
        ctx.fill();
    }
}

// ==========================
// CLASE BURBUJA (¡CORREGIDO!: Caen de arriba a abajo)
// ==========================
class Bubble {
    constructor() {
        this.radius = 20 + Math.random() * 25;
        this.x = Math.random() * (canvas.width - this.radius * 2) + this.radius;
        this.y = -50; // Aparecen arriba de la pantalla
        this.speed = (2 + Math.random() * 3) + (level * 0.4); // Velocidad base + nivel
        this.active = true;
        this.color = `hsl(${Math.random() * 360}, 100%, 60%)`;
    }

    update() {
        this.y += this.speed; // ¡CAMBIADO!: Aumenta Y para ir hacia abajo
    }

    draw() {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fillStyle = this.color;
        ctx.globalAlpha = 0.6;
        ctx.fill();
        ctx.globalAlpha = 1;

        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.stroke();

        // Reflejo de brillo
        ctx.beginPath();
        ctx.arc(this.x - this.radius * 0.3, this.y - this.radius * 0.3, this.radius * 0.2, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255,255,255,0.7)";
        ctx.fill();
    }
}

// ==========================
// CLASE PARTÍCULAS
// ==========================
class Particle {
    constructor(x, y, color) {
        this.x = x;
        this.y = y;
        this.color = color;
        this.vx = (Math.random() - 0.5) * 8;
        this.vy = (Math.random() - 0.5) * 8;
        this.life = 25;
        this.size = Math.random() * 4 + 1;
    }
    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.life--;
    }
    draw() {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fillStyle = this.color;
        ctx.globalAlpha = this.life / 25;
        ctx.fill();
        ctx.globalAlpha = 1;
    }
}

// ==========================
// FUNCIONES DE CONTROL DEL JUEGO
// ==========================
function initStars() {
    stars = [];
    for (let i = 0; i < 80; i++) {
        stars.push(new Star());
    }
}

function createBubble() {
    if (gameOver) return;
    bubbles.push(new Bubble());
}

function createExplosion(x, y, color) {
    for (let i = 0; i < 15; i++) {
        particles.push(new Particle(x, y, color));
    }
}

// Inicialización de bucles de tiempo
function startTimers() {
    // Spawn de burbujas
    clearInterval(spawnInterval);
    spawnInterval = setInterval(createBubble, 800);

    // Cronómetro de 60 segundos
    clearInterval(countdown);
    countdown = setInterval(() => {
        if (gameOver) return;
        gameTime--;
        
        if (timerBoard) {
            timerBoard.textContent = gameTime;
            if (gameTime <= 10) timerBoard.classList.add('timer-alert');
        }

        // Lógica estricta de fin de juego
        if (gameTime <= 0) {
            gameOver = true;
            clearInterval(spawnInterval);
            clearInterval(countdown);
            
            gameOverScreen.style.display = "flex";
            finalScore.textContent = `Puntaje Final: ${score}`;
        }
    }, 1000);
}

// FUNCIÓN PARA VOLVER A INICIAR (RESTART)
function resetGame() {
    score = 0;
    bubbles = [];
    particles = [];
    fingerPoints = [];
    combo = 1;
    lastHitTime = 0;
    level = 1;
    gameTime = 60;
    gameOver = false;

    // Resetear textos visuales del HUD
    scoreElement.textContent = score;
    if (levelBoard) levelBoard.textContent = "Nivel 1";
    if (comboBoard) comboBoard.textContent = "Combo x1";
    if (timerBoard) {
        timerBoard.textContent = gameTime;
        timerBoard.classList.remove('timer-alert');
    }

    // Ocultar pantalla de Game Over
    gameOverScreen.style.display = "none";

    // Reiniciar hilos temporales y loop
    initStars();
    startTimers();
    gameLoop();
}

// Escuchador del botón de reinicio
restartBtn.addEventListener("click", resetGame);

// ==========================
// DETECCIÓN DE COLISIONES
// ==========================
function detectCollisions() {
    fingerPoints.forEach(finger => {
        bubbles.forEach(bubble => {
            if (!bubble.active) return;

            const dx = finger.x - bubble.x;
            const dy = finger.y - bubble.y;
            const distance = Math.hypot(dx, dy);

            if (distance <= bubble.radius) {
                bubble.active = false;

                if (popSound) {
                    popSound.currentTime = 0;
                    popSound.play().catch(() => {});
                }

                const now = Date.now();
                if (now - lastHitTime < 1200) {
                    combo++;
                } else {
                    combo = 1;
                }
                lastHitTime = now;

                let multiplier = 1;
                if (combo >= 15) multiplier = 5;
                else if (combo >= 10) multiplier = 3;
                else if (combo >= 5) multiplier = 2;

                score += 10 * multiplier;
                scoreElement.textContent = score;

                if (comboBoard) {
                    comboBoard.textContent = `Combo x${combo}`;
                    if (multiplier > 1) comboBoard.classList.add('combo-animation');
                }

                setTimeout(() => {
                    if (Date.now() - lastHitTime >= 1200) {
                        combo = 1;
                        if (comboBoard) {
                            comboBoard.textContent = `Combo x1`;
                            comboBoard.classList.remove('combo-animation');
                        }
                    }
                }, 1200);

                const newLevel = Math.floor(score / 150) + 1;
                if (newLevel > level) {
                    level = newLevel;
                    if (levelBoard) levelBoard.textContent = `Nivel ${level}`;
                    
                    clearInterval(spawnInterval);
                    spawnInterval = setInterval(createBubble, Math.max(300, 800 - (level * 50)));
                }

                createExplosion(bubble.x, bubble.y, bubble.color);
            }
        });
    });
}

function drawFingerPointers() {
    fingerPoints.forEach(finger => {
        ctx.beginPath();
        ctx.arc(finger.x, finger.y, 12, 0, Math.PI * 2);
        ctx.fillStyle = "#00d4ff";
        ctx.fill();
        ctx.strokeStyle = "white";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.closePath();
    });
}

// ==========================
// MEDIAPIPE HANDS
// ==========================
const hands = new Hands({
    locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
});

hands.setOptions({
    maxNumHands: 2,
    modelComplexity: 1,
    minDetectionConfidence: 0.65,
    minTrackingConfidence: 0.65
});

hands.onResults((results) => {
    fingerPoints = [];
    if (gameOver || !results.multiHandLandmarks) return;

    results.multiHandLandmarks.forEach((hand) => {
        const indexTip = hand[8];
        const middleTip = hand[12];

        fingerPoints.push({
            x: (1 - indexTip.x) * canvas.width,
            y: indexTip.y * canvas.height
        });
        fingerPoints.push({
            x: (1 - middleTip.x) * canvas.width,
            y: middleTip.y * canvas.height
        });
    });
});

// ==========================
// CÁMARA
// ==========================
const camera = new Camera(video, {
    onFrame: async () => {
        await hands.send({ image: video });
    },
    width: 1280,
    height: 720
});
camera.start();

// ==========================
// ACTUALIZAR ENTIDADES
// ==========================
function updateBubbles() {
    bubbles.forEach(bubble => bubble.update());
    // ¡CORREGIDO!: Como caen, se eliminan si pasan el borde inferior (canvas.height + 100)
    bubbles = bubbles.filter(bubble => bubble.active && bubble.y < canvas.height + 100);
}

function gameLoop() {
    if (gameOver) return; // Detiene el renderizado gráfico si se pierde

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    stars.forEach(star => { star.update(); star.draw(); });
    updateBubbles();
    bubbles.forEach(b => b.draw());
    particles.forEach(p => p.update());
    particles = particles.filter(p => p.life > 0);
    particles.forEach(p => p.draw());

    detectCollisions();
    drawFingerPointers();

    requestAnimationFrame(gameLoop);
}

// ==========================
// ARRANQUE AUTOMÁTICO INICIAL
// ==========================
resetGame();