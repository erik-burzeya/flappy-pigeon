// RESOURCES:
// - JavaScript Guide: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide
// - Canvas images: https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Using_images
// - Canvas basics: https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Basic_usage


// 1. DOM & Canvas Setup

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const currentScoreDisplay = document.getElementById("current-score");

const startScreen = document.getElementById("start-screen");
const gameOverScreen = document.getElementById("game-over-screen");
const pauseScreen = document.getElementById("pause-screen");
const gameControls = document.getElementById("game-controls");

const startButton = document.getElementById("start-button");
const restartButton = document.getElementById("restart-button");
const pauseButton = document.getElementById("pause-button");
const escapeButton = document.getElementById("escape-button");
const resumeButton = document.getElementById("resume-button");
const mainMenuButton = document.getElementById("main-menu-button");

const scoreDisplay = document.getElementById("final-score");
const bestScoreDisplay = document.getElementById("best-score");
const difficultySelect = document.getElementById("difficulty-select");


// 2. Game Configuration

const GAME_CONFIG = {
    gravity: 0.12,
    flapStrength: -3.8
};

const FIREWORK_CONFIG = {
    particleCount: 48,
    minSpeed: 90,
    maxSpeed: 250,
    gravity: 300,
    particleLifetime: 1.4,
    interval: 650
};

const CELEBRATION_CONFIG = {
    flightDuration: 5,
    verticalBob: 8,
    bobSpeed: 3
};

// Skyline movement is active during normal gameplay, not during the celebration.
const SKYLINE_CONFIG = {
    speed: 45 // Canvas pixels per second.
};

const DIFFICULTIES = {
    easy: {
        obstacleSpeed: 1.6,
        obstacleGap: 210,
        obstacleInterval: 2300,
        targetScore: 10
    },

    normal: {
        obstacleSpeed: 2,
        obstacleGap: 180,
        obstacleInterval: 2000,
        targetScore: 20
    },

    hard: {
        obstacleSpeed: 2.5,
        obstacleGap: 155,
        obstacleInterval: 1500,
        targetScore: 40
    }
};

let selectedDifficulty = "normal";
let activeDifficulty = DIFFICULTIES[selectedDifficulty];


// 3. Game State

const GAME_STATES = {
    START: "start",
    FLYING: "flying",
    PAUSED: "paused",
    GAME_OVER: "gameOver",
    CELEBRATION: "celebration"
};

let currentGameState = GAME_STATES.START;

let score = 0;
let bestScore = Number(localStorage.getItem("flappyPigeonBest")) || 0;
let selectedSkin = 0;

// Pause timing.
let pauseStartedAt = null;
let totalPausedDuration = 0;

// Fireworks.
const fireworkParticles = [];
let lastFireworkTime = 0;
let lastFireworkUpdate = null;

// Celebration flight.
let celebrationElapsed = 0;
let celebrationBaseY = 0;
let celebrationStartTime = null;

// Skyline scrolling.
let skylineOffset = 0;
let lastSkylineUpdate = null;

// Temporary skyline runtime diagnostics.
const SKYLINE_DEBUG_VERSION = "skyline-gameplay-scroll-2026-12-31";
let skylineDebugLastLog = 0;
let skylineDebugDrawCalls = 0;
let skylineDebugLastDraw = null;


// 4. Asset Loading

const spriteSheets = {
    carysaurusIdle: new Image(),
    kangjungEat: new Image(),
    kangjungFly: new Image()
};

spriteSheets.carysaurusIdle.src =
    "assets/sprites/by_carysaurus/Pigeon-Idle.png";

spriteSheets.kangjungEat.src =
    "assets/sprites/by_kangjung/pigeon_eat-Sheet.png";

spriteSheets.kangjungFly.src =
    "assets/sprites/by_kangjung/pigeon_fiy-Sheet.png";

// Duisburg skyline.
const duisburgSkyline = new Image();

duisburgSkyline.src =
    "assets/sprites/by_unsplash/Duisburg_Skyline.png";


// Every source frame is 32 x 32 pixels.

const ANIMATIONS = {
    carysaurusIdle: {
        image: spriteSheets.carysaurusIdle,
        frameCount: 12,
        frameDuration: 110,
        source: { x: 5, y: 15, width: 19, height: 17 }
    },

    kangjungEat: {
        image: spriteSheets.kangjungEat,
        frameCount: 4,
        frameDuration: 150,
        source: { x: 0, y: 0, width: 32, height: 32 }
    },

    kangjungFly: {
        image: spriteSheets.kangjungFly,
        frameCount: 6,
        frameDuration: 100,
        frameIndices: [0, 1, 2, 3, 4, 5],
        source: { x: 0, y: 0, width: 32, height: 32 }
    }
};


