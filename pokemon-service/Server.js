// pokemon-service/server.js
// Port: 8086
// Run seed.js first, then: node server.js

const express   = require('express');
const http      = require('http');
const WebSocket = require('ws');
const mongoose  = require('mongoose');
const cors      = require('cors');
//const fetch     = require('node-fetch');

const app = express();
app.use(express.json());
app.use(cors({ origin: 'http://localhost:3000' }));

const server = http.createServer(app);
const wss    = new WebSocket.Server({ server });

// ===================================
// MONGODB CONNECTION
// ===================================
mongoose.connect('mongodb://localhost:27017/gamehub')
.then(() => console.log('✅ Connected to MongoDB: gamehub'))
.catch(err => { console.error('❌ MongoDB error:', err); process.exit(1); });

// ===================================
// SCHEMAS
// ===================================
const PokemonCardSchema = new mongoose.Schema({
    name:       String,
    type:       String,
    attack:     Number,
    weakness:   String,
    resistance: String,
    hp:         Number
});

const GameSchema = new mongoose.Schema({
    gameId:   String,
    player1:  { userId: String, username: String },
    player2:  { userId: String, username: String },
    // Each player's 10 dealt cards (array of card IDs)
    p1Hand:   [{ type: mongoose.Schema.Types.ObjectId, ref: 'PokemonCard' }],
    p2Hand:   [{ type: mongoose.Schema.Types.ObjectId, ref: 'PokemonCard' }],
    rounds: [{
        roundNum:    Number,
        p1CardId:    String,
        p2CardId:    String,
        p1CardName:  String,
        p2CardName:  String,
        p1Damage:    Number,
        p2Damage:    Number,
        roundWinner: String  // 'player1' | 'player2' | 'tie'
    }],
    p1Wins:   { type: Number, default: 0 },
    p2Wins:   { type: Number, default: 0 },
    currentRound: { type: Number, default: 1 },
    winner:   String,
    status:   String,   // waiting | playing | finished
    createdAt: { type: Date, default: Date.now },
    finishedAt: Date
});

const PokemonCard = mongoose.model('PokemonCard', PokemonCardSchema);
const Game        = mongoose.model('PokemonGame', GameSchema);

// ===================================
// IN-MEMORY ROOMS
// ===================================
// roomId -> { gameId, p1Ws, p2Ws, game, selectionTimer, p1Selection, p2Selection }
const gameRooms = new Map();

// ===================================
// COMBAT CALCULATION
// weakness  = attacker's type matches defender's weakness → 2x damage
// resistance= attacker's type matches defender's resistance → 0.5x damage
// ===================================
function calcDamage(attacker, defender) {
    let dmg = attacker.attack;
    if (attacker.type === defender.weakness)   dmg = Math.round(dmg * 2);
    if (attacker.type === defender.resistance) dmg = Math.round(dmg * 0.5);
    return dmg;
}

// ===================================
// HELPERS
// ===================================
function send(ws, obj) {
    if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(obj));
    }
}

function broadcastBoth(room, obj) {
    send(room.p1Ws, obj);
    send(room.p2Ws, obj);
}

// Shuffle array in-place
function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

// ===================================
// WEBSOCKET HANDLER
// ===================================
wss.on('connection', (ws) => {
    console.log('🔌 New WebSocket connection');

    ws.on('message', async (raw) => {
        try {
            const data = JSON.parse(raw);
            switch (data.type) {
                case 'JOIN_GAME':    await handleJoin(ws, data);     break;
                case 'SELECT_CARD':  await handleSelect(ws, data);   break;
                case 'LEAVE_GAME':   handleLeave(ws, data);          break;
            }
        } catch (err) {
            console.error('WS message error:', err);
        }
    });

    ws.on('close', () => console.log('🔌 WebSocket disconnected'));
});

