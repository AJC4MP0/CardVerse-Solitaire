//Game Configuration & Initialization
const config = {
    type: Phaser.AUTO,
    width: 800,
    height: 600,
    parent: 'game-container',
    transparent: true,
    scene: [MainMenuScene, ThemeScene, GameScene]
};

const game = new Phaser.Game(config);