// 5. Canvas Configuration

function resizeCanvas() {
    canvas.width = canvas.clientWidth;
    canvas.height = canvas.clientHeight;
}

resizeCanvas();


// 6. Player Logic

const player = {
    x: 80,
    y: canvas.height / 2,
    width: 48,
    height: 36,
    velocityY: 0
};

function updatePlayer() {
    player.velocityY += GAME_CONFIG.gravity;
    player.y += player.velocityY;
}

function flapPlayer() {
    player.velocityY = GAME_CONFIG.flapStrength;
}


// 7. Animation Logic

function getAnimationTimestamp(timestamp) {

    if (
        currentGameState === GAME_STATES.PAUSED &&
        pauseStartedAt !== null
    ) {
        return pauseStartedAt - totalPausedDuration;
    }

    return timestamp - totalPausedDuration;
}

function getCurrentFrame(timestamp, animation) {

    const framePosition =
        Math.floor(timestamp / animation.frameDuration) %
        animation.frameCount;

    return animation.frameIndices
        ? animation.frameIndices[framePosition]
        : framePosition;
}

function drawSprite(
    context,
    animation,
    x,
    y,
    width,
    height,
    timestamp
) {

    const image = animation.image;

    if (!image.complete || image.naturalWidth === 0) {
        return;
    }

    const frame = getCurrentFrame(timestamp, animation);
    const source = animation.source;
    const sourceX = frame * 32 + source.x;

    if (
        sourceX + source.width > image.naturalWidth ||
        source.y + source.height > image.naturalHeight
    ) {
        return;
    }

    context.save();
    context.imageSmoothingEnabled = false;

    context.drawImage(
        image,
        sourceX,
        source.y,
        source.width,
        source.height,
        Math.round(x),
        Math.round(y),
        Math.round(width),
        Math.round(height)
    );

    context.restore();
}

function getPlayerAnimation() {

    if (selectedSkin === 0) {
        return ANIMATIONS.carysaurusIdle;
    }

    if (
        currentGameState === GAME_STATES.FLYING ||
        currentGameState === GAME_STATES.PAUSED ||
        currentGameState === GAME_STATES.CELEBRATION
    ) {
        return ANIMATIONS.kangjungFly;
    }

    return ANIMATIONS.kangjungEat;
}

function drawPlayer(timestamp) {

    drawSprite(
        ctx,
        getPlayerAnimation(),
        player.x,
        player.y,
        player.width,
        player.height,
        timestamp
    );
}


// 8. Obstacle Logic

const obstacles = [];

function createObstacle() {

    const minHeight = 40;

    const maxHeight = Math.max(
        minHeight,
        canvas.height - activeDifficulty.obstacleGap - 40
    );

    const topHeight =
        Math.random() * (maxHeight - minHeight) + minHeight;

    obstacles.push({
        x: canvas.width,
        topHeight,
        width: 60,
        passed: false
    });
}

function updateObstacles() {

    for (let i = obstacles.length - 1; i >= 0; i--) {

        obstacles[i].x -= activeDifficulty.obstacleSpeed;

        if (obstacles[i].x + obstacles[i].width < 0) {
            obstacles.splice(i, 1);
        }
    }
}


// 9. Collision Detection

function checkCollision() {

    // Screen boundaries.
    if (
        player.y < 0 ||
        player.y + player.height > canvas.height
    ) {
        return true;
    }

    // Obstacle collisions.
    for (const obstacle of obstacles) {

        const horizontalCollision =
            player.x + player.width > obstacle.x &&
            player.x < obstacle.x + obstacle.width;

        const verticalCollision =
            player.y < obstacle.topHeight ||
            player.y + player.height >
                obstacle.topHeight + activeDifficulty.obstacleGap;

        if (horizontalCollision && verticalCollision) {
            return true;
        }
    }

    return false;
}


// 10. Scoring System

function updateScore() {

    for (const obstacle of obstacles) {

        if (
            !obstacle.passed &&
            obstacle.x + obstacle.width < player.x
        ) {
            score++;
            obstacle.passed = true;

            currentScoreDisplay.textContent = score;
        }
    }
}