// ===================================
// JOIN GAME
// ===================================
async function handleJoin(ws, data) {
    const { userId, username } = data;

    // Find waiting room
    let room = null;
    for (const [, r] of gameRooms) {
        if (r.game.status === 'waiting' && r.game.player1.userId !== userId) {
            room = r; break;
        }
    }

    if (!room) {
        // Create new room - first player waits
        const gameId = `pkmn_${Date.now()}_${Math.random().toString(36).substr(2,6)}`;
        const game   = new Game({
            gameId,
            player1: { userId, username },
            player2: { userId: null, username: null },
            status: 'waiting'
        });
        await game.save();

        room = { gameId, p1Ws: ws, p2Ws: null, game, p1Selection: null, p2Selection: null, selectionTimer: null };
        gameRooms.set(gameId, room);

        send(ws, { type: 'WAITING', message: 'Waiting for opponent...', gameId });

    } else {
        // Second player joins → deal cards and start
        room.p2Ws = ws;
        room.game.player2 = { userId, username };
        room.game.status  = 'playing';

        // Deal 10 random cards to each player
        const allCards = await PokemonCard.find();
        const shuffled = shuffle([...allCards]);
        const p1Hand   = shuffled.slice(0, 10);
        const p2Hand   = shuffled.slice(10, 20);

        room.game.p1Hand = p1Hand.map(c => c._id);
        room.game.p2Hand = p2Hand.map(c => c._id);
        await Game.findOneAndUpdate(
            { gameId: room.gameId },
            { player2: { userId, username }, status: 'playing', p1Hand: room.game.p1Hand, p2Hand: room.game.p2Hand }
        );

        const p1HandData = p1Hand.map(c => ({ id: c._id, name: c.name, type: c.type, attack: c.attack, weakness: c.weakness, resistance: c.resistance, hp: c.hp }));
        const p2HandData = p2Hand.map(c => ({ id: c._id, name: c.name, type: c.type, attack: c.attack, weakness: c.weakness, resistance: c.resistance, hp: c.hp }));

        const base = {
            type:          'GAME_START',
            gameId:        room.gameId,
            player1:       room.game.player1,
            player2:       room.game.player2,
            currentRound:  1,
            totalRounds:   10,
            p1Wins:        0,
            p2Wins:        0,
            message:       'Game started! Select your card (5 seconds)!'
        };

        send(room.p1Ws, { ...base, yourHand: p1HandData, opponentName: username });
        send(room.p2Ws, { ...base, yourHand: p2HandData, opponentName: room.game.player1.username });

        // Start the first selection window
        startSelectionTimer(room);
    }
}

// ===================================
// START SELECTION TIMER (5 seconds)
// ===================================
function startSelectionTimer(room) {
    room.p1Selection = null;
    room.p2Selection = null;

    broadcastBoth(room, {
        type:    'ROUND_START',
        round:   room.game.currentRound,
        message: `Round ${room.game.currentRound}/10 — Select a card! (5 seconds)`
    });

    // 5-second countdown
    room.selectionTimer = setTimeout(() => resolveRound(room), 15000);
}

// ===================================
// HANDLE CARD SELECTION
// ===================================
async function handleSelect(ws, data) {
    const { gameId, userId, cardId } = data;
    const room = gameRooms.get(gameId);
    if (!room || room.game.status !== 'playing') return;

    const isP1 = room.game.player1.userId === userId;

    if (isP1 && !room.p1Selection) {
        room.p1Selection = cardId;
        send(ws, { type: 'CARD_SELECTED', message: 'Card locked in! Waiting for opponent...' });
    } else if (!isP1 && !room.p2Selection) {
        room.p2Selection = cardId;
        send(ws, { type: 'CARD_SELECTED', message: 'Card locked in! Waiting for opponent...' });
    }

    // Both selected → resolve immediately
    if (room.p1Selection && room.p2Selection) {
        clearTimeout(room.selectionTimer);
        await resolveRound(room);
    }
}

// ===================================
// RESOLVE ROUND
// ===================================
async function resolveRound(room) {
    const game = room.game;
    const round = game.currentRound;

    // Get cards (fall back to first in hand if no selection)
    const p1Cards = await PokemonCard.find({ _id: { $in: game.p1Hand } });
    const p2Cards = await PokemonCard.find({ _id: { $in: game.p2Hand } });

    // Find selected card or default to first available
    let p1Card = room.p1Selection
        ? p1Cards.find(c => c._id.toString() === room.p1Selection)
        : p1Cards[0];
    let p2Card = room.p2Selection
        ? p2Cards.find(c => c._id.toString() === room.p2Selection)
        : p2Cards[0];

    if (!p1Card) p1Card = p1Cards[0];
    if (!p2Card) p2Card = p2Cards[0];

    if (!p1Card || !p2Card) {
        // No cards left → finish game
        await finalizeGame(room);
        return;
    }

    // Calculate damage both ways
    const p1Damage = calcDamage(p1Card, p2Card);
    const p2Damage = calcDamage(p2Card, p1Card);

    // Determine round winner
    let roundWinner;
    if (p1Damage > p2Damage)      { roundWinner = 'player1'; game.p1Wins++; }
    else if (p2Damage > p1Damage)  { roundWinner = 'player2'; game.p2Wins++; }
    else                           { roundWinner = 'tie'; }

    // Remove used cards from hands
    game.p1Hand = game.p1Hand.filter(id => id.toString() !== p1Card._id.toString());
    game.p2Hand = game.p2Hand.filter(id => id.toString() !== p2Card._id.toString());

    // Record round
    game.rounds = game.rounds || [];
    game.rounds.push({
        roundNum: round, p1CardId: p1Card._id.toString(), p2CardId: p2Card._id.toString(),
        p1CardName: p1Card.name, p2CardName: p2Card.name,
        p1Damage, p2Damage, roundWinner
    });

    game.currentRound++;

    // Persist
    await Game.findOneAndUpdate({ gameId: room.gameId }, {
        p1Hand: game.p1Hand, p2Hand: game.p2Hand,
        p1Wins: game.p1Wins, p2Wins: game.p2Wins,
        currentRound: game.currentRound,
        $push: { rounds: { roundNum: round, p1CardName: p1Card.name, p2CardName: p2Card.name, p1Damage, p2Damage, roundWinner } }
    });

    // Build result payload
    const resultPayload = {
        type:        'ROUND_RESULT',
        round,
        p1Card:      { name: p1Card.name, type: p1Card.type, attack: p1Card.attack, weakness: p1Card.weakness, resistance: p1Card.resistance },
        p2Card:      { name: p2Card.name, type: p2Card.type, attack: p2Card.attack, weakness: p2Card.weakness, resistance: p2Card.resistance },
        p1Damage,
        p2Damage,
        roundWinner,
        p1Wins:      game.p1Wins,
        p2Wins:      game.p2Wins,
        p1TimedOut:  !room.p1Selection,
        p2TimedOut:  !room.p2Selection,
        cardsLeft:   game.p1Hand.length
    };

    broadcastBoth(room, resultPayload);

    // Check if game over (10 rounds done or no cards left)
    if (game.currentRound > 10 || game.p1Hand.length === 0) {
        await finalizeGame(room);
    } else {
        // Next round after brief pause
        setTimeout(() => {
            if (gameRooms.has(room.gameId)) startSelectionTimer(room);
        }, 2000);
    }
}

