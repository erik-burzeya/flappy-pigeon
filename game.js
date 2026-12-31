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
const homeButton = document.getElementById("home-button");
const resumeButton = document.getElementById("resume-button");
const mainMenuButton = document.getElementById("main-menu-button");

const scoreDisplay = document.getElementById("final-score");
const bestScoreDisplay = document.getElementById("best-score");
const difficultySelect = document.getElementById("difficulty-select");

// The game world stays fixed-size; CSS only changes how large it is shown.
const GAME_WIDTH = 450;
const GAME_HEIGHT = 800;


// 2. Game Configuration

const FIREWORK_CONFIG = {
    particleCount: 48,
    maxParticles: 192,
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

const DIFFICULTIES = {
    easy: {
        // Horizontal world speed is the pigeon's forward-flight speed.
        obstacleSpeed: 150, // Logical pixels per second.
        obstacleGap: 250,
        obstacleMinSpacing: 360,
        obstacleInterval: 2300,
        targetScore: 10,
        gravity: 420, // Logical pixels per second squared.
        flapStrength: -235, // Logical pixels per second.
        flightVariation: 0,
        flightVariationFrequency: 0
    },

    normal: {
        obstacleSpeed: 205,
        obstacleGap: 190,
        obstacleMinSpacing: 240,
        obstacleInterval: 2000,
        targetScore: 20,
        gravity: 500,
        flapStrength: -280,
        flightVariation: 45,
        flightVariationFrequency: 1.8
    },

    hard: {
        obstacleSpeed: 280,
        obstacleGap: 135,
        obstacleMinSpacing: 150,
        obstacleInterval: 1800,
        targetScore: 30,
        gravity: 600,
        flapStrength: -330,
        flightVariation: 90,
        flightVariationFrequency: 2.5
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
let flightElapsed = 0;
let lastFlightUpdate = null;

// Skyline scrolling.
let skylineOffset = 0;
let lastSkylineUpdate = null;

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
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 3);
    const backingWidth = Math.round(GAME_WIDTH * pixelRatio);
    const backingHeight = Math.round(GAME_HEIGHT * pixelRatio);

    if (canvas.width !== backingWidth || canvas.height !== backingHeight) {
        canvas.width = backingWidth;
        canvas.height = backingHeight;
    }

    // Keep all game drawing and physics in the same logical coordinates.
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
}

resizeCanvas();


// 6. Player Logic

const player = {
    x: 80,
    y: GAME_HEIGHT / 2,
    width: 48,
    height: 36,
    velocityY: 0
};

function updatePlayer(elapsed, deltaTime) {
    player.velocityY += (
        activeDifficulty.gravity +
        Math.sin(elapsed * activeDifficulty.flightVariationFrequency) *
            activeDifficulty.flightVariation
    ) * deltaTime;
    player.y += player.velocityY * deltaTime;
}

function flapPlayer() {
    player.velocityY = activeDifficulty.flapStrength;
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
        GAME_HEIGHT - activeDifficulty.obstacleGap - 40
    );

    const topHeight =
        Math.random() * (maxHeight - minHeight) + minHeight;

    obstacles.push({
        x: GAME_WIDTH,
        topHeight,
        width: 60,
        passed: false
    });
}

function updateObstacles(deltaTime) {

    for (let i = obstacles.length - 1; i >= 0; i--) {

        obstacles[i].x -= activeDifficulty.obstacleSpeed * deltaTime;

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
        player.y + player.height > GAME_HEIGHT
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

function handlePointerInput(event) {

    event.preventDefault();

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
        GAME_HEIGHT
    );

    sky.addColorStop(0, "#75cbe8");
    sky.addColorStop(0.68, "#b8e9f4");
    sky.addColorStop(1, "#e4f5ed");

    ctx.fillStyle = sky;

    ctx.fillRect(
        0,
        0,
        GAME_WIDTH,
        GAME_HEIGHT
    );

    // Sun.
    ctx.save();

    ctx.globalAlpha = 0.72;
    ctx.fillStyle = "#fff1b8";

    ctx.beginPath();

    ctx.arc(
        GAME_WIDTH - 42,
        48,
        19,
        0,
        Math.PI * 2
    );

    ctx.fill();

    ctx.restore();

    // Clouds.
    drawCloud(GAME_WIDTH * 0.12, GAME_HEIGHT * 0.22, 0.72);
    drawCloud(GAME_WIDTH * 0.67, GAME_HEIGHT * 0.37, 0.62);
    drawCloud(GAME_WIDTH * 0.22, GAME_HEIGHT * 0.67, 0.48);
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
            GAME_HEIGHT - lowerPipeY,
            false
        );
    });
}