// 11. Input Handling

function handleKeyboardInput(event) {

    if (event.code === "Escape") {

        event.preventDefault();

        if (currentGameState === GAME_STATES.FLYING) {
            pauseGame();
        } else if (currentGameState === GAME_STATES.PAUSED) {
            resumeGame();
        }

        return;
    }

    if (
        event.code === "Space" ||
        event.code === "ArrowUp"
    ) {

        event.preventDefault();

        if (
            !event.repeat &&
            currentGameState === GAME_STATES.FLYING
        ) {
            flapPlayer();
        }
    }
}

window.addEventListener("keydown", handleKeyboardInput);

function handlePointerInput() {

    if (currentGameState === GAME_STATES.FLYING) {
        flapPlayer();
    }
}

canvas.addEventListener("pointerdown", handlePointerInput);


// 12. Rendering

function drawCloud(x, y, scale) {

    ctx.save();

    ctx.globalAlpha = 0.58;
    ctx.fillStyle = "#ffffff";

    ctx.beginPath();

    ctx.arc(x, y, 13 * scale, 0, Math.PI * 2);

    ctx.arc(
        x + 15 * scale,
        y - 7 * scale,
        17 * scale,
        0,
        Math.PI * 2
    );

    ctx.arc(
        x + 34 * scale,
        y,
        13 * scale,
        0,
        Math.PI * 2
    );

    ctx.fill();

    ctx.restore();
}

function drawBackground() {

    const sky = ctx.createLinearGradient(
        0,
        0,
        0,
        canvas.height
    );

    sky.addColorStop(0, "#75cbe8");
    sky.addColorStop(0.68, "#b8e9f4");
    sky.addColorStop(1, "#e4f5ed");

    ctx.fillStyle = sky;

    ctx.fillRect(
        0,
        0,
        canvas.width,
        canvas.height
    );

    // Sun.
    ctx.save();

    ctx.globalAlpha = 0.72;
    ctx.fillStyle = "#fff1b8";

    ctx.beginPath();

    ctx.arc(
        canvas.width - 42,
        48,
        19,
        0,
        Math.PI * 2
    );

    ctx.fill();

    ctx.restore();

    // Clouds.
    drawCloud(canvas.width * 0.12, canvas.height * 0.22, 0.72);
    drawCloud(canvas.width * 0.67, canvas.height * 0.37, 0.62);
    drawCloud(canvas.width * 0.22, canvas.height * 0.67, 0.48);
}


// Draw a single pipe segment.

function drawPipeSegment(
    x,
    y,
    width,
    height,
    capAtBottom
) {

    if (height <= 0) {
        return;
    }

    const capHeight = Math.min(20, height);

    const bodyY = capAtBottom
        ? y
        : y + capHeight;

    const bodyHeight = Math.max(
        0,
        height - capHeight
    );

    if (bodyHeight > 0) {

        const bodyGradient = ctx.createLinearGradient(
            x,
            0,
            x + width,
            0
        );

        bodyGradient.addColorStop(0, "#176c43");
        bodyGradient.addColorStop(0.18, "#45b96a");
        bodyGradient.addColorStop(0.52, "#83dc8b");
        bodyGradient.addColorStop(0.82, "#36a75d");
        bodyGradient.addColorStop(1, "#145d3b");

        ctx.fillStyle = bodyGradient;

        ctx.fillRect(
            x,
            bodyY,
            width,
            bodyHeight
        );

        // Highlights.
        ctx.fillStyle = "rgba(255, 255, 255, 0.28)";

        ctx.fillRect(
            x + 7,
            bodyY + 2,
            4,
            Math.max(0, bodyHeight - 4)
        );

        // Shadows.
        ctx.fillStyle = "rgba(0, 0, 0, 0.13)";

        ctx.fillRect(
            x + width - 8,
            bodyY + 2,
            5,
            Math.max(0, bodyHeight - 4)
        );

        ctx.strokeStyle = "#155b3a";
        ctx.lineWidth = 3;

        ctx.strokeRect(
            x + 1.5,
            bodyY + 1.5,
            width - 3,
            Math.max(0, bodyHeight - 3)
        );
    }

    // Pipe cap.
    const capY = capAtBottom
        ? y + height - capHeight
        : y;

    const capGradient = ctx.createLinearGradient(
        x,
        0,
        x + width,
        0
    );

    capGradient.addColorStop(0, "#1c7547");
    capGradient.addColorStop(0.2, "#55c875");
    capGradient.addColorStop(0.55, "#9be99b");
    capGradient.addColorStop(0.85, "#3eb366");
    capGradient.addColorStop(1, "#17633e");

    ctx.fillStyle = capGradient;

    ctx.fillRect(
        x,
        capY,
        width,
        capHeight
    );

    ctx.strokeStyle = "#124f34";
    ctx.lineWidth = 3;

    ctx.strokeRect(
        x + 1.5,
        capY + 1.5,
        width - 3,
        capHeight - 3
    );

    ctx.fillStyle = "rgba(255, 255, 255, 0.28)";

    ctx.fillRect(
        x + 6,
        capY + 4,
        width - 12,
        3
    );
}

