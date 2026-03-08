// word-chain-game/backend/server.js
const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const cors = require('cors');
//const fetch = require('node-fetch');

const grpc = require('@grpc/grpc-js');
const protoLoader = require('@grpc/proto-loader');
const path = require('path');

const app = express();
app.use(express.json());
app.use(cors({ origin: 'http://localhost:3000' }));

const server = http.createServer(app);
const wss = new WebSocket.Server({ server });



// ===================================
// IN-MEMORY GAME STATE
// ===================================
const waitingPlayers = [];
const activeGames = new Map();


const PROTO_PATH = path.join(__dirname, 'dictionary.proto');
const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true
});

const dictionaryProto = grpc.loadPackageDefinition(packageDefinition).dictionary;

// Create gRPC client (connect to your dictionary microservice)
const dictionaryClient = new dictionaryProto.DictionaryService(
  'localhost:9090',  // Change this to your gRPC server address
  grpc.credentials.createInsecure()
);

// ===================================
// WORD VALIDATION (API-based, gRPC-ready)
// ===================================

// Updated validation function with gRPC
async function validateWord(word) {
  const wordLower = word.toLowerCase().trim();
  
  try {
    // Try gRPC first
    const response = await validateWordWithGRPC(wordLower);
    return response;
  } catch (error) {
    console.log('gRPC failed, using fallback API');
    // Fallback to REST API
    return await validateWordWithAPI(wordLower);
  }
}

function validateWordWithGRPC(word) {
  return new Promise((resolve, reject) => {
    dictionaryClient.ValidateWord({ word }, (error, response) => {
      if (error) {
        reject(error);
      } else {
        resolve(response.isValid);
      }
    });
  });
}

async function validateWordWithAPI(word) {
  try {
    const response = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${word}`);
    return response.ok;
  } catch (error) {
    console.error('Dictionary API error:', error);
    return false;
  }
}

/*async function validateWord(word) {
  const wordLower = word.toLowerCase().trim();
  
  // TODO: Replace with gRPC call when ready
  // For now using free Dictionary API
  try {
    const response = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${wordLower}`);
    return response.ok;
  } catch (error) {
    console.error('Dictionary API error:', error);
    return false;
  }
}*/

// Future gRPC implementation placeholder:
// async function validateWordWithGRPC(word) {
//   return new Promise((resolve, reject) => {
//     dictionaryClient.ValidateWord({ word }, (error, response) => {
//       if (error) reject(error);
//       else resolve(response.isValid);
//     });
//   });
// }

// ===================================
// WEBSOCKET CONNECTION
// ===================================
wss.on('connection', (ws) => {
  console.log('✅ Player connected');
  
  ws.on('message', async (message) => {
    try {
      const data = JSON.parse(message);
      
      switch (data.type) {
        case 'JOIN_GAME':
          handleJoinGame(ws, data);
          break;
        case 'SUBMIT_WORD':
          await handleSubmitWord(ws, data);
          break;
        case 'LEAVE_GAME':
          handleLeaveGame(ws, data);
          break;
      }
    } catch (error) {
      console.error('Message error:', error);
      ws.send(JSON.stringify({ type: 'ERROR', message: 'Server error' }));
    }
  });
  
  ws.on('close', () => {
    console.log('❌ Player disconnected');
    // Clean up waiting players
    const idx = waitingPlayers.findIndex(p => p.ws === ws);
    if (idx !== -1) {
      waitingPlayers.splice(idx, 1);
    }
  });
});

// ===================================
// JOIN GAME - Match two players
// ===================================
function handleJoinGame(ws, data) {
  const { userId, username } = data;
  
  // Check if player already waiting
  if (waitingPlayers.some(p => p.userId === userId)) {
    ws.send(JSON.stringify({ type: 'ERROR', message: 'Already in queue' }));
    return;
  }
  
  // Try to match with waiting player
  if (waitingPlayers.length > 0) {
    const opponent = waitingPlayers.shift();
    
    // Create new game
    const gameId = `game_${Date.now()}`;
    const game = {
      gameId,
      player1: { userId: opponent.userId, username: opponent.username, ws: opponent.ws },
      player2: { userId, username, ws },
      words: [],
      currentTurn: opponent.userId,
      lastLetter: null,
      status: 'playing'
    };
    
    activeGames.set(gameId, game);
    
    // Notify both players
    opponent.ws.send(JSON.stringify({
      type: 'GAME_START',
      gameId,
      player1: { userId: opponent.userId, username: opponent.username },
      player2: { userId, username },
      yourTurn: true,
      message: 'Game started! You go first!'
    }));
    
    ws.send(JSON.stringify({
      type: 'GAME_START',
      gameId,
      player1: { userId: opponent.userId, username: opponent.username },
      player2: { userId, username },
      yourTurn: false,
      message: 'Game started! Opponent goes first!'
    }));
    
    console.log(`🎮 Game started: ${opponent.username} vs ${username}`);
    
  } else {
    // No opponent yet, add to waiting list
    waitingPlayers.push({ userId, username, ws });
    ws.send(JSON.stringify({
      type: 'WAITING',
      message: 'Waiting for opponent...'
    }));
    console.log(`⏳ ${username} is waiting for opponent`);
  }
}

