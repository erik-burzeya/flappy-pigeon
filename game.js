// RESOURCES:
// - JavaScript Guide: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide
// - Using images: https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Using_images
// - Basic usage of canvas: https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Basic_usage
// - JavaScript reference: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/index.html


// 1. DOM & Canvas Setup

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const currentScoreDisplay = document.getElementById("current-score");

const startScreen = document.getElementById("start-screen");
const gameOverScreen = document.getElementById("game-over-screen");

const startButton = document.getElementById("start-button");
const restartButton = document.getElementById("restart-button");

const scoreDisplay = document.getElementById("final-score");
const bestScoreDisplay = document.getElementById("best-score");


// 2. Game Configuration

const GAME_CONFIG = {
    gravity: 0.12,
    flapStrength: -3.8,
    obstacleSpeed: 2,
    obstacleGap: 180,
    obstacleInterval: 2000
};


// 3. Game State

const GAME_STATES = {
    START: "start",
    FLYING: "flying",
    GAME_OVER: "gameOver"
};

let currentGameState = GAME_STATES.START;

let score = 0;
let bestScore = Number(localStorage.getItem("flappyPigeonBest")) || 0;

let selectedSkin = 0;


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


// Animation Configuration

const ANIMATIONS = {
    carysaurusIdle: {
        image: spriteSheets.carysaurusIdle,
        frameCount: 12,
        frameDuration: 100
    },

    kangjungEat: {
        image: spriteSheets.kangjungEat,
        frameCount: 4,
        frameDuration: 150
    },

    kangjungFly: {
        image: spriteSheets.kangjungFly,
        frameCount: 7,
        frameDuration: 100
    }
};


// Determine the current animation frame

function getCurrentFrame(timestamp, animation) {
    return Math.floor(timestamp / animation.frameDuration)
        % animation.frameCount;
}


// 5. Canvas Configuration

function resizeCanvas() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;

    canvas.width = width;
    canvas.height = height;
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


// Draw one frame from a spritesheet

function drawSprite(context, animation, x, y, width, height, timestamp) {

    if (!animation.image.complete || animation.image.naturalWidth === 0) {
        return;
    }

    const frame = getCurrentFrame(timestamp, animation);

    context.drawImage(
        animation.image,

        frame * 32,
        0,
        32,
        32,

        x,
        y,
        width,
        height
    );
}


// Select the player's animation

function getPlayerAnimation() {

    if (selectedSkin === 0) {
        return ANIMATIONS.carysaurusIdle;
    }

    if (currentGameState === GAME_STATES.FLYING) {
        return ANIMATIONS.kangjungFly;
    }

    return ANIMATIONS.kangjungEat;
}


// Draw the player

function drawPlayer(timestamp) {

    const animation = getPlayerAnimation();

    drawSprite(
        ctx,
        animation,
        player.x,
        player.y,
        player.width,
        player.height,
        timestamp
    );
}


// 7. Obstacle Logic

const obstacles = [];

function createObstacle() {

    const minHeight = 40;
    const maxHeight = canvas.height - GAME_CONFIG.obstacleGap - 40;

    const topHeight = Math.random() * (maxHeight - minHeight) + minHeight;

    obstacles.push({
        x: canvas.width,
        topHeight: topHeight,
        width: 60,
        passed: false
    });
}


function updateObstacles() {

    for (let i = obstacles.length - 1; i >= 0; i--) {

        obstacles[i].x -= GAME_CONFIG.obstacleSpeed;

        if (obstacles[i].x + obstacles[i].width < 0) {
            obstacles.splice(i, 1);
        }
    }
}


// 8. Collision Detection

function checkCollision() {

    // Check screen boundaries

    if (player.y < 0 || player.y + player.height > canvas.height) {
        return true;
    }

    // Check obstacle collisions

    for (let i = 0; i < obstacles.length; i++) {

        const obstacle = obstacles[i];

        const horizontalCollision =
            player.x + player.width > obstacle.x &&
            player.x < obstacle.x + obstacle.width;

        const verticalCollision =
            player.y < obstacle.topHeight ||
            player.y + player.height > obstacle.topHeight + GAME_CONFIG.obstacleGap;

        if (horizontalCollision && verticalCollision) {
            return true;
        }
    }

    return false;
}


// 9. Scoring System

function updateScore() {

    for (let i = 0; i < obstacles.length; i++) {

        const obstacle = obstacles[i];

        if (!obstacle.passed && obstacle.x + obstacle.width < player.x) {

            score++;
            obstacle.passed = true;

            currentScoreDisplay.textContent = score;
        }
    }
}


// 10. Input Handling

// Keyboard input

function handleKeyboardInput(event) {

    if (event.code === "Space" || event.code === "ArrowUp") {

        event.preventDefault();

        if (!event.repeat && currentGameState === GAME_STATES.FLYING) {
            flapPlayer();
        }
    }
}

window.addEventListener("keydown", handleKeyboardInput);


// Mouse and touch input

function handlePointerInput() {

    if (currentGameState === GAME_STATES.FLYING) {
        flapPlayer();
    }
}

canvas.addEventListener("pointerdown", handlePointerInput);


// 11. Rendering

// Draw obstacles