function drawObstacles() {

    obstacles.forEach(obstacle => {

        const lowerPipeY =
            obstacle.topHeight + activeDifficulty.obstacleGap;

        // Upper pipe.
        drawPipeSegment(
            obstacle.x,
            0,
            obstacle.width,
            obstacle.topHeight,
            true
        );

        // Lower pipe.
        drawPipeSegment(
            obstacle.x,
            lowerPipeY,
            obstacle.width,
            canvas.height - lowerPipeY,
            false
        );
    });
}


// Duisburg background.

function getSkylineLayout() {

    const scale = canvas.height / duisburgSkyline.naturalHeight;
    const width = duisburgSkyline.naturalWidth * scale;

    return {
        width,
        height: canvas.height,
        maxOffset: Math.max(0, width - canvas.width)
    };
}

function updateSkyline(timestamp) {

    // This function is called only while the game is in FLYING state.
    if (lastSkylineUpdate === null) {
        lastSkylineUpdate = timestamp;
        return;
    }

    const deltaTime = Math.min(
        Math.max((timestamp - lastSkylineUpdate) / 1000, 0),
        0.05
    );

    lastSkylineUpdate = timestamp;

    if (
        !duisburgSkyline.complete ||
        duisburgSkyline.naturalWidth === 0 ||
        duisburgSkyline.naturalHeight === 0
    ) {
        return;
    }

    const { maxOffset } = getSkylineLayout();

    skylineOffset = Math.min(
        skylineOffset + SKYLINE_CONFIG.speed * deltaTime,
        maxOffset
    );
}

function drawDuisburgBackground() {

    skylineDebugDrawCalls++;

    if (
        !duisburgSkyline.complete ||
        duisburgSkyline.naturalWidth === 0 ||
        duisburgSkyline.naturalHeight === 0
    ) {
        skylineDebugLastDraw = {
            loaded: false,
            complete: duisburgSkyline.complete,
            naturalWidth: duisburgSkyline.naturalWidth,
            naturalHeight: duisburgSkyline.naturalHeight
        };

        ctx.fillStyle = "#000000";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        return;
    }

    const layout = getSkylineLayout();

    // The offset is updated during FLYING and remains frozen in all other states.
    skylineOffset = Math.max(
        0,
        Math.min(skylineOffset, layout.maxOffset)
    );

    const imageX = -skylineOffset;
    const transform = ctx.getTransform();

    skylineDebugLastDraw = {
        loaded: true,
        imageWidth: duisburgSkyline.naturalWidth,
        imageHeight: duisburgSkyline.naturalHeight,
        canvasWidth: canvas.width,
        canvasHeight: canvas.height,
        scaledWidth: layout.width,
        maxOffset: layout.maxOffset,
        skylineOffset,
        imageX,
        progress: layout.maxOffset > 0
            ? skylineOffset / layout.maxOffset
            : 0,
        state: currentGameState,
        transform: [
            transform.a,
            transform.b,
            transform.c,
            transform.d,
            transform.e,
            transform.f
        ],
        globalAlpha: ctx.globalAlpha,
        composite: ctx.globalCompositeOperation
    };

    ctx.drawImage(
        duisburgSkyline,
        imageX,
        0,
        layout.width,
        layout.height
    );
}


// Character previews.

function setupCharacterPreviews() {

    document.querySelectorAll(".character").forEach(button => {

        let preview = button.querySelector("canvas.character-preview");

        if (!preview) {

            const oldImage = button.querySelector("img");

            preview = document.createElement("canvas");

            preview.className = "character-preview";

            preview.setAttribute(
                "aria-hidden",
                "true"
            );

            if (oldImage) {
                oldImage.replaceWith(preview);
            } else {
                button.prepend(preview);
            }
        }

        preview.width = 32;
        preview.height = 32;
    });
}

