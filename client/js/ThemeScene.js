class ThemeScene extends Phaser.Scene {
    constructor() {
        super('ThemeScene');
        }
    }

    create() {
        const { width, height } = this.scale;

        // 1. Space background (instead of green)
        this.add.image(width / 2, height / 2, 'space-bg') 
            .setDisplaySize(width, height);

        // 2. Title Header
        this.add.text(width / 2, 60, 'Select Theme', {
            fontFamily: 'Arial',
            fontSize: '36px',
            color: '#ffffff',
            fontStyle: 'bold'
        }).setOrigin(0.5);

        // 3. Close / Back Button [ X ] in top right
        const closeButton = this.add.text(width - 80, 60, '[ X ]', {
            fontFamily: 'Arial',
            fontSize: '24px',
            color: '#ffffff',
            fontStyle: 'bold'
        }).setOrigin(0.5).setInteractive();

        closeButton.on('pointerdown', () => {
            this.scene.start('MainMenuScene');
        });

        // 4. Get current theme from localStorage (default to 'classic')
        const currentTheme = localStorage.getItem('gameTheme') || 'classic';

        // Define theme options
        const themes = [
            { key: 'classic', name: 'Classic' },
            { key: 'fantasy', name: 'Fantasy' },
            { key: 'pirates', name: 'Pirates' }
        ];

        // Layout math for 3 card boxes
        const boxWidth = 260;
        const boxHeight = 340;
        const startX = width / 2 - 320;
        const yPos = height / 2 + 20;

        themes.forEach((theme, index) => {
            const xPos = startX + index * 320;
            const isSelected = currentTheme === theme.key;

            // Draw box background / container border
            const graphics = this.add.graphics();
            graphics.lineStyle(2, 0xffffff, 1);
            graphics.strokeRect(xPos - boxWidth / 2, yPos - boxHeight / 2, boxWidth, boxHeight);

            // Theme Name Header inside box
            this.add.text(xPos, yPos - 120, theme.name, {
                fontFamily: 'Arial',
                fontSize: '24px',
                color: '#ffffff'
            }).setOrigin(0.5);

            // Divider line
            const line = this.add.graphics();
            line.lineStyle(1, 0xffffff, 1);
            line.lineBetween(xPos - 100, yPos - 90, xPos + 100, yPos - 90);

            // Face / Back labels
            this.add.text(xPos - 60, yPos - 60, 'Face', { fontSize: '16px', color: '#ffffff' }).setOrigin(0.5);
            this.add.text(xPos + 60, yPos - 60, 'Back', { fontSize: '16px', color: '#ffffff' }).setOrigin(0.5);

            // Action Button ([ Selected ] or [ Apply ])
            const actionText = isSelected ? '[ Selected ]' : '[ Apply ]';
            const actionColor = isSelected ? '#88ff88' : '#ffffff';

            const btn = this.add.text(xPos, yPos + 120, actionText, {
                fontFamily: 'Arial',
                fontSize: '20px',
                color: actionColor,
                fontStyle: 'bold'
            }).setOrigin(0.5).setInteractive();

            if (!isSelected) {
                btn.on('pointerover', () => btn.setStyle({ color: '#ffcc00' }));
                btn.on('pointerout', () => btn.setStyle({ color: '#ffffff' }));
                btn.on('pointerdown', () => {
                    // Save choice to localStorage
                    localStorage.setItem('gameTheme', theme.key);
                    // Refresh scene to update [ Selected ] indicators
                    this.scene.restart();
                });
            }
        });
    }