function drawObstacles() {

    ctx.fillStyle = "#397D42";

    obstacles.forEach(obstacle => {

        // Upper obstacle

        ctx.fillRect(
            obstacle.x,
            0,
            obstacle.width,
            obstacle.topHeight
        );

        // Lower obstacle

        ctx.fillRect(
            obstacle.x,
            obstacle.topHeight + GAME_CONFIG.obstacleGap,
            obstacle.width,
            canvas.height - obstacle.topHeight - GAME_CONFIG.obstacleGap
        );
    });
}


// Prepare character preview canvases

function setupCharacterPreviews() {

    document.querySelectorAll(".character").forEach((button, index) => {

        let preview = button.querySelector(".character-preview");

        // Replace the existing image with a canvas if necessary

        if (!preview) {

            const oldImage = button.querySelector("img");

            preview = document.createElement("canvas");

            preview.className = "character-preview";
            preview.width = 32;
            preview.height = 32;

            if (oldImage) {
                preview.setAttribute("aria-label", oldImage.alt);
                oldImage.replaceWith(preview);
            } else {
                button.prepend(preview);
            }
        }

        // Preview dimensions

        preview.style.width = "76px";
        preview.style.height = "76px";
        preview.style.imageRendering = "pixelated";
    });
}


// Draw animated character previews

function renderCharacterPreviews(timestamp) {

    const preview1 = document.getElementById("preview-pigeon-1");
    const preview2 = document.getElementById("preview-pigeon-2");

    const characterButtons = document.querySelectorAll(".character");

    const previews = Array.from(characterButtons).map(button =>
        button.querySelector(".character-preview")
    );

    const preview1Context = previews[0]?.getContext("2d");
    const preview2Context = previews[1]?.getContext("2d");

    if (preview1Context) {

        preview1Context.clearRect(0, 0, 32, 32);

        drawSprite(
            preview1Context,
            ANIMATIONS.carysaurusIdle,
            0, 0, 32, 32,
            timestamp
        );
    }

    if (preview2Context) {

        preview2Context.clearRect(0, 0, 32, 32);

        drawSprite(
            preview2Context,
            ANIMATIONS.kangjungEat,
            0, 0, 32, 32,
            timestamp
        );
    }
}


// Render the game

function render(timestamp) {

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = "#87CEEB";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    drawObstacles();

    drawPlayer(timestamp);

    renderCharacterPreviews(timestamp);
}


// 12. Game Loop

let lastObstacleTime = 0;

function gameLoop(timestamp) {

    if (currentGameState === GAME_STATES.FLYING) {

        updatePlayer();
        updateObstacles();
        updateScore();

        // Create obstacles at regular intervals

        if (timestamp - lastObstacleTime > GAME_CONFIG.obstacleInterval) {

            createObstacle();
            lastObstacleTime = timestamp;
        }

        // Check for collisions

        if (checkCollision()) {
            endGame();
        }
    }

    render(timestamp);

    requestAnimationFrame(gameLoop);
}


// 13. UI & Event Handling

// Start or restart the game

function startGame() {

    score = 0;

    player.y = canvas.height / 2;
    player.velocityY = 0;

    obstacles.length = 0;

    lastObstacleTime = performance.now();

    startScreen.hidden = true;
    gameOverScreen.hidden = true;

    currentGameState = GAME_STATES.FLYING;

    currentScoreDisplay.textContent = score;
    currentScoreDisplay.hidden = false;
}


// Handle canvas resizing

function handleCanvasResize() {

    const previousWidth = canvas.width;
    const previousHeight = canvas.height;

    resizeCanvas();

    if (canvas.width === previousWidth && canvas.height === previousHeight) {
        return;
    }

    // Preserve player's relative vertical position

    const playerCenterRatio = previousHeight > 0
        ? (player.y + player.height / 2) / previousHeight
        : 0.5;

    player.y = playerCenterRatio * canvas.height - player.height / 2;

    // Keep player inside canvas

    player.x = Math.max(0, Math.min(player.x, canvas.width - player.width));
    player.y = Math.max(0, Math.min(player.y, canvas.height - player.height));

    player.velocityY = 0;

    // Reset obstacles and timer

    obstacles.length = 0;
    lastObstacleTime = performance.now();
}

window.addEventListener("resize", handleCanvasResize);


// Handle character selection

document.querySelectorAll(".character").forEach(button => {

    button.addEventListener("click", () => {

        selectedSkin = Number(button.dataset.skin);

        document.querySelectorAll(".character").forEach(character => {
            character.classList.remove("selected");
        });

        button.classList.add("selected");
    });
});


// End the current game

function endGame() {

    currentGameState = GAME_STATES.GAME_OVER;

    // Update best score

    if (score > bestScore) {

        bestScore = score;

        localStorage.setItem("flappyPigeonBest", bestScore);
    }

    // Update score displays

    scoreDisplay.textContent = score;
    bestScoreDisplay.textContent = bestScore;

    gameOverScreen.hidden = false;

    currentScoreDisplay.hidden = true;
}


// 14. Initialization

// Wait for all images to load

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


// Start and restart buttons

startButton.addEventListener("click", startGame);
restartButton.addEventListener("click", startGame);


// Initialize the game

async function initializeGame() {

    try {

        setupCharacterPreviews();

        await loadAssets();

        resizeCanvas();

        requestAnimationFrame(gameLoop);

    } catch (error) {

        console.error("Failed to load game assets:", error);
    }
}


// Start initialization

initializeGame();