function renderCharacterPreviews(timestamp) {

    document.querySelectorAll(".character").forEach(button => {

        const preview = button.querySelector("canvas.character-preview");

        if (!preview) {
            return;
        }

        const previewContext = preview.getContext("2d");

        const skin = Number(button.dataset.skin);

        const animation = skin === 0
            ? ANIMATIONS.carysaurusIdle
            : ANIMATIONS.kangjungEat;

        previewContext.clearRect(
            0,
            0,
            32,
            32
        );

        drawSprite(
            previewContext,
            animation,
            0,
            0,
            32,
            32,
            timestamp
        );
    });
}


// Render the game.

function render(timestamp) {

    const animationTimestamp = getAnimationTimestamp(timestamp);

    ctx.clearRect(
        0,
        0,
        canvas.width,
        canvas.height
    );

    // Celebration has its own rendering scene.
    if (currentGameState === GAME_STATES.CELEBRATION) {

        drawDuisburgBackground();

        drawFireworks();

        drawPlayer(animationTimestamp);

        drawCelebrationText();

        logSkylineRuntimeSample(timestamp);

        return;
    }

    // Normal gameplay and menu render the skyline at its current offset.
    drawDuisburgBackground();

    drawObstacles();

    drawPlayer(animationTimestamp);

    if (!startScreen.hidden) {
        renderCharacterPreviews(animationTimestamp);
    }
}

function logSkylineRuntimeSample(timestamp) {

    if (timestamp - skylineDebugLastLog < 500) {
        return;
    }

    skylineDebugLastLog = timestamp;

    let pixels = null;

    try {
        const left = ctx.getImageData(
            Math.floor(canvas.width * 0.1),
            Math.floor(canvas.height * 0.75),
            1,
            1
        ).data;

        const right = ctx.getImageData(
            Math.floor(canvas.width * 0.9),
            Math.floor(canvas.height * 0.75),
            1,
            1
        ).data;

        pixels = {
            left: Array.from(left),
            right: Array.from(right)
        };
    } catch (error) {
        pixels = { readError: error.message };
    }

    console.info("[Skyline runtime sample]", {
        rafTimestamp: timestamp,
        state: currentGameState,
        celebrationElapsed,
        celebrationStartTime,
        drawCalls: skylineDebugDrawCalls,
        lastDraw: skylineDebugLastDraw,
        pixelsAfterCompleteRender: pixels
    });
}


// 13. Fireworks

function createFirework() {

    // Random explosion position.
    const centerX =
        Math.random() * (canvas.width * 0.8) +
        canvas.width * 0.1;

    const centerY =
        Math.random() * (canvas.height * 0.45) +
        canvas.height * 0.1;

    // Available colors.
    const colors = [
        "#ffd166",
        "#ff6b6b",
        "#7bdff2",
        "#cdb4db",
        "#ffffff"
    ];

    const color = colors[
        Math.floor(Math.random() * colors.length)
    ];

    // Create individual particles.
    for (
        let i = 0;
        i < FIREWORK_CONFIG.particleCount;
        i++
    ) {

        const angle =
            Math.random() * Math.PI * 2;

        const speed =
            FIREWORK_CONFIG.minSpeed +
            Math.random() * (
                FIREWORK_CONFIG.maxSpeed -
                FIREWORK_CONFIG.minSpeed
            );

        const lifetime =
            FIREWORK_CONFIG.particleLifetime *
            (0.75 + Math.random() * 0.5);

        fireworkParticles.push({

            x: centerX,
            y: centerY,

            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,

            life: lifetime,
            maxLife: lifetime,

            radius: 1.5 + Math.random() * 1.5,

            color: color
        });
    }
}


// Update firework particles.

function updateFireworks(deltaTime) {

    for (
        let i = fireworkParticles.length - 1;
        i >= 0;
        i--
    ) {

        const particle = fireworkParticles[i];

        // Apply gravity.
        particle.vy += FIREWORK_CONFIG.gravity * deltaTime;

        // Update position.
        particle.x += particle.vx * deltaTime;
        particle.y += particle.vy * deltaTime;

        // Reduce remaining lifetime.
        particle.life -= deltaTime;

        // Remove expired particles.
        if (particle.life <= 0) {
            fireworkParticles.splice(i, 1);
        }
    }
}