// ===================================
// SUBMIT WORD - Validate and update game
// ===================================
async function handleSubmitWord(ws, data) {
  const { gameId, userId, username, word } = data;
  
  const game = activeGames.get(gameId);
  if (!game) {
    ws.send(JSON.stringify({ type: 'ERROR', message: 'Game not found' }));
    return;
  }
  
  // Check turn
  if (game.currentTurn !== userId) {
    ws.send(JSON.stringify({ type: 'ERROR', message: 'Not your turn!' }));
    return;
  }
  
  const wordLower = word.toLowerCase().trim();
  
  // Validate starts with last letter
  if (game.lastLetter && wordLower[0] !== game.lastLetter) {
    await endGame(game, userId, `Word must start with '${game.lastLetter.toUpperCase()}'`);
    return;
  }
  
  // Validate word exists in dictionary
  const isValid = await validateWord(wordLower);
  if (!isValid) {
    await endGame(game, userId, `'${word}' is not a valid word`);
    return;
  }
  
  // Check if word already used
  if (game.words.some(w => w.word === wordLower)) {
    await endGame(game, userId, `'${word}' was already used`);
    return;
  }
  
  // Valid word! Add to game
  game.words.push({
    word: wordLower,
    playerId: userId,
    playerName: username,
    timestamp: new Date()
  });
  
  game.lastLetter = wordLower[wordLower.length - 1];
  
  // Switch turn
  const isPlayer1 = game.player1.userId === userId;
  game.currentTurn = isPlayer1 ? game.player2.userId : game.player1.userId;
  
  // Broadcast to both players
  const updateMessage = {
    type: 'WORD_ACCEPTED',
    word: wordLower,
    playerId: userId,
    playerName: username,
    lastLetter: game.lastLetter,
    currentTurn: game.currentTurn,
    allWords: game.words
  };
  
  if (game.player1.ws.readyState === WebSocket.OPEN) {
    game.player1.ws.send(JSON.stringify({
      ...updateMessage,
      yourTurn: game.currentTurn === game.player1.userId
    }));
  }
  
  if (game.player2.ws.readyState === WebSocket.OPEN) {
    game.player2.ws.send(JSON.stringify({
      ...updateMessage,
      yourTurn: game.currentTurn === game.player2.userId
    }));
  }
  
  console.log(`✅ ${username}: ${wordLower} → ${game.lastLetter}`);
}

// ===================================
// END GAME - Winner gets 10 points
// ===================================
async function endGame(game, loserId, reason) {
  const winnerId = game.player1.userId === loserId ? game.player2.userId : game.player1.userId;
  const winner = game.player1.userId === winnerId ? game.player1 : game.player2;
  const loser = game.player1.userId === loserId ? game.player1 : game.player2;
  
  game.status = 'finished';
  
  // Update leaderboard via main backend
  try {
    await fetch('http://localhost:8080/api/scores/update', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: winnerId,
        gameType: 'word_chain',
        points: 10
      })
    });
    console.log(`🏆 ${winner.username} wins! +10 points`);
  } catch (error) {
    console.error('❌ Leaderboard update failed:', error.message);
  }
  
  // Notify both players
  const gameOverMessage = {
    type: 'GAME_OVER',
    winner: { userId: winnerId, username: winner.username },
    loser: { userId: loserId, username: loser.username },
    reason,
    totalWords: game.words.length,
    allWords: game.words
  };
  
  if (game.player1.ws.readyState === WebSocket.OPEN) {
    game.player1.ws.send(JSON.stringify({
      ...gameOverMessage,
      youWon: winnerId === game.player1.userId
    }));
  }
  
  if (game.player2.ws.readyState === WebSocket.OPEN) {
    game.player2.ws.send(JSON.stringify({
      ...gameOverMessage,
      youWon: winnerId === game.player2.userId
    }));
  }
  
  // Clean up
  activeGames.delete(game.gameId);
}

// ===================================
// LEAVE GAME
// ===================================
function handleLeaveGame(ws, data) {
  const { gameId, userId } = data;
  const game = activeGames.get(gameId);
  
  if (game) {
    endGame(game, userId, 'Player left the game');
  }
}

// ===================================
// HEALTH CHECK
// ===================================
app.get('/health', (req, res) => {
  res.json({
    status: 'running',
    activeGames: activeGames.size,
    waitingPlayers: waitingPlayers.length
  });
});

// ===================================
// START SERVER
// ===================================
const PORT = 8085;
server.listen(PORT, () => {
  console.log(`🎮 Word Chain Game running on port ${PORT}`);
  console.log(`🔌 WebSocket: ws://localhost:${PORT}`);
  console.log(`📚 Dictionary: dictionaryapi.dev (gRPC-ready)`);
  console.log(`📊 Leaderboard: http://localhost:8080/api/scores/update`);
});