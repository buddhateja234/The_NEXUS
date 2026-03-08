// tactical-battle-service/server.js
require('dotenv').config(); // This must be at the top!
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
//const fetch = require('node-fetch');
// tactical-3x3-server.js

async function init() {
  const fetch = await import('node-fetch');
  // Use fetch.default if needed, depending on how node-fetch is exported
  // const fetch = (await import('node-fetch')).default; 
  
  // Your other server code goes here, using 'fetch'
  // ...
}

init();


const app = express();
app.use(express.json());
app.use(cors({ origin: 'http://localhost:3000' }));

// ===================================
// MONGODB CONNECTION
// ===================================
/*mongoose.connect('mongodb://localhost:27017/tactical-battle', {
    useNewUrlParser: true,
    useUnifiedTopology: true
});*/
// Remove the second argument completely if it only contained those options
mongoose.connect('mongodb://127.0.0.1:27017');


// ===================================
// CARD DEFINITIONS
// ===================================
const CARD_TYPES = {
    MAGE: {
        name: 'Mage',
        attack: 35,
        defense: 20,
        health: 80,
        ability: 'AOE',  // Damages surrounding tiles when attacking
        icon: '🧙',
        description: 'AOE damage to adjacent enemies'
    },
    ARCHER: {
        name: 'Archer',
        attack: 55,
        defense: 15,
        health: 70,
        ability: 'PIERCE',  // Ignores 50% of defense
        icon: '🏹',
        description: 'Ignores 50% defense'
    },
    WARRIOR: {
        name: 'Warrior',
        attack: 40,
        defense: 35,
        health: 100,
        ability: 'BLOCK',  // Reduces incoming damage
        icon: '⚔️',
        description: 'Reduces damage taken'
    }
};

// ===================================
// MONGOOSE SCHEMAS
// ===================================

const BattleResultSchema = new mongoose.Schema({
    userId: String,
    username: String,
    userCards: [{
        cardType: String,
        row: Number,
        col: Number
    }],
    botCards: [{
        cardType: String,
        row: Number,
        col: Number
    }],
    winner: String,
    battleLog: [{
        turn: Number,
        /*attacker: {
            type: mongoose.Schema.Types.Mixed,
            position: { row: Number, col: Number },
            icon: String
        },
        target: {
            type: mongoose.Schema.Types.Mixed,
            position: { row: Number, col: Number },
            icon: String
        }*/
       attacker: mongoose.Schema.Types.Mixed,
       target: mongoose.Schema.Types.Mixed,
       aoeHits: mongoose.Schema.Types.Mixed,
        damage: Number,
        healthBefore: Number,
        healthAfter: Number,
        defeated: Boolean,
        /*aoeHits: [{
            position: { row: Number, col: Number },
            type: mongoose.Schema.Types.Mixed,
            damage: Number,
            defeated: Boolean
        }]*/
    }],
    finalGrid: [[Object]],
    pointsAwarded: Number,
    playedAt: { type: Date, default: Date.now }
});

const BattleResult = mongoose.model('BattleResult', BattleResultSchema);

// ===================================
// BATTLE SIMULATOR
// ===================================

class BattleSimulator {
    constructor(userCards, botCards) {
        // Initialize 3x3 grid
        this.grid = Array(3).fill(null).map(() => Array(3).fill(null));
        
        // Place user cards
        this.userCards = userCards.map((card, index) => {
            const cardData = {
                id: `user_${index}`,
                owner: 'user',
                type: card.cardType,
                ...CARD_TYPES[card.cardType],
                currentHealth: CARD_TYPES[card.cardType].health,
                row: card.row,
                col: card.col,
                alive: true
            };
            this.grid[card.row][card.col] = cardData;
            return cardData;
        });
        
        // Place bot cards
        this.botCards = botCards.map((card, index) => {
            const cardData = {
                id: `bot_${index}`,
                owner: 'bot',
                type: card.cardType,
                ...CARD_TYPES[card.cardType],
                currentHealth: CARD_TYPES[card.cardType].health,
                row: card.row,
                col: card.col,
                alive: true
            };
            this.grid[card.row][card.col] = cardData;
            return cardData;
        });
        
        this.battleLog = [];
        this.turn = 0;
    }
    