// ===================================
// FINALIZE GAME
// ===================================
async function finalizeGame(room) {
    const game = room.game;
    game.status    = 'finished';
    game.finishedAt = new Date();

    let winner;
    if (game.p1Wins > game.p2Wins)       winner = 'player1';
    else if (game.p2Wins > game.p1Wins)  winner = 'player2';
    else                                  winner = 'tie';

    game.winner = winner;

    await Game.findOneAndUpdate({ gameId: room.gameId }, {
        status: 'finished', winner, finishedAt: game.finishedAt
    });

    const winnerId  = winner === 'player1' ? game.player1.userId
                    : winner === 'player2' ? game.player2.userId : null;
    const winnerName = winner === 'player1' ? game.player1.username
                     : winner === 'player2' ? game.player2.username : null;

    // Award points
    if (winnerId) {
        try {
            await fetch('http://localhost:8080/api/scores/update', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId: winnerId, gameId: 'pokemon', points: 10 })
            });
            console.log(`✅ +10 pts → ${winnerName}`);
        } catch (e) {
            console.error('⚠️  Leaderboard update failed:', e.message);
        }
    }

    const gameOverMsg = {
        type:     'GAME_OVER',
        winner,
        winnerName,
        p1Wins:   game.p1Wins,
        p2Wins:   game.p2Wins,
        player1:  game.player1,
        player2:  game.player2,
        rounds:   game.rounds
    };

    send(room.p1Ws, { ...gameOverMsg, youWon: winner === 'player1' });
    send(room.p2Ws, { ...gameOverMsg, youWon: winner === 'player2' });

    gameRooms.delete(room.gameId);
}

// ===================================
// LEAVE GAME
// ===================================
function handleLeave(ws, data) {
    const { gameId, userId } = data;
    const room = gameRooms.get(gameId);
    if (!room) return;

    if (room.selectionTimer) clearTimeout(room.selectionTimer);

    if (room.game.status === 'playing') {
        // Other player wins
        const isP1    = room.game.player1.userId === userId;
        const winner  = isP1 ? 'player2' : 'player1';
        const other   = isP1 ? room.p2Ws : room.p1Ws;

        send(other, { type: 'GAME_OVER', winner, youWon: true, message: 'Opponent left. You win!',
                      p1Wins: room.game.p1Wins, p2Wins: room.game.p2Wins });
    }
    gameRooms.delete(gameId);
}

// ===================================
// REST ENDPOINTS
// ===================================
app.get('/api/pokemon/cards', async (req, res) => {
    const cards = await PokemonCard.find();
    res.json(cards);
});

app.get('/api/pokemon/games/active', (req, res) => {
    res.json({
        active:  [...gameRooms.values()].filter(r => r.game.status === 'playing').length,
        waiting: [...gameRooms.values()].filter(r => r.game.status === 'waiting').length
    });
});

// ===================================
// START
// ===================================
const PORT = 8086;
server.listen(PORT, () => {
    console.log(`🎮 Pokemon Service running on port ${PORT}`);
    console.log(`🔌 WebSocket: ws://localhost:${PORT}`);
    console.log(`📖 Cards API: http://localhost:${PORT}/api/pokemon/cards`);
    console.log(`\n⚡ Run seed.js first if cards not seeded!`);
});