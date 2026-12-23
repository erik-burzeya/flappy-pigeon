// RECOURCES:
// - JavaScript Guide: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide
// - Using images: https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Using_images
// - Basic usage of canvas: https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Basic_usage
// - JavaScript reference: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/index.html

// 1. DOM & Canvas Setup (See: Basic usage of canvas)
    
const canvas = document.getElementById("game"); // Selects a canvas-element (<canvas id="game"></canvas> in my HTML)
const ctx = canvas.getContext("2d"); // Creates the drawing context

    // Selects UI elements:
const startScreen = document.getElementById("start-screen");
const gameOverScreen = document.getElementById("game-over-screen");

const startButton = document.getElementById("start-button");
const restartButton = document.getElementById("restart-button");

const scoreDisplay = document.getElementById("final-score");
const bestScoreDisplay = document.getElementById("best-score");

    
// 2. Game Configuration

const GAME_CONFIG = {
    gravity: 0.4,
    flapStrength: -7,
    obstacleSpeed: 3,
    obstacleGap: 150,
    obstacleInterval: 1800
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
pigeonImages.pigeon1.src = "assets/sprites/pigeon-01.png";
pigeonImages.pigeon2.src = "assets/sprites/pigeon-02.png";

// 5. Canvas Configuration

    // Determine canvas size:
    function resizeCanvas() {
        canvas.width = canvas.clientWidth;      // get current width and set it
        canvas.height = canvas.clientHeight;    // get current height and set it
    }

    resizeCanvas(); // Call function once during initialization

    window.addEventListener("resize", resizeCanvas); // Call function whenever window is resized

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
        width: 60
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
        }
    }
}
// 10. Input Handling

// Required: Space bar, arrow keys, mouse click, touch

// Handle keyboard input:
function handleKeyboardInput(event) {
    if (event.code === "Space" || event.code === "ArrowUp") {
        event.preventDefault();

        if (currentGameState === GAME_STATES.FLYING) {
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

// 13. UI & Event Handling

// 14. Initialization