    // Main simulation
    simulate() {
        while (this.hasAlive(this.userCards) && this.hasAlive(this.botCards)) {
            this.turn++;
            
            // User turn
            this.executeTurn(this.userCards, this.botCards);
            if (!this.hasAlive(this.botCards)) break;
            
            // Bot turn
            this.executeTurn(this.botCards, this.userCards);
            
            // Prevent infinite loops
            if (this.turn > 20) break;
        }
        
        return this.hasAlive(this.userCards) ? 'user' : 'bot';
    }
    
    // Execute one turn
    executeTurn(attackers, defenders) {
        const alive = attackers.filter(c => c.alive);
        
        for (const attacker of alive) {
            const target = this.findTarget(attacker, defenders);
            if (!target) continue;
            
            this.performAttack(attacker, target, defenders);
        }
    }
    
    // Find closest target
    findTarget(attacker, defenders) {
        const alive = defenders.filter(d => d.alive);
        if (alive.length === 0) return null;
        
        // Find closest enemy
        return alive.reduce((closest, current) => {
            const closestDist = this.getDistance(attacker, closest);
            const currentDist = this.getDistance(attacker, current);
            return currentDist < closestDist ? current : closest;
        });
    }
    
    // Perform attack
    performAttack(attacker, target, allDefenders) {
        let damage = attacker.attack - target.defense;
        
        // Archer ability: Pierce (ignore 50% defense)
        if (attacker.ability === 'PIERCE') {
            damage = attacker.attack - (target.defense * 0.5);
        }
        
        // Warrior ability: Block (reduce damage by 30%)
        if (target.ability === 'BLOCK') {
            damage = damage * 0.7;
        }
        
        damage = Math.max(Math.floor(damage), 10); // Minimum 10 damage
        
        const healthBefore = target.currentHealth;
        target.currentHealth -= damage;
        const healthAfter = Math.max(target.currentHealth, 0);
        const defeated = target.currentHealth <= 0;
        
        if (defeated) {
            target.alive = false;
            this.grid[target.row][target.col] = null;
        }
        
        // Log main attack
        const logEntry = {
            turn: this.turn,
            attacker: {
                type: attacker.type,
                position: { row: attacker.row, col: attacker.col },
                icon: attacker.icon
            },
            target: {
                type: target.type,
                position: { row: target.row, col: target.col },
                icon: target.icon
            },
            damage: damage,
            healthBefore: healthBefore,
            healthAfter: healthAfter,
            defeated: defeated,
            aoeHits: []
        };
        
        // Mage ability: AOE damage
        if (attacker.ability === 'AOE' && defeated) {
            logEntry.aoeHits = this.applyAOE(target, allDefenders);
        }
        
        this.battleLog.push(logEntry);
    }
    
    // Apply AOE damage
    applyAOE(epicenter, defenders) {
        const aoeHits = [];
        const aoeDamage = 20;
        
        // Check all 8 surrounding positions
        const directions = [
            [-1, -1], [-1, 0], [-1, 1],
            [0, -1],           [0, 1],
            [1, -1],  [1, 0],  [1, 1]
        ];
        
        for (const [dRow, dCol] of directions) {
            const row = epicenter.row + dRow;
            const col = epicenter.col + dCol;
            
            if (row < 0 || row >= 3 || col < 0 || col >= 3) continue;
            
            const card = this.grid[row][col];
            if (card && card.alive && card.owner !== epicenter.owner) {
                const healthBefore = card.currentHealth;
                card.currentHealth -= aoeDamage;
                const defeated = card.currentHealth <= 0;
                
                if (defeated) {
                    card.alive = false;
                    this.grid[row][col] = null;
                }
                
                aoeHits.push({
                    position: { row, col },
                    type: card.type,
                    damage: aoeDamage,
                    healthBefore: healthBefore,
                    healthAfter: Math.max(card.currentHealth, 0),
                    defeated: defeated
                });
            }
        }
        
        return aoeHits;
    }
    
    // Calculate distance (Manhattan)
    getDistance(card1, card2) {
        return Math.abs(card1.row - card2.row) + Math.abs(card1.col - card2.col);
    }
    
    // Check if has alive cards
    hasAlive(cards) {
        return cards.some(c => c.alive);
    }
    
    // Get final grid
    getFinalGrid() {
        return this.grid.map(row =>
            row.map(cell => {
                if (!cell) return null;
                return {
                    owner: cell.owner,
                    type: cell.type,
                    icon: cell.icon,
                    alive: cell.alive,
                    health: `${Math.max(cell.currentHealth, 0)}/${cell.health}`
                };
            })
        );
    }
}

