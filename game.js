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

    // 


// 5. Player Logic

// 6. Obstacle Logic

// 7. Collision Detection

// 8. Scoring System

// 9. Input Handling

// 10. Rendering

// 11. Game Loop

// 12. UI & Event Handling

// 13. Initialization