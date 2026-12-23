// RESOURCES:
// - JavaScript Guide: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide
// - Using images: https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Using_images
// - Basic usage of canvas: https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Basic_usage
// - JavaScript reference: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/index.html

// 1. DOM & Canvas Setup (See: Basic usage of canvas)
    
const canvas = document.getElementById("game"); // Selects a canvas-element (<canvas id="game"></canvas> in my HTML)
const ctx = canvas.getContext("2d"); // Creates the drawing context
const currentScoreDisplay = document.getElementById("current-score");

    // Selects UI elements:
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

const pigeonImages = {
    pigeon1: new Image(),
    pigeon2: new Image()
};

// Set image sources:
pigeonImages.pigeon1.src = "assets/sprites/pigeon-01.gif";
pigeonImages.pigeon2.src = "assets/sprites/pigeon-02.gif";

// 5. Canvas Configuration

// Determine canvas size:
function resizeCanvas() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;

    canvas.width = width;
    canvas.height = height;
}

resizeCanvas(); // Set initial canvas size

// 6. Player Logic

const player = {
    x: 80,
    y: canvas.height / 2,
    width: 48,
    height: 36,
    velocityY: 0
};

function updatePlayer() {
    player.velocityY += GAME_CONFIG.gravity; // Apply gravity; short for: player.velocityY = player.velocityY + GAME_CONFIG.gravity;
    player.y += player.velocityY;            // Update vertical position
}

function flapPlayer() {
    player.velocityY = GAME_CONFIG.flapStrength;    // Apply upward velocity
}

// 7. Obstacle Logic

const obstacles = [];               // Stores all active obstacles in an array (multiple obstacles)

function createObstacle() {         // Adding obstacles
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

function updateObstacles() {        // Update obstacle movement:
    for (let i = obstacles.length - 1; i >= 0; i--) {
        obstacles[i].x -= GAME_CONFIG.obstacleSpeed;

        if (obstacles[i].x + obstacles[i].width < 0) {
            obstacles.splice(i, 1);
        }
    }
}
// 8. Collision Detection

function checkCollision() {

    // Check screen boundaries:
    if (player.y < 0 || player.y + player.height > canvas.height) {
        return true;
    }
    // || is the logical OR operator
    

// Check obstacle collisions:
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

// Required: Space bar, arrow keys, mouse click, touch

// Handle keyboard input:
function handleKeyboardInput(event) {
    if (event.code === "Space" || event.code === "ArrowUp") {
        event.preventDefault();

        if (!event.repeat && currentGameState === GAME_STATES.FLYING) {
            flapPlayer();
        }
    }
}

// Listen for keyboard input:
window.addEventListener("keydown", handleKeyboardInput);


// Handle touch and mouse input:
function handlePointerInput() {
    if (currentGameState === GAME_STATES.FLYING) {
        flapPlayer();
    }
}

// Listen for pointer input:
canvas.addEventListener("pointerdown", handlePointerInput);

// 11. Rendering

// Draw obstacles:
function drawObstacles() {
    ctx.fillStyle = "#397D42";

    obstacles.forEach(obstacle => {

        // Draw upper obstacle:
        ctx.fillRect(
            obstacle.x,
            0,
            obstacle.width,
            obstacle.topHeight
        );

        // Draw lower obstacle:
            ctx.fillRect(
                obstacle.x,
                obstacle.topHeight + GAME_CONFIG.obstacleGap,
                obstacle.width,
                canvas.height - obstacle.topHeight - GAME_CONFIG.obstacleGap
            );
    });
}

// Render the game:
function render() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = "#87CEEB";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    drawObstacles();
    drawPlayer();
}

    
function drawPlayer() {
    // 1. Select the correct pigeon image
    const pigeon = selectedSkin === 0
        ? pigeonImages.pigeon1
        : pigeonImages.pigeon2;
    
        // 2. Draw the pigeon
    if (pigeon.complete && pigeon.naturalWidth > 0) {
        ctx.drawImage(pigeon, player.x, player.y, player.width, player.height);
    }
}

// 12. Game Loop

// Sequence
let lastObstacleTime = 0;

// Main game loop: Update, collision Detection, Render

function gameLoop(timestamp) {

    if (currentGameState === GAME_STATES.FLYING) {

        updatePlayer();
        updateObstacles();
        updateScore();

        // Create obstacles at regular intervals:
        if (timestamp - lastObstacleTime > GAME_CONFIG.obstacleInterval) {
            createObstacle();
            lastObstacleTime = timestamp;
        }

        // Check for collisions:
        if (checkCollision()) {
            endGame();
        }
    }

    render();

    requestAnimationFrame(gameLoop);
}

// 13. UI & Event Handling

// Start or restart the game:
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

// Handle canvas resizing:
function handleCanvasResize() {
    const previousWidth = canvas.width;
    const previousHeight = canvas.height;

    resizeCanvas();

    // Check whether canvas size changed:
    if (canvas.width === previousWidth && canvas.height === previousHeight) {
        return;
    }

    // Preserve player's relative vertical position:
    const playerCenterRatio = previousHeight > 0
        ? (player.y + player.height / 2) / previousHeight
        : 0.5;

    player.y = playerCenterRatio * canvas.height - player.height / 2;

    // Keep player inside canvas:
    player.x = Math.max(0, Math.min(player.x, canvas.width - player.width));
    player.y = Math.max(0, Math.min(player.y, canvas.height - player.height));

    player.velocityY = 0;

    // Reset obstacles and timer:
    obstacles.length = 0;
    lastObstacleTime = performance.now();
}

// Listen for window resizing:
window.addEventListener("resize", handleCanvasResize);

// Handle character selection:
document.querySelectorAll(".character").forEach(button => {

    button.addEventListener("click", () => {

        selectedSkin = Number(button.dataset.skin);

        document.querySelectorAll(".character").forEach(character => {
            character.classList.remove("selected");
        });

        button.classList.add("selected");
    });
});

// End the current game:
function endGame() {
    currentGameState = GAME_STATES.GAME_OVER;

    // Update best score:
    if (score > bestScore) {
        bestScore = score;
        localStorage.setItem("flappyPigeonBest", bestScore);
    }

    // Update score displays:
    scoreDisplay.textContent = score;
    bestScoreDisplay.textContent = bestScore;

    gameOverScreen.hidden = false;

    currentScoreDisplay.hidden = true;
}

// 14. Initialization

// Wait for all images to load:
function loadAssets() {
    const images = Object.values(pigeonImages);

    return Promise.all(
        images.map(image => {
            return new Promise((resolve, reject) => {

                if (image.complete) {
                    if (image.naturalWidth > 0) {
                        resolve();
                    } else {
                        reject(new Error("Image failed to load."));
                    }

                    return;
                }

                image.addEventListener("load", resolve, { once: true });
                image.addEventListener("error", reject, { once: true });
            });
        })
    );
}

// Start and restart buttons:
startButton.addEventListener("click", startGame);
restartButton.addEventListener("click", startGame);

// Initialize the game:
async function initializeGame() {

    try {
        await loadAssets();

        resizeCanvas();

        requestAnimationFrame(gameLoop);

    } catch (error) {
        console.error("Failed to load game assets:", error);
    }
}

// Start initialization:
initializeGame();