// ===================================
// API ENDPOINTS
// ===================================

// GET /api/game/setup - Get random 2 roles for user
app.get('/api/game/setup', (req, res) => {
    const allRoles = Object.keys(CARD_TYPES);
    
    // Shuffle and pick 2
    const shuffled = [...allRoles].sort(() => 0.5 - Math.random());
    const selectedRoles = shuffled.slice(0, 2);
    
    res.json({
        availableRoles: selectedRoles.map(role => ({
            type: role,
            ...CARD_TYPES[role]
        })),
        gridSize: 3,
        message: 'Select 2 cards and place them on the 3x3 grid'
    });
});

// POST /api/game/battle - Start battle
app.post('/api/game/battle', async (req, res) => {
    try {
        const { userId, username, userCards } = req.body;
        
        // Validate
        if (!userCards || userCards.length !== 2) {
            return res.status(400).json({ error: 'Must place exactly 2 cards' });
        }
        
        // Check valid positions (0-2)
        const invalid = userCards.filter(c => 
            c.row < 0 || c.row >= 3 || c.col < 0 || c.col >= 3
        );
        
        if (invalid.length > 0) {
            return res.status(400).json({ error: 'Invalid positions' });
        }
        
        // Check no duplicates
        const positions = userCards.map(c => `${c.row},${c.col}`);
        if (new Set(positions).size !== 2) {
            return res.status(400).json({ error: 'Cannot place cards in same position' });
        }
        
        // Generate random bot positions (2 Warriors)
        const availablePositions = [];
        for (let r = 0; r < 3; r++) {
            for (let c = 0; c < 3; c++) {
                // Skip user positions
                if (!userCards.some(card => card.row === r && card.col === c)) {
                    availablePositions.push({ row: r, col: c });
                }
            }
        }
        
        // Shuffle and pick 2
        const shuffled = availablePositions.sort(() => 0.5 - Math.random());
        const botCards = shuffled.slice(0, 2).map(pos => ({
            cardType: 'MAGE',
            row: pos.row,
            col: pos.col
        }));
        
        // Simulate battle
        const battle = new BattleSimulator(userCards, botCards);
        const winner = battle.simulate();
        const finalGrid = battle.getFinalGrid();
        
        // Award points
        const pointsAwarded = winner === 'user' ? 5 : 0;
        
        // Save to database
        const result = new BattleResult({
            userId,
            username,
            userCards,
            botCards,
            winner,
            battleLog: battle.battleLog,
            finalGrid,
            pointsAwarded
        });
        
        await result.save();
        
        // Update leaderboard if won
        if (winner === 'user') {
            try {
                await fetch('http://localhost:8080/api/scores/update', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        userId,
                        gameId: 'tactical_battle',
                        points: 5
                    })
                });
            } catch (err) {
                console.error('Leaderboard update failed:', err.message);
            }
        }
        
        res.json({
            winner,
            pointsAwarded,
            userCards,
            botCards,
            battleLog: battle.battleLog,
            finalGrid,
            totalTurns: battle.turn
        });
        
    } catch (error) {
        console.error('Battle error:', error);
        res.status(500).json({ error: error.message });
    }
});

// GET /api/game/history/:userId - Get battle history
app.get('/api/game/history/:userId', async (req, res) => {
    try {
        const history = await BattleResult.find({ userId: req.params.userId })
            .sort({ playedAt: -1 })
            .limit(10);
        
        const stats = {
            totalBattles: history.length,
            wins: history.filter(b => b.winner === 'user').length,
            losses: history.filter(b => b.winner === 'bot').length,
            totalPoints: history.reduce((sum, b) => sum + b.pointsAwarded, 0),
            winRate: history.length > 0 
                ? ((history.filter(b => b.winner === 'user').length / history.length) * 100).toFixed(1) 
                : 0
        };
        
        res.json({ stats, recentBattles: history });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch history' });
    }
});

// ===================================
// START SERVER
// ===================================

const PORT = 8084;
app.listen(PORT, () => {
    console.log(`🎮 Tactical Battle Service running on port ${PORT}`);
    console.log(`📊 3x3 Grid | 2 vs 2 Cards`);
    console.log(`🤖 Bot: 2 Warriors at random positions`);
});