// Duisburg background.

function getSkylineLayout() {

    const scale = GAME_HEIGHT / duisburgSkyline.naturalHeight;
    const width = duisburgSkyline.naturalWidth * scale;

    return {
        width,
        height: GAME_HEIGHT,
        maxOffset: Math.max(0, width - GAME_WIDTH)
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
        skylineOffset + activeDifficulty.obstacleSpeed * 0.4 * deltaTime,
        maxOffset
    );
}

function drawDuisburgBackground() {

    if (
        !duisburgSkyline.complete ||
        duisburgSkyline.naturalWidth === 0 ||
        duisburgSkyline.naturalHeight === 0
    ) {
        ctx.fillStyle = "#000000";
        ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
        return;
    }

    const layout = getSkylineLayout();

    // The offset is updated during FLYING and remains frozen in all other states.
    skylineOffset = Math.max(
        0,
        Math.min(skylineOffset, layout.maxOffset)
    );

    const imageX = -skylineOffset;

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

        const previewScale = Math.min(
            32 / animation.source.width,
            32 / animation.source.height
        );
        const previewWidth = animation.source.width * previewScale;
        const previewHeight = animation.source.height * previewScale;

        previewContext.clearRect(
            0,
            0,
            32,
            32
        );

        drawSprite(
            previewContext,
            animation,
            (32 - previewWidth) / 2,
            (32 - previewHeight) / 2,
            previewWidth,
            previewHeight,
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
        GAME_WIDTH,
        GAME_HEIGHT
    );

    // Celebration has its own rendering scene.
    if (currentGameState === GAME_STATES.CELEBRATION) {

        drawDuisburgBackground();

        drawFireworks();

        drawPlayer(animationTimestamp);

        drawCelebrationText();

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


// 13. Fireworks

function createFirework() {

    const availableParticles =
        FIREWORK_CONFIG.maxParticles - fireworkParticles.length;

    if (availableParticles <= 0) {
        return;
    }

    const particleCount = Math.min(
        FIREWORK_CONFIG.particleCount,
        availableParticles
    );

    // Random explosion position.
    const centerX =
        Math.random() * (GAME_WIDTH * 0.8) +
        GAME_WIDTH * 0.1;

    const centerY =
        Math.random() * (GAME_HEIGHT * 0.45) +
        GAME_HEIGHT * 0.1;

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
        i < particleCount;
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

    player.x = getCelebrationPlayerX();
    player.y = celebrationBaseY +
        Math.sin(
            celebrationElapsed * CELEBRATION_CONFIG.bobSpeed
        ) * CELEBRATION_CONFIG.verticalBob;

    player.velocityY = 0;
}

function getCelebrationPlayerX() {

    const endX = Math.max(0, GAME_WIDTH - player.width);
    const duration = CELEBRATION_CONFIG.flightDuration;

    if (celebrationElapsed <= duration || endX === 0) {
        return endX * Math.min(celebrationElapsed / duration, 1);
    }

    const speed = endX / duration;
    const cycleDistance =
        ((celebrationElapsed - duration) * speed) % GAME_WIDTH;

    // Re-enter from just outside the left edge after crossing the right edge.
    return -player.width + cycleDistance;
}


// Draw New Year text.

function drawCelebrationText() {

    const text = "HAPPY NEW YEAR 2027!";

    ctx.save();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    let fontSize = Math.min(
        36,
        GAME_WIDTH * 0.085
    );

    // Keep text inside the canvas.
    ctx.font = `bold ${fontSize}px Arial`;

    while (
        ctx.measureText(text).width > GAME_WIDTH * 0.9 &&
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
        GAME_WIDTH / 2,
        GAME_HEIGHT * 0.18
    );

    ctx.restore();
}


// Start celebration.

function startCelebration() {
    currentGameState = GAME_STATES.CELEBRATION;

    updateBestScore();

    currentScoreDisplay.hidden = true;

    gameOverScreen.hidden = true;

    // Remove all remaining obstacles.
    obstacles.length = 0;

    // Reset pigeon position.
    player.x = 0;

    celebrationBaseY =
        GAME_HEIGHT / 2 - player.height / 2;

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
let hasSpawnedObstacle = false;

function gameLoop(timestamp) {

    // Normal gameplay.
    if (currentGameState === GAME_STATES.FLYING) {

        // Scroll the skyline only during normal gameplay.
        updateSkyline(timestamp);

        const flightDeltaTime = lastFlightUpdate === null
            ? 0
            : Math.min(
                Math.max((timestamp - lastFlightUpdate) / 1000, 0),
                0.05
            );

        flightElapsed += flightDeltaTime;
        lastFlightUpdate = timestamp;

        updatePlayer(flightElapsed, flightDeltaTime);

        updateObstacles(flightDeltaTime);

        updateScore();

        if (checkCollision()) {

            endGame();

        } else {

            checkWinCondition();
        }

        // Keep the original first-obstacle delay. Later spawns use world-space
        // clearance so the minimum gap does not depend on frame rate or speed.
        const previousObstacle = obstacles[obstacles.length - 1];
        const hasMinimumClearance = !hasSpawnedObstacle || !previousObstacle ||
            previousObstacle.x + previousObstacle.width <=
                GAME_WIDTH - activeDifficulty.obstacleMinSpacing;
        const initialDelayElapsed = hasSpawnedObstacle ||
            timestamp - lastObstacleTime > activeDifficulty.obstacleInterval;

        if (
            currentGameState === GAME_STATES.FLYING &&
            initialDelayElapsed &&
            hasMinimumClearance
        ) {

            createObstacle();
            hasSpawnedObstacle = true;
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

    const isFlying = currentGameState === GAME_STATES.FLYING;
    const isCelebrating = currentGameState === GAME_STATES.CELEBRATION;

    if (gameControls) {
        gameControls.hidden = !isFlying && !isCelebrating;
    }

    if (pauseButton) {
        pauseButton.hidden = !isFlying;
    }

    if (escapeButton) {
        escapeButton.hidden = !isFlying;
    }

    if (homeButton) {
        homeButton.hidden = !isCelebrating;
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
        Math.max(0, GAME_WIDTH - player.width)
    );

    player.y = GAME_HEIGHT / 2;

    player.velocityY = 0;

    // Clear obstacles.
    obstacles.length = 0;
    hasSpawnedObstacle = false;

    // Clear fireworks.
    fireworkParticles.length = 0;

    // Reset celebration timing.
    celebrationElapsed = 0;
    celebrationStartTime = null;
    flightElapsed = 0;
    lastFlightUpdate = null;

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
    lastFlightUpdate = null;

    currentGameState = GAME_STATES.FLYING;

    updateGameControls();
}


// Return to main menu.

function returnToMainMenu() {

    score = 0;

    // Reset pigeon.
    player.x = Math.min(
        80,
        Math.max(0, GAME_WIDTH - player.width)
    );

    player.y = GAME_HEIGHT / 2;

    player.velocityY = 0;

    // Clear game objects.
    obstacles.length = 0;
    hasSpawnedObstacle = false;
    fireworkParticles.length = 0;

    // Reset timing.
    pauseStartedAt = null;
    totalPausedDuration = 0;

    celebrationElapsed = 0;
    celebrationStartTime = null;
    flightElapsed = 0;
    lastFlightUpdate = null;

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
    resizeCanvas();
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

if (homeButton) {

    homeButton.addEventListener("click", event => {
        event.preventDefault();
        event.stopPropagation();
        returnToMainMenu();
    });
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
