class ThemeScene extends Phaser.Scene {
    constructor() {
        super('ThemeScene');
        }

    create() {
        const { width, height } = this.scale;

        //semi transparent background
        this.add.rectangle(width/2, height / 2, width, height, 0x000000, 0.6)
            .setDepth(-1); //make sure bg is in the back

        // 1. Title Header
        this.add.text(width / 2, 60, 'Select Theme', {
            fontFamily: 'Arial',
            fontSize: '36px',
            color: '#ffffff',
            fontStyle: 'bold'
        }).setOrigin(0.5);

        // 2. Close / Back Button [ X ] in top right
        const closeButton = this.add.text(width - 80, 60, '[ X ]', {
            fontFamily: 'Arial',
            fontSize: '24px',
            color: '#ffffff',
            fontStyle: 'bold'
        }).setOrigin(0.5).setInteractive();

        closeButton.on('pointerdown', () => {
            this.scene.start('MainMenuScene');
        });
 
        // 3. Get current theme from localStorage (default to 'classic')
        const currentTheme = localStorage.getItem('gameTheme') || 'classic';

        // Define theme options
        const themes = [
            { key: 'classic', name: 'Classic', ready: true },
            { key: 'fantasy', name: 'Fantasy', ready: true },
            { key: 'pirates', name: 'Pirates', ready: true }
        ];

        // Layout math for 3 card boxes
        const boxWidth = 260;
        const boxHeight = 340;
        const spacing = 250;
        const startX = (width / 2) - spacing;
        const yPos = height / 2 + 20;

        themes.forEach((theme, index) => {
            const xPos = startX + (index * spacing);
            const isSelected = currentTheme === theme.key;

            // Draw box background / container border
            const graphics = this.add.graphics();
            graphics.lineStyle(2, 0xffffff, 1);
            graphics.strokeRect(xPos - boxWidth / 2, yPos - boxHeight / 2, boxWidth, boxHeight);

            // Theme Name Header inside box
            this.add.text(xPos, yPos - 120, theme.name, {
                fontFamily: 'Arial',
                fontSize: '24px',
                color: theme.ready ? '#ffffff' : '#302f2f'
            }).setOrigin(0.5);

            // Divider line
            const line = this.add.graphics();
            line.lineStyle(1, 0xffffff, 1);
            line.lineBetween(xPos - 100, yPos - 90, xPos + 100, yPos - 90);

            // Face / Back labels
            //this.add.text(xPos - 60, yPos - 60, 'Face', { fontSize: '16px', color: '#ffffff' }).setOrigin(0.5);
            //this.add.text(xPos + 60, yPos - 60, 'Back', { fontSize: '16px', color: '#ffffff' }).setOrigin(0.5);

            // Action Button ([ Selected ] or [ Apply ] or [ coming soon ])
            let actionText = 'Apply';
            let actionColor = '#ffffff'

            if(!theme.ready) {
                actionText = 'Coming Soon';
                actionColor = '#666666';
            } else if (isSelected) {
                actionText = 'Selected';
                actionColor = '#88ff88';
            }

            const btn = this.add.text(xPos, yPos + 120, actionText, {
                fontFamily: 'Arial',
                fontSize: '20px',
                color: actionColor,
                fontStyle: 'bold'
            }).setOrigin(0.5).setInteractive();

            if (theme.ready && !isSelected) {
                btn.on('pointerover', () => btn.setStyle({ color: '#ffcc00' }));
                btn.on('pointerout', () => btn.setStyle({ color: '#ffffff' }));
                btn.on('pointerdown', () => {
                    // Save choice to localStorage
                    localStorage.setItem('gameTheme', theme.key);
                    // Refresh scene to update [ Selected ] indicators
                    this.scene.restart();
                });
            }

        }); //theme for each
        
    } //create
} //themescenes