// Draw firework particles.

function drawFireworks() {

    ctx.save();

    ctx.globalCompositeOperation = "lighter";

    for (const particle of fireworkParticles) {

        const opacity = Math.max(
            0,
            particle.life / particle.maxLife
        );

        ctx.globalAlpha = opacity;

        ctx.fillStyle = particle.color;

        ctx.shadowBlur = 10;
        ctx.shadowColor = particle.color;

        ctx.beginPath();

        ctx.arc(
            particle.x,
            particle.y,
            particle.radius,
            0,
            Math.PI * 2
        );

        ctx.fill();
    }

    ctx.restore();
}


// 14. Celebration

function updateCelebration(timestamp) {

    if (celebrationStartTime === null) {
        celebrationStartTime = timestamp;
    }

    celebrationElapsed = Math.max(
        0,
        (timestamp - celebrationStartTime) / 1000
    );

    const progress = Math.min(
        celebrationElapsed / CELEBRATION_CONFIG.flightDuration,
        1
    );

    const startX = 0;
    const endX = canvas.width - player.width;

    // Move pigeon from left to right.
    player.x = startX + (endX - startX) * progress;

    // Slight vertical movement while flying.
    if (progress < 1) {

        player.y = celebrationBaseY +
            Math.sin(
                celebrationElapsed * CELEBRATION_CONFIG.bobSpeed
            ) * CELEBRATION_CONFIG.verticalBob;

    } else {

        player.x = endX;
        player.y = celebrationBaseY;
    }

    player.velocityY = 0;
}


// Draw New Year text.

function drawCelebrationText() {

    const text = "HAPPY NEW YEAR 2027!";

    ctx.save();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    let fontSize = Math.min(
        36,
        canvas.width * 0.085
    );

    // Keep text inside the canvas.
    ctx.font = `bold ${fontSize}px Arial`;

    while (
        ctx.measureText(text).width > canvas.width * 0.9 &&
        fontSize > 12
    ) {

        fontSize -= 1;

        ctx.font = `bold ${fontSize}px Arial`;
    }

    ctx.fillStyle = "#ffffff";

    ctx.shadowColor = "rgba(0, 0, 0, 0.8)";
    ctx.shadowBlur = 8;

    ctx.fillText(
        text,
        canvas.width / 2,
        canvas.height * 0.18
    );

    ctx.restore();
}


// Start celebration.

function startCelebration() {

    console.info("[Skyline celebration started]", {
        version: SKYLINE_DEBUG_VERSION,
        stateBefore: currentGameState,
        canvasWidth: canvas.width,
        canvasHeight: canvas.height,
        imageComplete: duisburgSkyline.complete,
        imageWidth: duisburgSkyline.naturalWidth,
        imageHeight: duisburgSkyline.naturalHeight,
        skylineOffset
    });

    currentGameState = GAME_STATES.CELEBRATION;

    updateBestScore();

    currentScoreDisplay.hidden = true;

    gameOverScreen.hidden = true;

    // Remove all remaining obstacles.
    obstacles.length = 0;

    // Reset pigeon position.
    player.x = 0;

    celebrationBaseY =
        canvas.height / 2 - player.height / 2;

    player.y = celebrationBaseY;

    player.velocityY = 0;

    // Reset celebration timing.
    celebrationElapsed = 0;
    celebrationStartTime = null;

    // Reset fireworks.
    fireworkParticles.length = 0;

    lastFireworkTime = performance.now();

    lastFireworkUpdate = null;

    // Start first explosion immediately.
    createFirework();

    pauseStartedAt = null;

    updateGameControls();
}


// 15. Game Loop

let lastObstacleTime = 0;

function gameLoop(timestamp) {

    // Normal gameplay.
    if (currentGameState === GAME_STATES.FLYING) {

        // Scroll the skyline only during normal gameplay.
        updateSkyline(timestamp);

        updatePlayer();

        updateObstacles();

        updateScore();

        if (checkCollision()) {

            endGame();

        } else {

            checkWinCondition();
        }

        // Spawn obstacles only while gameplay is active.
        if (
            currentGameState === GAME_STATES.FLYING &&
            timestamp - lastObstacleTime >
                activeDifficulty.obstacleInterval
        ) {

            createObstacle();

            lastObstacleTime = timestamp;
        }
    }


    // Celebration sequence. Skyline is deliberately not updated here.
    if (currentGameState === GAME_STATES.CELEBRATION) {

        updateCelebration(timestamp);

        const fireworkDeltaTime = Math.min(
            Math.max(
                0,
                (timestamp - (lastFireworkUpdate ?? timestamp)) / 1000
            ),
            0.05
        );

        updateFireworks(fireworkDeltaTime);

        lastFireworkUpdate = timestamp;

        if (
            timestamp - lastFireworkTime >=
            FIREWORK_CONFIG.interval
        ) {

            createFirework();

            lastFireworkTime = timestamp;
        }
    }


    // Render current scene and schedule the next frame.
    render(timestamp);

    requestAnimationFrame(gameLoop);
}


