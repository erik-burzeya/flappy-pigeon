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

const DIFFICULTIES = {
    easy: {
        obstacleSpeed: 1.6,
        obstacleGap: 210,
        obstacleInterval: 2300
    },

    normal: {
        obstacleSpeed: 2,
        obstacleGap: 180,
        obstacleInterval: 2000
    },

    hard: {
        obstacleSpeed: 2.5,
        obstacleGap: 155,
        obstacleInterval: 1500
    }
};

let selectedDifficulty = "normal";
let activeDifficulty = DIFFICULTIES[selectedDifficulty];


// 3. Game State

const GAME_STATES = {
    START: "start",
    FLYING: "flying",
    PAUSED: "paused",
    GAME_OVER: "gameOver"
};

let currentGameState = GAME_STATES.START;

let score = 0;
let bestScore = Number(localStorage.getItem("flappyPigeonBest")) || 0;
let selectedSkin = 0;

// Freeze animation time while paused.
let pauseStartedAt = null;
let totalPausedDuration = 0;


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


// Every source frame is 32 x 32 pixels.
// Carysaurus has transparent margins, which are cropped.
// Kangjung's final fly frame is excluded because it creates
// a noticeable jump when the animation loops.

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
    if (currentGameState === GAME_STATES.PAUSED && pauseStartedAt !== null) {
        return pauseStartedAt - totalPausedDuration;
    }

    return timestamp - totalPausedDuration;
}

function getCurrentFrame(timestamp, animation) {
    const framePosition =
        Math.floor(timestamp / animation.frameDuration) % animation.frameCount;

    return animation.frameIndices
        ? animation.frameIndices[framePosition]
        : framePosition;
}

