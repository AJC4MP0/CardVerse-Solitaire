class GameScene extends Phaser.Scene {
    constructor() {
        super({ key: 'GameScene' });
    }

    preload() {
        //ADDCARDS: SPRITESHEET
        //standard
        this.load.spritesheet('cards', '../images/cards.png', {
            frameWidth: 79, 
            frameHeight: 123,
            margin: 0, 
            spacing: 0
        });
    
        this.load.image('standardbg','../images/standardbg.png');

        //pirates
        this.load.spritesheet('pcard', '../images/piratecards.png', {
            frameWidth:310,
            frameHeight: 434,
            margin: 0,
            spacing: 4
        });
        this.load.image('piratebg', '../images/piratebg.png');

        //fantasy

        /*this.load.spritesheet('fcard', '../images/fcard.png', {
            frameWidth: 110,
            frameHeight: 194,
            margin: 9,
            spacing: 8
        });
        */
       this.load.spritesheet('fcard', '../images/fantasycard.png', {
            frameWidth: 309,
            frameHeight: 433,
            margin: 0,
            spacing: 4
        });
        this.load.image('fantasybg', '../images/fantasybg.png');

    
    }

    /**
     * Initializes game objects, UI controls, deck state, input event listeners, 
     * and renders the initial board layout.
    */
    create() {
        const { width, height} = this.scale;

        /*test
        const fcardSource = this.textures.get('fcard').source[0];
        const fcardMargin = 9;
        const fcardSpacing = 8;
        const computedFrameWidth = Math.floor((fcardSource.width - fcardMargin - (12 * fcardSpacing)) / 13);
        console.log('fcard size:', fcardSource.width, fcardSource.height, 'frameWidth:', computedFrameWidth);
        test */

        //gamescene reads 'gameTheme' from local storage
        const activeTheme = localStorage.getItem('gameTheme') || 'classic';
        const isPirates = activeTheme === 'pirates';
        const isFantasy = activeTheme === 'fantasy';

        //cards
        this.cardSheetKey = isFantasy ? 'fcard' : (isPirates ? 'pcard' : 'cards');
        //background
        const bgKey = isFantasy ? 'fantasybg' : (isPirates ? 'piratebg' : 'standardbg');

        if (this.textures.exists(bgKey)) {
            this.add.image(width / 2, height / 2, bgKey)
                .setDisplaySize(width, height)
                .setDepth(-1);
        }

        // Top left Main Menu Button
        this.menuBtn = this.add.text(40, 30, ' ◀ Main Menu ', {
            fontFamily: 'Oswald, sans-serif',
            fontSize: '16px',
            color: '#ffffff',
            backgroundColor: 'rgba(0, 0, 0, 0.45)',
            padding: { x: 6, y: 4 }
        }).setInteractive({ useHandCursor: true })
        .setDepth(10);
        

        this.menuBtn.on('pointerout', () => this.menuBtn.setColor('#ffffff'));
        this.menuBtn.on('pointerdown', () => {
            // test: this.showVictoryScreen();
            this.scene.start("MainMenuScene");
        });

        //Initalize and shuffle deck
        const deck = new Deck();
        deck.shuffle();

        //Create the 7 layout slots
        this.layoutPiles = [];
        const layoutStartX = 180;
        const layoutSpacing = 75;
        const startY = 240;

        for (let i = 0; i < 7; i++) {
            const pile = new Pile('layout');
            for (let j = 0; j <= i; j++) {
                const card = deck.dealCard();

                //if this card is the top most card, flip
                if (j == i) {
                    card.flip();
                }

                pile.addCard(card);
            }

            this.layoutPiles.push(pile);
        }

        // ------------ FOUNDATION PILES ------------
        //Create 4 foundation piles
        this.foundationPiles = [];
        const foundStartX = 405;
        const foundStartY = 150;
        const foundSpacing = 75;

        for(let i = 0; i < 4; i++) {
            const pile = new Pile('foundation');
            const x = foundStartX + (i * foundSpacing);

            // drop zone for foundation slot
            const dropZone = this.add.zone(x, foundStartY, 65, 95)
                .setRectangleDropZone(65, 95)
                .setOrigin(0.5);

            dropZone.pileReference = pile;
            dropZone.isFoundation = true;

            this.foundationPiles.push(pile);
        }

        //renders cards on screen
        this.renderLayout(layoutStartX, startY, layoutSpacing);

        // ------------ STOCK / WASTE PILES ------------

        // Initialize Stock and Waste piles
        this.stockPile = new Pile('stock');
        this.wastePile = new Pile('waste');

        // All remaining cards into stock pile, faced down
        while (deck.cards.length > 0) {
            const card =  deck.dealCard();
            this.stockPile.addCard(card);
        }

        // Stock Pile Click Interaction (Draws card or recycles waste)
        const stockX = 180;
        const stockY = 150;
        const cardWidth = 65;
        const cardHeight = 95;

        //ADDCARDS: STOCK_PILE_BACKGROUND
        const stockBg = this.add.rectangle(stockX, stockY, cardWidth, cardHeight, 0xd9534f)
            .setStrokeStyle(1, 0x333333)
            .setOrigin(0.5)
            .setInteractive({ useHandCursor: true });

        stockBg.on('pointerdown', () => {
            this.saveUndoSnapshot();

            if (this.stockPile.cards.length > 0) {
                // Draw card from stock to waste
                const card = this.stockPile.cards.pop();
                card.faceUp = true;
                this.wastePile.addCard(card);
            } else {
                // Recycle waste pile back into stock pile
                while (this.wastePile.cards.length > 0) {
                    const card = this.wastePile.cards.pop();
                    card.faceUp = false;
                    this.stockPile.addCard(card);
                }
                this.addScore(-50);
            }
            this.refreshBoard();
            this.checkWinCondition();
            this.checkLossCondition();
        });

                // ------------- DRAG HANDLER -------------
        //Brings the dragged card container to the front
        this.input.on('dragstart', (pointer, gameObject) => {
            const sourcePile = gameObject.sourcePile;

            //If card is from layout, use card index, HOWEVER, if from waste/stock, it is just the top card (index 0)
            const startIndex = (gameObject.cardIndex !== undefined) ? gameObject.cardIndex : sourcePile.cards.length - 1;

            //Slice current card and all cards stacked on top of it into a sub-stack
            //Slice: slice/extract from an array/string to bring into a new array or string, without altering the original one.
            gameObject.draggedCards = sourcePile.cards.slice(startIndex);
            gameObject.startIndex = startIndex;

            //save reference so refresh doesn't destroy card during drag
            this.draggedGameObject = gameObject;

            //Bring dragged card to very top layer so it floats above the others
            this.children.bringToTop(gameObject);
            gameObject.alpha = 0.85; // adds transparency when dragging
        });

        // Smoothly updates card container position with the mouse cursor
        this.input.on('drag', (pointer, gameObject, dragX, dragY) => {
            //Move the container smoothly with the cursor
            gameObject.x = dragX;
            gameObject.y = dragY;
        });

        //Restores full opacity and snaps back if dropped outside valid zones
        this.input.on('dragend', (pointer, gameObject, dropped) => {
            gameObject.alpha = 1.0
            gameObject.setDepth(0); // resets card's layer depth when pressed

            //Once drag is finished, clear old container
            this.draggedGameObject = null;
            
            //When dropped without valid drop zone, goes back to home
            if(!dropped) {
                gameObject.x = gameObject.originalX;
                gameObject.y = gameObject.originalY;
            }
        });

        // ------------- DROP HANDLER -------------
        this.input.on('drop', (pointer, gameObject, dropZone) => {
            const draggedCards = gameObject.draggedCards;
            const primaryCard = draggedCards[0]; // top card of sub-stack
            const targetPile = dropZone.pileReference;
            const sourcePile = gameObject.sourcePile;

            let isValid = false;

            if (dropZone.isFoundation){
                //Foundation can only take 1 card at a time
                isValid = (draggedCards.length === 1 && this.isValidFoundationMove(primaryCard, targetPile));
            } else {
                //check layout rules (different pile, alt colors, descending rank)
                isValid = (sourcePile !== targetPile && this.isValidLayoutMove(primaryCard, targetPile));
            }

            if (isValid) { 
                this.saveUndoSnapshot();

                //Slice/remove card stack from source pile permanetly
                sourcePile.cards.splice(gameObject.startIndex, gameObject.draggedCards.length);

                console.log(`Valid move: Dropped ${primaryCard.value} of ${primaryCard.suit}`);

                 //add card stack to the target pile
                draggedCards.forEach(card => targetPile.addCard(card));
                
                //Adding score
                if(dropZone.isFoundation) {
                    this.addScore(10);
                } else if (sourcePile.type === 'waste') {
                    this.addScore(5);
                } else if (sourcePile.type === 'foundation') {
                    this.addScore(-15);
                }

                //If source was a layout pile, auto flip the new top card face-up
                if (sourcePile.type === 'layout' && sourcePile.cards.length > 0) {
                    const newTopCard = sourcePile.cards[sourcePile.cards.length - 1];
                    if(!newTopCard.faceUp) {
                        newTopCard.flip();
                    }
                }

                this.draggedGameObject = null;
                //clear old visuals and re render board with updated version
                this.refreshBoard();
                //Check if the 4 piles has 13 cards each to win
                this.checkWinCondition();
                //check if you lost
                this.checkLossCondition();
            } else {
                //invalid move
                gameObject.x = gameObject.originalX;
                gameObject.y = gameObject.originalY;
            }
        });


        /*---------------- SAVE & RESUME GAME -------------*/ 
        this.saveBtn = this.add.text(width - 200, 30, ' Save Game ', {
            fontFamily: 'Oswald, sans-serif',
            fontSize: '15px',
            color: '#ffffff',
            backgroundColor: 'rgba(0, 0, 0, 0.45)',
            padding: { x: 6, y: 4 }
        })
        .setInteractive({userHandCursor: true})
        .setDepth(10);
        this.saveBtn.on('pointerdown', () => this.saveGameToServer());

        this.loadBtn = this.add.text(width - 95, 30, ' Resume ', {
            fontFamily: 'Oswald, sans-serif',
            fontSize: '15px',
            color: '#ffffff',
            backgroundColor: 'rgba(0, 0, 0, 0.45)',
            padding: { x: 6, y: 4 }
        })
        .setInteractive({ useHandCursor: true })
        .setDepth(10);
        this.loadBtn.on('pointerdown', () => this.loadGameFromServer());

        /*---------------- TIME AND SCORE -------------*/ 
        this.score = 0;
        this.elapsedSeconds = 0;
        this.timerAccumulator = 0;
        this.timerPaused = false;
        this.isWon = false;
        this.isLost = false;
        this.undoStack = [];

        //Displays current score 
        this.scoreText = this.add.text(170, 30, 'Score: 00000', {
            fontFamily: 'Oswald, sans-serif',
            fontSize: '16px',
            color: '#ffffff',
            backgroundColor: 'rgba(0, 0, 0, 0.45)',
            padding: { x: 6, y: 4 }
        }).setDepth(10);

        //Displays elapsed game time MM:SS
        this.timeText = this.add.text(300, 30, 'Time: 00:00', {
            fontFamily: 'Oswald, sans-serif',
            fontSize: '16px',
            color: '#ffffff',
            backgroundColor: 'rgba(0, 0, 0, 0.45)',
            padding: { x: 6, y: 4 }
        }).setDepth(10);

        //Create Undo button in the bottom-left corner
        this.undoBtn = this.add.text(40, height - 45, ' ⟲ Undo ', {
            fontFamily: 'Oswald, sans-serif',
            fontSize: '16px',
            color: '#ffffff',
            backgroundColor: 'rgba(0, 0, 0, 0.45)',
            padding: { x: 8, y: 4 }
        }).setInteractive({ useHandCursor: true })
          .setDepth(10);

        //trigger board rollback when undo is clicked
        this.undoBtn.on('pointerdown', () => this.undoLastMove());

        /*---------------- DEMO BUTTONS -------------*/ 
        this.demoLossBtn = this.add.text(width - 105, height - 45, ' Loss ', {
            fontFamily: 'Oswald, sans-serif',
            fontSize: '15px',
            color: '#ffffff',
            backgroundColor: 'rgba(217, 83, 79, 0.75)',
            padding: { x: 8, y: 4 }
        })
        .setOrigin(1, 0)
        .setInteractive({ useHandCursor: true })
        .setDepth(10);

        this.demoLossBtn.on('pointerdown', () => {
            if (this.isWon || this.isLost) return;
            this.timerPaused = true;
            this.showLosingScreen();
        });

        this.demoWinBtn = this.add.text(width - 40, height - 45, ' Win ', {
            fontFamily: 'Oswald, sans-serif',
            fontSize: '15px',
            color: '#ffffff',
            backgroundColor: 'rgba(72, 202, 228, 0.75)',
            padding: { x: 8, y: 4 }
        })
        .setOrigin(1, 0)
        .setInteractive({ useHandCursor: true })
        .setDepth(10);

        this.demoWinBtn.on('pointerdown', () => {
            if (this.isWon || this.isLost) return;
            this.isWon = true;
            this.timerPaused = true;
            this.showVictoryScreen();
        });

        this.refreshBoard();
        this.checkWinCondition();
        this.checkLossCondition();
    } // create 

    /*
     * Renders the 7 layout columns, drop zones, and individual card graphics/containers.
     */
    renderLayout(startX, startY, spacing) {
        const cardWidth = 65;
        const cardHeight = 95;
        //How far a card is from the next
        const verticalSpacing = 30;

        this.layoutPiles.forEach((pile, colIndex) => {
            const x = startX + (colIndex * spacing);

            //Active drop zone
            const zoneHeight = cardHeight + (Math.max(0, pile.cards.length - 1) * verticalSpacing);
            const dropZone = this.add.zone(x, startY + (zoneHeight / 2) - (cardHeight / 2), cardWidth, zoneHeight)
                .setRectangleDropZone(cardWidth, zoneHeight)
                .setOrigin(0.5);
            
            //Pile reference to the drop zone
            dropZone.pileReference = pile;
            
            //ADDCARDS: Layout slot outline
            //Draw empty layout slot outline
            this.add.rectangle(x, startY, cardWidth, cardHeight, 0xffffff)
                .setStrokeStyle(1, 0x333333, 0.3)
                .setOrigin(0.5);

            pile.cards.forEach((card, cardIndex) => {
                const y = startY + (cardIndex * verticalSpacing);

                if(card.faceUp) {
                    //ADDCARDS: Layout Face up Sprite
                    const frameIndex = this.getCardFrame(card);
                    const cardSprite = this.add.sprite(0, 0, this.cardSheetKey, frameIndex)
                        .setDisplaySize(cardWidth, cardHeight)
                        .setOrigin(0.5);
                    
                    //ADDCARDS: Layout draggable container
                    //Card container for dragging
                    const cardContainer = this.add.container(x, y, [cardSprite])
                        .setSize(cardWidth, cardHeight)
                        .setInteractive({ useHandCursor: true});

                    // references for what card/pile the card belongs to
                    cardContainer.cardData = card;
                    cardContainer.cardIndex = cardIndex;
                    cardContainer.sourcePile = pile;
                    cardContainer.originalX = x;
                    cardContainer.originalY = y;
                    
                //Phaser drag input
                    this.input.setDraggable(cardContainer);
                } else {
                    //ADDCARDS: Layout Face down Sprite
                    const backFrame = (this.cardSheetKey === 'pcard' || this.cardSheetKey === 'fcard') ? 52 : 55;
                    this.add.sprite(x , y, this.cardSheetKey, backFrame)
                    .setDisplaySize(cardWidth, cardHeight)
                    .setOrigin(0.5);
                }
            });
        });

    } // render method

    /*
    * Clears temp board sprites/slots while keeping UI controls
    */
    refreshBoard() {
        this.children.list
            .filter(child => (child.type === 'Container' || child.type === 'Rectangle' || child.type === 'Text' 
                    || child.type === 'Zone' || child.type === 'Sprite') 
                    && child !== this.draggedGameObject
                    && child !== this.menuBtn
                    && child !== this.saveBtn
                    && child !== this.loadBtn
                    && child !== this.scoreText
                    && child !== this.timeText
                    && child !== this.undoBtn
                    && child !== this.demoWinBtn
                    && child !== this.demoLossBtn)
            .forEach(child => child.destroy());

        // Re-render layout columns and drop zones
        this.renderLayout(60, 240, 90);

        // ----------- Render Stock Pile ----------- 
        const cardWidth = 65;
        const cardHeight = 95;
        const topRowY = 130;

        //ADDCARDS: REFRESH_STOCK_BACKGROUND
        const stockX = 60;
        const stockBg = this.add.rectangle(stockX, topRowY, cardWidth, cardHeight, 0xd9534f)
            .setStrokeStyle(1, 0x333333)
            .setOrigin(0.5)
            .setInteractive({ useHandCursor: true });

        stockBg.on('pointerdown', () => {
            if (this.stockPile.cards.length === 0 && this.wastePile.cards.length === 0) return;
            this.saveUndoSnapshot();

            if (this.stockPile.cards.length > 0) {
                const card = this.stockPile.cards.pop();
                card.faceUp = true;
                this.wastePile.addCard(card);
            } else {
                while (this.wastePile.cards.length > 0) {
                    const card = this.wastePile.cards.pop();
                    card.faceUp = false;
                    this.stockPile.addCard(card);
                }
                this.addScore(-50);
            }
            this.refreshBoard();
            this.checkWinCondition();
            this.checkLossCondition();
        });

        this.add.text(stockX, topRowY, `STOCK\n(${this.stockPile.cards.length})`, {
            fontFamily: 'Oswald, Arial, sans-serif',
            fontSize: '12px',
            color: '#ffffff',
            align: 'center'
        }).setOrigin(0.5);

        // ----------- Render Waste Pile ----------- 
        const wasteX = 145;

        //ADDCARDS: Refresh waste slot outline
        this.add.rectangle(wasteX, topRowY, cardWidth, cardHeight)
            .setStrokeStyle(1, 0xffffff, 0.4)
            .setOrigin(0.5);

        if (this.wastePile.cards.length > 0) {
            const topWasteCard = this.wastePile.cards[this.wastePile.cards.length - 1];
            const frameIndex = this.getCardFrame(topWasteCard);
            
            //ADDCARDS: Refresh waste card sprite
            const cardSprite = this.add.sprite(0, 0, this.cardSheetKey, frameIndex)
                .setDisplaySize(cardWidth, cardHeight)
                .setOrigin(0.5);
            
            //ADDCARDS: Refresh waste draggable container
            const cardContainer = this.add.container(wasteX, topRowY, [cardSprite])
                .setSize(cardWidth, cardHeight)
                .setInteractive({ useHandCursor: true });
            
            cardContainer.cardData = topWasteCard;
            cardContainer.sourcePile = this.wastePile;
            cardContainer.originalX = wasteX;
            cardContainer.originalY = topRowY;

            this.input.setDraggable(cardContainer);
        }

        // Re-render foundation piles
        const foundStartX = 320;
        const foundSpacing = 85;

        this.foundationPiles.forEach((pile, i) => {
            const x = foundStartX + (i * foundSpacing);

            // 1. Drop zone for foundation slot
            const dropZone = this.add.zone(x, topRowY, 65, 95)
                .setRectangleDropZone(65, 95)
                .setOrigin(0.5);

            dropZone.pileReference = pile;
            dropZone.isFoundation = true;

            //ADDCARDS: Refresh foundation slot outline
            // 2. Draw placeholder outline for foundation slot
            this.add.rectangle(x, topRowY, 65, 95)
                .setStrokeStyle(1, 0xffffff, 0.4)
                .setOrigin(0.5);

             //ADDCARDS: Refresh foundation top card sprite
            // 3. Draw top card of foundation if any exist
            if (pile.cards.length > 0) {
                const topCard = pile.cards[pile.cards.length - 1];
                const frameIndex = this.getCardFrame(topCard);
                
                this.add.sprite(x, topRowY, this.cardSheetKey, frameIndex)
                    .setDisplaySize(cardWidth, cardHeight)
                    .setOrigin(0.5);
            }
        });
    } // refresh

    /*
    * Returns the corresponding suit symbol for a given suit string.
    */
    getSuitSymbol(suit) {
        switch(suit) {
            case 'hearts': return '♥';
            case 'diamonds': return '♦';
            case 'clubs': return '♣';
            case 'spades': return '♠';
            default: return '';
        }
    }

    /*
    * Validates moves between layout columns (descending rank, alternating colors, Kings on empty slots).
    */
    isValidLayoutMove(card, targetPile) {
        //Rule 1: empty column only uses King
        if (targetPile.cards.length === 0) { // three '=' means that cards.length has to be 0, same type and value  
            return card.value === 'K';       // if two '=' any card can be placed
        }

        const topCard = targetPile.topCard();

        //Rule 2: Must be descending rank from the previous card
        const rankValues = {'A': 1,   '2': 2,   '3': 3,   '4': 4, 
                            '5': 5,   '6': 6,   '7': 7,   '8': 8, '9': 9, 
                            '10': 10, 'J': 11,  'Q': 12,  'K': 13
                            };
        const cardRank = rankValues[card.value];
        const topRank = rankValues[topCard.value];
        const isDescending = cardRank === topRank - 1;

        //Rule 3: Must be alternating colors
        const isCardRed = (card.suit === 'hearts' || card.suit === 'diamonds');
        const isTopRed =  (topCard.suit === 'hearts' || topCard.suit === 'diamonds');
        const isAlternatingColor = isCardRed !== isTopRed;

        return isDescending && isAlternatingColor;
    }

    /*
    * Validates moves into foundation piles (must start with Ace, match suit, and build up sequentially).
    */
    isValidFoundationMove(card, targetPile){
        //Rule 1: Empty foundation pile can only have Ace
        if (targetPile.cards.length === 0) {
            return card.value === 'A';
        }

        const topCard = targetPile.topCard();

        //Rule 2: Must be the exact same suit
        if (card.suit !== topCard.suit) {
            return false;
        }

        //Rule 3: Must be ascending rank
        const rankValues = {'A': 1,   '2': 2,   '3': 3,   '4': 4, 
                            '5': 5,   '6': 6,   '7': 7,   '8': 8, '9': 9, 
                            '10': 10, 'J': 11,  'Q': 12,  'K': 13
                            };
        
        return rankValues[card.value] === rankValues[topCard.value] + 1;
    }
    //ADDCARDS:Card Ranks and Suits
    getCardFrame(card) {
    //Maps card ranks (Ace - King) by column
    const rankMap = {
        'A': 0, '2': 1, '3': 2, '4': 3, '5': 4,
        '6': 5, '7': 6, '8': 7, '9': 8, '10': 9,
        'J': 10, 'Q': 11, 'K': 12
    };
    //Maps card suit by row
    /*const suitRowMap = this.cardSheetKey === 'fcard'
        ? {'hearts' : 0, 'spades' : 1, 'diamonds' : 2, 'clubs' : 3}
        : {'clubs' : 0, 'diamonds' : 1, 'hearts' : 2, 'spades' : 3}

        */
    //Maps card suits by row
    const suitRowMap = {
        'clubs': 0,
        'diamonds': 1,
        'hearts': 2,
        'spades': 3
    };
    
    //check if card suit is within suitRowMap, if undefined fallback to row 0
    const row = suitRowMap[card.suit] !== undefined ? suitRowMap[card.suit] : 0;

    //check if card rank is within rankMap, if undefined fallback to column 0
    const rankIndex = rankMap[card.value] !== undefined ? rankMap[card.value] : 0;

    //Calculates exact frame index card in grid
    //row = Math.floor(index/13 total ranks) & rankIndex = (index % 13) 
    return (row * 13) + rankIndex;
    }

    /* 
    *    Check if all four foundations piles have 13 cards (A-K)
    */
    checkWinCondition(){
        const hasWon = this.foundationPiles.every(pile => pile.cards.length === 13);
        if(hasWon) {
            this.isWon = true;
            this.timerPaused = true;
            this.showVictoryScreen();
        }
    }

    /* 
    *   Renders victory screen
    */
    showVictoryScreen() {
        const { width, height} = this.scale;

        const theme = this.getEndScreenTheme();

        //format final score and completion time
        const mins = String(Math.floor(this.elapsedSeconds / 60)).padStart(2, '0');
        const secs = String(this.elapsedSeconds % 60).padStart(2, '0');
        const formattedScore = String(Math.max(0, this.score)).padStart(5, '0');

        //background
        const overlay = this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.7)
            .setDepth(100)
            .setInteractive(); // doesnt let user touch cards in the bg
        
        //victory popup box
        const boxWidth = 440;
        const boxHeight = 290;
        const box = this.add.rectangle(width / 2, height / 2, boxWidth, boxHeight, theme.victoryBoxFill)
            .setStrokeStyle(2, theme.victoryAccent)
            .setOrigin(0.5)
            .setDepth(101);

        // victory title
        const titleText = this.add.text(width / 2, (height / 2) - 95, theme.victoryTitle, {
            fontFamily: 'Oswald, sans-serif',
            fontSize: '32px',
            fontStyle: 'bold',
            color: theme.victoryAccentHex,
            align: 'center'
        }).setOrigin(0.5).setDepth(102);

        // sub text
        const subText = this.add.text(width / 2, (height / 2) - 50, theme.victorySub, {
            fontFamily: 'Oswald, sans-serif',
            fontSize: '32px',
            color: '#ffffff',
            align: 'center'
        }).setOrigin(0.5).setDepth(102);

        // Final score and completion time summary
        this.add.text(width / 2, (height / 2) + 2, `Score: ${formattedScore} | Time: ${mins}:${secs}`, {
            fontFamily: 'Oswald, sans-serif',
            fontSize: '18px',
            color: theme.victorySubHex,
            align: 'center'
        }).setOrigin(0.5).setDepth(102);

        // play again btn
        const restartBtnBg = this.add.rectangle((width / 2) - 95, (height / 2) + 80, 150, 40, 0x48cae4)
            .setInteractive({ useHandCursor: true })
            .setOrigin(0.5)
            .setDepth(102);

        const restartBtnText = this.add.text((width / 2) - 95, (height / 2) + 80, 'Play Again', {
                fontFamily: 'Oswald, sans-serif',
                fontSize: '15px',
                fontStyle: 'bold',
                color: '#2c2c4d',
                align: 'center'
            }).setOrigin(0.5).setDepth(102);

            restartBtnBg.on('pointerover', () => restartBtnBg.setFillStyle(0x90e0ef));
            restartBtnBg.on('pointerout', () => restartBtnBg.setFillStyle(0x48cae4));
            restartBtnBg.on('pointerdown', () => this.scene.restart());

        //main menu btn
        const menuBtnBg = this.add.rectangle((width / 2) + 95, (height / 2) + 80, 150, 40, 0x33334d)
            .setStrokeStyle(1, 0x48cae4)
            .setInteractive({ useHandCursor: true })
            .setOrigin(0.5)
            .setDepth(102);

        const menuBtnText = this.add.text((width / 2) + 95, (height / 2) + 80, 'Main Menu', {
                fontFamily: 'Oswald, sans-serif',
                fontSize: '15px',
                fontStyle: 'bold',
                color: '#ffffff',
                align: 'center'
            }).setOrigin(0.5).setDepth(103);

            menuBtnBg.on('pointerover', () => menuBtnBg.setFillStyle(0x444466));
            menuBtnBg.on('pointerout', () => menuBtnBg.setFillStyle(0x33334d));
            menuBtnBg.on('pointerdown', () => {
            this.scene.start('MainMenuScene');
            });
        }

    hasAnyLegalMove() {
        //Checkc if the top waste card ccan move to any foundation or layout pile
        if (this.wastePile.cards.length > 0) {
            const topWaste = this.wastePile.cards[this.wastePile.cards.length - 1];
            const canWasteToFoundation = this.foundationPiles.some(fPile =>
                this.isValidFoundationMove(topWaste, fPile)
            );
            const canWasteToLayout = this.layoutPiles.some(lPile =>
                this.isValidLayoutMove(topWaste, lPile)
            );
            if (canWasteToFoundation || canWasteToLayout) return true;
        }

        // Check layout piles for moves to foundations or other layout columns
        for (let i = 0; i < this.layoutPiles.length; i++) {
            const pile = this.layoutPiles[i];
            if (pile.cards.length === 0) continue;

            const topCard = pile.cards[pile.cards.length - 1];

            // Top card to any foundation pile
            const canTopToFoundation = this.foundationPiles.some(fPile =>
                this.isValidFoundationMove(topCard, fPile)
            );
            if (canTopToFoundation) return true;

            // Any face-up card (which can carry cards stacked on top of it) to another layout column
            for (let j = 0; j < pile.cards.length; j++) {
                const card = pile.cards[j];
                if (!card.faceUp) continue;

                const canMoveToOtherLayout = this.layoutPiles.some((targetPile, targetIdx) =>
                    targetIdx !== i && this.isValidLayoutMove(card, targetPile)
                );
                if (canMoveToOtherLayout) return true;
            }
        }

        return false;
    }

    checkLossCondition() {
        const noStockLeft = this.stockPile.cards.length === 0;
        const noMoreDraws = noStockLeft && this.wastePile.cards.length <= 1;

        if (noMoreDraws && !this.isWon && !this.hasAnyLegalMove()) {
            this.timerPaused = true;
            this.showLosingScreen();
        }
    }

    showLosingScreen() {
        if(this.isLost || this.isWon) return;
        this.isLost = true;

        const { width, height } = this.scale;

        const theme = this.getEndScreenTheme();

        // Dark overlay
        this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.7)
            .setDepth(100)
            .setInteractive();
        
        // Popup box
        this.add.rectangle(width / 2, height / 2, 400, 220, theme.lossBoxFill)
            .setStrokeStyle(2, 0xd9534f)
            .setOrigin(0.5)
            .setDepth(101);

        // Title
        this.add.text(width / 2, height / 2 - 55, theme.lossTitle, {
            fontFamily: 'Oswald, sans-serif',
            fontSize: '32px',
            fontStyle: 'bold',
            color: theme.lossAccentHex,
            align: 'center'
        }).setOrigin(0.5).setDepth(102);

        // Subtitle
        this.add.text(width / 2, height / 2 - 15, theme.lossSub, {
            fontFamily: 'Oswald, sans-serif',
            fontSize: '16px',
            color: '#ffffff',
            align: 'center'
        }).setOrigin(0.5).setDepth(102);

        //Try Again Button
        const restartBtn = this.add.rectangle(width / 2, height / 2 + 50, 160, 40, theme.lossAccent)
            .setInteractive({ useHandCursor: true })
            .setOrigin(0.5)
            .setDepth(102);

        this.add.text(width / 2, height / 2 + 50, 'Try Again', {
            fontFamily: 'Oswald, sans-serif',
            fontSize: '15px',
            fontStyle: 'bold',
            color: '#ffffff',
            align: 'center'
        }).setOrigin(0.5).setDepth(103);

        restartBtn.on('pointerdown', () => this.scene.restart());
    }
    //Saves current game state into JSON and send via POST to server to sore in MySQL 
    async saveGameToServer(){
        //Check user
        const userId = localStorage.getItem('userId');
        if(!userId) {
            alert('Please log in to save your game.');
            return;
        }

        //Groups card objects for JSON conversion
        const gameState = {
            userId: userId,
            layoutState: this.layoutPiles.map(pile => pile.cards.map(c => ({ value: c.value, suit: c.suit, faceUp: c.faceUp }))),
            foundationState: this.foundationPiles.map(pile => pile.cards.map(c => ({ value: c.value, suit: c.suit, faceUp: c.faceUp }))),
            stockWasteState: {
                stock: this.stockPile.cards.map(c => ({ value: c.value, suit: c.suit, faceUp: c.faceUp })),
                waste: this.wastePile.cards.map(c => ({ value: c.value, suit: c.suit, faceUp: c.faceUp }))
            },
            currentScore: this.score || 0,
            elapsedSeconds: this.elapsedSeconds || 0
        };
        
        try {
            const response = await fetch('/api/save-game', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(gameState)
        });

            if(response.ok) {
                alert('Game saved successfully to database!');
            } else {
                alert('Failed to save game.');
            }
        } catch (err) {
            console.error('Save error:', err);
        }
    }

    /* Fetches save game JSON state from backend database for the logged in user
        Loads Card and Pile Object, and redraws the board
    */
    async loadGameFromServer() {
        const userId = localStorage.getItem('userId');
        if (!userId) {
            alert('Please log in to resume your game.');
            return;
        }

        try {
            const response = await fetch(`/api/load-game/${userId}`);
            const result = await response.json();

            if (response.ok && result.layoutState) {
                // Rebuild layout piles from loaded JSON arrays
                this.layoutPiles.forEach((pile, i) => {
                    pile.cards = result.layoutState[i].map(data => {
                        const card = new Card(data.suit, data.value);
                        card.faceUp = data.faceUp;
                        return card;
                    });
                });

                // Rebuild foundation piles from loaded JSON arrays
                this.foundationPiles.forEach((pile, i) => {
                    pile.cards = result.foundationState[i].map(data => {
                        const card = new Card(data.suit, data.value);
                        card.faceUp = data.faceUp;
                        return card;
                    });
                });

                // Rebuild stock pile from loaded JSON arrays
                this.stockPile.cards = result.stockWasteState.stock.map(data => {
                    const card = new Card(data.suit, data.value);
                    card.faceUp = data.faceUp;
                    return card;
                });

                // Rebuild waste pile from loaded JSON arrays
                this.wastePile.cards = result.stockWasteState.waste.map(data => {
                    const card = new Card(data.suit, data.value);
                    card.faceUp = data.faceUp;
                    return card;
                });

                //restores saved score and time
                const savedScore = result.currentScore ?? result.score ?? 0;
                const savedTime = result.elapsedSeconds ?? result.timeSeconds ?? 0;

                this.score = Math.max(0, Number(savedScore) || 0);
                this.elapsedSeconds = Math.max(0, Number(savedTime) || 0);
                this.timerAccumulator = 0;
                this.timerPaused = false;
                this.isWon = false;
                this.isLost = false;
                this.undoStack = [];

                this.updateHudText();
                alert('Game resumed successfully!');
                this.refreshBoard(); // Redraw board with restored card states
                this.checkWinCondition();
                this.checkLossCondition();
            } else {
                alert('No saved game found for this account.');
            }
        } catch (err) {
            console.error('Load error:', err);
        }
    }

    //phaser built-in frame loop
    update(time, delta) {
        //stop counting once game is won or lost
        if (this.timerPaused || this.isLost) return;

        this.timerAccumulator += delta;

        //increment displayed time once a full second is passed
        if (this.timerAccumulator >= 1000) {
            this.timerAccumulator -= 1000;
            this.elapsedSeconds += 1;
            this.updateHudText();
            }
        } // update

    //Format time to MM:SS and pads score to 5 digits
    updateHudText() {
        const mins = String(Math.floor(this.elapsedSeconds / 60)).padStart(2, '0');
        const secs = String(this.elapsedSeconds % 60).padStart(2, '0');
        const paddedScore = String(Math.max(0, this.score)).padStart(5, '0');

        if (this.scoreText) this.scoreText.setText(`Score: ${paddedScore}`);
        if (this.timeText) this.timeText.setText(`Time: ${mins}:${secs}`);
    }//updateHUDText

    //adds or subtracts points and makes sure score is never negative
    addScore(points) {
        this.score = Math.max(0, this.score + points);
        this.updateHudText();
    }//addScore

    // Captures a deep copy of all piles and the current score BEFORE a move happens
    saveUndoSnapshot() {
        // Helper to clone card objects so future flips/moves don't mutate saved history
        const cloneCards = (cards) => cards.map(c => {
            const copy = new Card(c.suit, c.value);
            copy.faceUp = c.faceUp;
            return copy;
        });

        this.undoStack.push({
            score: this.score,
            layout: this.layoutPiles.map(p => cloneCards(p.cards)),
            foundation: this.foundationPiles.map(p => cloneCards(p.cards)),
            stock: cloneCards(this.stockPile.cards),
            waste: cloneCards(this.wastePile.cards)
        }); 
    }

    //Restores the board state and score rom the most recent snapshot
    undoLastMove() {
        //does nothing if no previous moves recorded
        if(this.undoStack.length === 0) return;

        const prev = this.undoStack.pop();

        //restore score and replace each pile's card array with saved state
        this.score = prev.score;
        this.updateHudText();
        this.layoutPiles.forEach((p, i) => { p.cards = prev.layout[i]; });
        this.foundationPiles.forEach((p, i) => { p.cards = prev.foundation[i]; });
        this.stockPile.cards = prev.stock;
        this.wastePile.cards = prev.waste;

        //Redraw board to reflect the restored state
        this.refreshBoard();
        this.checkWinCondition();
        this.checkLossCondition();
    }

    //End screen for themes
    getEndScreenTheme() {
        const activeTheme = localStorage.getItem('gameTheme') || 'classic';

        if (activeTheme === 'pirates') {
            return {
                victoryTitle: 'YO HO HO!',
                victorySub: 'TREASURE SECURED!',
                victoryAccent: 0xf4a261,
                victoryAccentHex: '#f4a261',
                victorySubHex: '#ffd166',
                victoryBoxFill: 0x1b263b,
                lossTitle: 'ARGH, YE LOST!',
                lossSub: 'NO MORE MOVES, MATEY.',
                lossAccent: 0xe63946,
                lossAccentHex: '#e63946',
                lossBoxFill: 0x1f1418
            };
        } //pirates theme

        if (activeTheme === 'fantasy') {
            return {
                victoryTitle: 'QUEST COMPLETE!',
                victorySub: 'THE REALM IS SAVED!',
                victoryAccent: 0xc77dff,
                victoryAccentHex: '#c77dff',
                victorySubHex: '#e0aaff',
                victoryBoxFill: 0x16132b,
                lossTitle: 'FALLEN HERO',
                lossSub: 'NO MORE MOVES REMAIN.',
                lossAccent: 0xe05780,
                lossAccentHex: '#e05780',
                lossBoxFill: 0x1e1326
            };
        }//fantasy theme

        return {
            victoryTitle: 'VICTORY',
            victorySub: 'ALL SLOTS FILLED!',
            victoryAccent: 0x48cae4,
            victoryAccentHex: '#48cae4',
            victorySubHex: '#90e0ef',
            victoryBoxFill: 0x1a1a2e,
            lossTitle: 'GAME OVER',
            lossSub: 'No more moves available.',
            lossAccent: 0xd9534f,
            lossAccentHex: '#d9534f',
            lossBoxFill: 0x1a1a2e
        }; //classic
    }
} //class