// 16. Game State & UI Controls

function updateGameControls() {

    if (gameControls) {

        gameControls.hidden =
            currentGameState !== GAME_STATES.FLYING;
    }

    if (pauseScreen) {

        pauseScreen.hidden =
            currentGameState !== GAME_STATES.PAUSED;
    }
}


// Update high score.

function updateBestScore() {

    if (score > bestScore) {

        bestScore = score;

        localStorage.setItem(
            "flappyPigeonBest",
            bestScore
        );
    }
}


// Check win condition.

function checkWinCondition() {

    if (score >= activeDifficulty.targetScore) {

        startCelebration();
    }
}


// Start a new game.

function startGame() {

    selectedDifficulty =
        difficultySelect?.value || selectedDifficulty;

    if (!DIFFICULTIES[selectedDifficulty]) {

        selectedDifficulty = "normal";
    }

    activeDifficulty = DIFFICULTIES[selectedDifficulty];

    score = 0;

    // Reset pigeon.
    player.x = Math.min(
        80,
        Math.max(0, canvas.width - player.width)
    );

    player.y = canvas.height / 2;

    player.velocityY = 0;

    // Clear obstacles.
    obstacles.length = 0;

    // Clear fireworks.
    fireworkParticles.length = 0;

    // Reset celebration timing.
    celebrationElapsed = 0;
    celebrationStartTime = null;

    // Reset skyline to the beginning for the new game.
    skylineOffset = 0;
    lastSkylineUpdate = null;

    lastFireworkUpdate = null;
    lastFireworkTime = 0;

    // Reset pause timing.
    pauseStartedAt = null;
    totalPausedDuration = 0;

    lastObstacleTime = performance.now();

    // Update screens.
    startScreen.hidden = true;
    gameOverScreen.hidden = true;

    currentScoreDisplay.textContent = score;

    currentScoreDisplay.hidden = false;

    currentGameState = GAME_STATES.FLYING;

    updateGameControls();
}


// Pause game.

function pauseGame() {

    if (currentGameState !== GAME_STATES.FLYING) {
        return;
    }

    pauseStartedAt = performance.now();

    currentGameState = GAME_STATES.PAUSED;

    updateGameControls();
}


// Resume game.

function resumeGame() {

    if (currentGameState !== GAME_STATES.PAUSED) {
        return;
    }

    const now = performance.now();

    totalPausedDuration += now - pauseStartedAt;

    pauseStartedAt = null;

    // Reset the skyline clock so paused time is not included in its movement.
    lastSkylineUpdate = null;

    // Wait a full obstacle interval before spawning the next obstacle.
    lastObstacleTime = now;

    currentGameState = GAME_STATES.FLYING;

    updateGameControls();
}


// Return to main menu.

function returnToMainMenu() {

    score = 0;

    // Reset pigeon.
    player.x = Math.min(
        80,
        Math.max(0, canvas.width - player.width)
    );

    player.y = canvas.height / 2;

    player.velocityY = 0;

    // Clear game objects.
    obstacles.length = 0;
    fireworkParticles.length = 0;

    // Reset timing.
    pauseStartedAt = null;
    totalPausedDuration = 0;

    celebrationElapsed = 0;
    celebrationStartTime = null;

    lastFireworkUpdate = null;
    lastFireworkTime = 0;

    lastObstacleTime = 0;

    // Reset skyline for the next game.
    skylineOffset = 0;
    lastSkylineUpdate = null;

    currentGameState = GAME_STATES.START;

    currentScoreDisplay.hidden = true;

    startScreen.hidden = false;
    gameOverScreen.hidden = true;

    if (difficultySelect) {

        difficultySelect.value = selectedDifficulty;
    }

    updateGameControls();
}


// End game after collision.

