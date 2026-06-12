let detector;
let video;
let canvas;
let ctx;
const statusText = document.getElementById('status');

// Configuración del Carrusel
const cards = document.querySelectorAll('.card');
let currentIndex = 2; // Empezamos en la tarjeta del medio (índice 2 de 5)

// Optimización de rendimiento e IA
let frameCounter = 0;
const SKIP_FRAMES = 3; // Procesar IA 1 de cada 3 fotogramas

// Mecanismo de Control de Ráfaga (Cooldown)
let isCooldown = false;
const COOLDOWN_TIME = 600; // Milisegundos de bloqueo temporal

// Inicialización del entorno interactivo
async function init() {
    try {
        statusText.innerText = "Forzando aceleración por hardware (WebGL)...";
        // Forzar estrictamente el uso del motor gráfico GPU WebGL
        await tf.setBackend('webgl');
        await tf.ready();

        statusText.innerText = "Descargando modelo MoveNet Lightning...";
        // Configuración y carga del detector MoveNet oficial
        const detectorConfig = {
            modelType: poseDetection.movenet.modelType.SINGLEPOSE_LIGHTNING,
            enableSmoothing: true
        };
        detector = await poseDetection.createDetector(poseDetection.SupportedModels.MoveNet, detectorConfig);
        
        statusText.innerText = "Iniciando captura de video optimizada...";
        await setupWebcam();

        canvas = document.getElementById("canvas");
        ctx = canvas.getContext("2d");

        // Pintar el estado inicial de la galería Coveflow
        updateCarousel();
        statusText.innerText = "¡Sistema Activo! Extiende tus manos a los lados.";

        // Bucle de renderizado continuo sincronizado a los FPS del monitor
        window.requestAnimationFrame(renderLoop);
    } catch (error) {
        console.error("Fallo de infraestructura:", error);
        statusText.innerText = "Error crítico de inicialización. Verifica WebGL.";
    }
}

// Configuración de la webcam con resolución ligera (320x240)
async function setupWebcam() {
    video = document.getElementById('webcam');
    const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 320, height: 240, frameRate: { ideal: 60 } },
        audio: false
    });
    video.srcObject = stream;
    return new Promise((resolve) => {
        video.onloadedmetadata = () => {
            video.play();
            resolve();
        };
    });
}

// Bucle híbrido: Dibujo a 60 FPS / IA reducida
async function renderLoop() {
    frameCounter++;
    
    // Dibujo del feed de la cámara en tiempo real
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    // Ejecutar lógica matemática de IA sólo cada 3 frames para evitar saturación de la CPU
    if (frameCounter % SKIP_FRAMES === 0) {
        const poses = await detector.estimatePoses(video);
        
        if (poses && poses.length > 0) {
            const keypoints = poses[0].keypoints;
            
            // Extracción de puntos críticos cartesianos
            const nose = keypoints.find(k => k.name === 'nose');
            const leftWrist = keypoints.find(k => k.name === 'left_wrist');
            const rightWrist = keypoints.find(k => k.name === 'right_wrist');

            // Dibujar los puntos clave en pantalla para la monitorización de la sala
            drawKeypoints([nose, leftWrist, rightWrist]);

            // Validar umbrales mínimos de confianza analítica del modelo
            if (nose?.score > 0.4) {
                const centerAxis = nose.x; // Punto de Equilibrio Dinámico

                // Margen espacial de seguridad (Threshold en píxeles)
                const threshold = 55; 

                if (!isCooldown) {
                    /* ALGORITMO DE DETECCIÓN ESPACIAL CON EFECTO ESPEJO:
                       - Al estar en modo espejo, la muñeca DERECHA física se observa a la IZQUIERDA de la pantalla (Valores X bajos).
                       - La muñeca IZQUIERDA física se observa a la DERECHA de la pantalla (Valores X altos).
                    */
                    if (rightWrist && rightWrist.score > 0.4 && rightWrist.x < (centerAxis - threshold)) {
                        navigateCarousel(-1); // Desplazar hacia la Izquierda
                    } 
                    else if (leftWrist && leftWrist.score > 0.4 && leftWrist.x > (centerAxis + threshold)) {
                        navigateCarousel(1); // Desplazar hacia la Derecha
                    }
                }
            }
        }
    }

    window.requestAnimationFrame(renderLoop);
}

// Control cinético y navegación del índice
function navigateCarousel(direction) {
    currentIndex += direction;

    // Límites para evitar desborde del array de 5 elementos
    if (currentIndex < 0) currentIndex = 0;
    if (currentIndex > cards.length - 1) currentIndex = cards.length - 1;

    updateCarousel();
    activateCooldown();
}

// Actualización en tiempo real del estado de clases CSS
function updateCarousel() {
    cards.forEach((card, index) => {
        if (index === currentIndex) {
            card.classList.add('central');
        } else {
            card.classList.remove('central');
        }
    });
}

// Bloqueo temporal anti-ráfagas (Debounce)
function activateCooldown() {
    isCooldown = true;
    statusText.innerText = "⏳ Procesando gesto... Pausa el movimiento";
    statusText.style.color = "#ffaa00";

    setTimeout(() => {
        isCooldown = false;
        statusText.innerText = "¡Dispositivo Listo! Esperando gestos.";
        statusText.style.color = "#00ff88";
    }, COOLDOWN_TIME);
}

// Utilidad gráfica para pintar las articulaciones monitorizadas
function drawKeypoints(points) {
    points.forEach(point => {
        if (point && point.score > 0.4) {
            ctx.beginPath();
            ctx.arc(point.x, point.y, 6, 0, 2 * Math.PI);
            ctx.fillStyle = point.name === 'nose' ? '#ff0055' : '#00ff88';
            ctx.fill();
        }
    });
}

window.addEventListener('DOMContentLoaded', init);