function drawSprite(context, animation, x, y, width, height, timestamp) {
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

    // Keep pixel-art edges sharp.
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
        currentGameState === GAME_STATES.PAUSED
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
    if (player.y < 0 || player.y + player.height > canvas.height) {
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
        if (!obstacle.passed && obstacle.x + obstacle.width < player.x) {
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

    if (event.code === "Space" || event.code === "ArrowUp") {
        event.preventDefault();

        if (!event.repeat && currentGameState === GAME_STATES.FLYING) {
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
    ctx.arc(x + 15 * scale, y - 7 * scale, 17 * scale, 0, Math.PI * 2);
    ctx.arc(x + 34 * scale, y, 13 * scale, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

function drawBackground() {
    const sky = ctx.createLinearGradient(0, 0, 0, canvas.height);

    sky.addColorStop(0, "#75cbe8");
    sky.addColorStop(0.68, "#b8e9f4");
    sky.addColorStop(1, "#e4f5ed");

    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Sun.
    ctx.save();

    ctx.globalAlpha = 0.72;
    ctx.fillStyle = "#fff1b8";

    ctx.beginPath();
    ctx.arc(canvas.width - 42, 48, 19, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Clouds.
    drawCloud(canvas.width * 0.12, canvas.height * 0.22, 0.72);
    drawCloud(canvas.width * 0.67, canvas.height * 0.37, 0.62);
    drawCloud(canvas.width * 0.22, canvas.height * 0.67, 0.48);
}


// Draw a single pipe segment.

function drawPipeSegment(x, y, width, height, capAtBottom) {
    if (height <= 0) {
        return;
    }

    const capHeight = Math.min(20, height);
    const bodyY = capAtBottom ? y : y + capHeight;
    const bodyHeight = Math.max(0, height - capHeight);

    if (bodyHeight > 0) {
        const bodyGradient = ctx.createLinearGradient(x, 0, x + width, 0);

        bodyGradient.addColorStop(0, "#176c43");
        bodyGradient.addColorStop(0.18, "#45b96a");
        bodyGradient.addColorStop(0.52, "#83dc8b");
        bodyGradient.addColorStop(0.82, "#36a75d");
        bodyGradient.addColorStop(1, "#145d3b");

        ctx.fillStyle = bodyGradient;
        ctx.fillRect(x, bodyY, width, bodyHeight);

        // Highlights.
        ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
        ctx.fillRect(x + 7, bodyY + 2, 4, Math.max(0, bodyHeight - 4));

        // Shadows.
        ctx.fillStyle = "rgba(0, 0, 0, 0.13)";
        ctx.fillRect(x + width - 8, bodyY + 2, 5, Math.max(0, bodyHeight - 4));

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
    const capY = capAtBottom ? y + height - capHeight : y;

    const capGradient = ctx.createLinearGradient(x, 0, x + width, 0);

    capGradient.addColorStop(0, "#1c7547");
    capGradient.addColorStop(0.2, "#55c875");
    capGradient.addColorStop(0.55, "#9be99b");
    capGradient.addColorStop(0.85, "#3eb366");
    capGradient.addColorStop(1, "#17633e");

    ctx.fillStyle = capGradient;
    ctx.fillRect(x, capY, width, capHeight);

    ctx.strokeStyle = "#124f34";
    ctx.lineWidth = 3;

    ctx.strokeRect(
        x + 1.5,
        capY + 1.5,
        width - 3,
        capHeight - 3
    );

    ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
    ctx.fillRect(x + 6, capY + 4, width - 12, 3);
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


// Character previews.

function setupCharacterPreviews() {
    document.querySelectorAll(".character").forEach(button => {
        let preview = button.querySelector("canvas.character-preview");

        if (!preview) {
            const oldImage = button.querySelector("img");

            preview = document.createElement("canvas");
            preview.className = "character-preview";
            preview.setAttribute("aria-hidden", "true");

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

        previewContext.clearRect(0, 0, 32, 32);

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

function render(timestamp) {
    const animationTimestamp = getAnimationTimestamp(timestamp);

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    drawBackground();
    drawObstacles();
    drawPlayer(animationTimestamp);

    if (!startScreen.hidden) {
        renderCharacterPreviews(animationTimestamp);
    }
}


// 13. Game Loop

let lastObstacleTime = 0;

function gameLoop(timestamp) {
    if (currentGameState === GAME_STATES.FLYING) {
        updatePlayer();
        updateObstacles();
        updateScore();

        // Spawn obstacles according to the selected difficulty.
        if (
            timestamp - lastObstacleTime >
            activeDifficulty.obstacleInterval
        ) {
            createObstacle();
            lastObstacleTime = timestamp;
        }

        if (checkCollision()) {
            endGame();
        }
    }

    // Rendering continues during pause, but gameplay does not.
    render(timestamp);

    requestAnimationFrame(gameLoop);
}


// 14. Game State & UI Controls

function updateGameControls() {
    if (gameControls) {
        gameControls.hidden = currentGameState !== GAME_STATES.FLYING;
    }

    if (pauseScreen) {
        pauseScreen.hidden = currentGameState !== GAME_STATES.PAUSED;
    }
}

function startGame() {
    selectedDifficulty = difficultySelect?.value || selectedDifficulty;

    if (!DIFFICULTIES[selectedDifficulty]) {
        selectedDifficulty = "normal";
    }

    activeDifficulty = DIFFICULTIES[selectedDifficulty];

    score = 0;

    player.y = canvas.height / 2;
    player.velocityY = 0;

    obstacles.length = 0;

    pauseStartedAt = null;
    totalPausedDuration = 0;
    lastObstacleTime = performance.now();

    startScreen.hidden = true;
    gameOverScreen.hidden = true;

    currentScoreDisplay.textContent = score;
    currentScoreDisplay.hidden = false;

    currentGameState = GAME_STATES.FLYING;

    updateGameControls();
}

function pauseGame() {
    if (currentGameState !== GAME_STATES.FLYING) {
        return;
    }

    pauseStartedAt = performance.now();

    currentGameState = GAME_STATES.PAUSED;

    updateGameControls();
}

function resumeGame() {
    if (currentGameState !== GAME_STATES.PAUSED) {
        return;
    }

    const now = performance.now();

    totalPausedDuration += now - pauseStartedAt;
    pauseStartedAt = null;

    // Wait a full obstacle interval before spawning the next obstacle.
    lastObstacleTime = now;

    currentGameState = GAME_STATES.FLYING;

    updateGameControls();
}


// Reset the current run only after selecting Main Menu.
// The high score, selected pigeon and selected difficulty remain unchanged.

function returnToMainMenu() {
    score = 0;

    player.y = canvas.height / 2;
    player.velocityY = 0;

    obstacles.length = 0;

    pauseStartedAt = null;
    totalPausedDuration = 0;
    lastObstacleTime = 0;

    currentGameState = GAME_STATES.START;

    currentScoreDisplay.hidden = true;

    startScreen.hidden = false;
    gameOverScreen.hidden = true;

    if (difficultySelect) {
        difficultySelect.value = selectedDifficulty;
    }

    updateGameControls();
}


function endGame() {
    currentGameState = GAME_STATES.GAME_OVER;

    if (score > bestScore) {
        bestScore = score;

        localStorage.setItem("flappyPigeonBest", bestScore);
    }

    scoreDisplay.textContent = score;
    bestScoreDisplay.textContent = bestScore;

    currentScoreDisplay.hidden = true;
    gameOverScreen.hidden = false;

    pauseStartedAt = null;

    updateGameControls();
}


// 15. Resize & Event Listeners

function handleCanvasResize() {
    const previousHeight = canvas.height;

    resizeCanvas();

    const playerCenterRatio = previousHeight > 0
        ? (player.y + player.height / 2) / previousHeight
        : 0.5;

    player.y =
        playerCenterRatio * canvas.height - player.height / 2;

    player.x = Math.max(
        0,
        Math.min(player.x, canvas.width - player.width)
    );

    player.y = Math.max(
        0,
        Math.min(player.y, canvas.height - player.height)
    );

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


// 16. Initialization

function loadAssets() {
    const images = Object.values(spriteSheets);

    return Promise.all(
        images.map(image => {
            return new Promise((resolve, reject) => {
                if (image.complete) {
                    if (image.naturalWidth > 0) {
                        resolve();
                    } else {
                        reject(new Error("Image failed to load: " + image.src));
                    }

                    return;
                }

                image.addEventListener("load", resolve, { once: true });

                image.addEventListener("error", () => {
                    reject(new Error("Image failed to load: " + image.src));
                }, { once: true });
            });
        })
    );
}

async function initializeGame() {
    try {
        setupCharacterPreviews();

        await loadAssets();

        resizeCanvas();
        updateGameControls();

        requestAnimationFrame(gameLoop);

    } catch (error) {
        console.error("Failed to load game assets:", error);
    }
}

initializeGame();