function endGame() {

    currentGameState = GAME_STATES.GAME_OVER;

    updateBestScore();

    scoreDisplay.textContent = score;

    bestScoreDisplay.textContent = bestScore;

    currentScoreDisplay.hidden = true;

    gameOverScreen.hidden = false;

    pauseStartedAt = null;

    updateGameControls();
}


// 17. Resize & Event Listeners

function handleCanvasResize() {

    const previousHeight = canvas.height;

    resizeCanvas();

    const playerCenterRatio = previousHeight > 0
        ? (player.y + player.height / 2) / previousHeight
        : 0.5;

    player.y =
        playerCenterRatio * canvas.height -
        player.height / 2;

    if (currentGameState === GAME_STATES.CELEBRATION) {

        const progress = Math.min(
            celebrationElapsed / CELEBRATION_CONFIG.flightDuration,
            1
        );

        player.x =
            (canvas.width - player.width) * progress;

    } else {

        player.x = Math.max(
            0,
            Math.min(
                player.x,
                canvas.width - player.width
            )
        );
    }

    player.y = Math.max(
        0,
        Math.min(
            player.y,
            canvas.height - player.height
        )
    );

    if (currentGameState === GAME_STATES.CELEBRATION) {

        celebrationBaseY =
            canvas.height / 2 - player.height / 2;
    }

    // Recalculate the offset limit after the canvas size changes.
    if (
        duisburgSkyline.complete &&
        duisburgSkyline.naturalWidth > 0 &&
        duisburgSkyline.naturalHeight > 0
    ) {

        skylineOffset = Math.min(
            skylineOffset,
            getSkylineLayout().maxOffset
        );
    }

    // Avoid a large time step after resizing.
    lastSkylineUpdate = null;

    player.velocityY = 0;

    obstacles.length = 0;

    lastObstacleTime = performance.now();
}

window.addEventListener("resize", handleCanvasResize);


// Character selection.

document.querySelectorAll(".character").forEach(button => {

    button.addEventListener("click", () => {

        selectedSkin = Number(button.dataset.skin);

        document.querySelectorAll(".character").forEach(character => {

            character.classList.remove("selected");
        });

        button.classList.add("selected");
    });
});


// Difficulty selection.

if (difficultySelect) {

    difficultySelect.value = selectedDifficulty;

    difficultySelect.addEventListener("change", () => {

        if (DIFFICULTIES[difficultySelect.value]) {

            selectedDifficulty = difficultySelect.value;
        }
    });
}


// Start and restart buttons.

startButton.addEventListener("click", startGame);

restartButton.addEventListener("click", startGame);


// Pause and Escape buttons.

if (pauseButton) {

    pauseButton.addEventListener("click", pauseGame);
}

if (escapeButton) {

    escapeButton.addEventListener("click", pauseGame);
}

if (resumeButton) {

    resumeButton.addEventListener("click", resumeGame);
}

if (mainMenuButton) {

    mainMenuButton.addEventListener("click", returnToMainMenu);
}


// 18. Initialization

function loadImage(image) {

    return new Promise(resolve => {

        if (image.complete) {

            if (image.naturalWidth === 0) {

                console.warn(
                    "Failed to load image:",
                    image.src
                );
            }

            resolve();

            return;
        }

        image.addEventListener(
            "load",
            resolve,
            { once: true }
        );

        image.addEventListener(
            "error",
            () => {

                console.warn(
                    "Failed to load image:",
                    image.src
                );

                resolve();
            },
            { once: true }
        );
    });
}


async function loadAssets() {

    const images = [
        ...Object.values(spriteSheets),
        duisburgSkyline
    ];

    await Promise.all(
        images.map(image => loadImage(image))
    );
}


// Initialize game.

async function initializeGame() {

    try {

        setupCharacterPreviews();

        await loadAssets();

        resizeCanvas();

        console.info("[Skyline diagnostic active]", {
            version: SKYLINE_DEBUG_VERSION,
            script: [...document.scripts]
                .find(script => script.src.includes("game.js"))?.src,
            imageComplete: duisburgSkyline.complete,
            imageWidth: duisburgSkyline.naturalWidth,
            imageHeight: duisburgSkyline.naturalHeight,
            canvasWidth: canvas.width,
            canvasHeight: canvas.height
        });

        updateGameControls();

        requestAnimationFrame(gameLoop);

    } catch (error) {

        console.error(
            "Failed to initialize game:",
            error
        );
    }
}

initializeGame();