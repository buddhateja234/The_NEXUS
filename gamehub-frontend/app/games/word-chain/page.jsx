'use client';

import { useState, useEffect } from 'react';

export default function WordChainGame() {
  const [user, setUser] = useState(null);
  const [ws, setWs] = useState(null);
  const [gameState, setGameState] = useState('idle'); // idle, waiting, playing, finished
  const [gameData, setGameData] = useState(null);
  const [currentWord, setCurrentWord] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const userData = localStorage.getItem('user');
    if (userData) {
      try {
        setUser(JSON.parse(userData));
      } catch (err) {
        console.error('Invalid user data');
      }
    }
  }, []);

  const connectAndJoin = () => {
    const socket = new WebSocket('ws://localhost:8085');
    
    socket.onopen = () => {
      console.log('✅ Connected to Word Chain server');
      socket.send(JSON.stringify({
        type: 'JOIN_GAME',
        userId: user.id,
        username: user.username
      }));
      setWs(socket);
    };
    
    socket.onmessage = (event) => {
      const data = JSON.parse(event.data);
      handleServerMessage(data);
    };
    
    socket.onclose = () => {
      console.log('❌ Disconnected');
      setWs(null);
    };
    
    socket.onerror = (error) => {
      console.error('WebSocket error:', error);
      setError('Connection failed');
    };
  };

  const handleServerMessage = (data) => {
    console.log('📨', data.type);
    
    switch (data.type) {
      case 'WAITING':
        setGameState('waiting');
        setGameData({ message: data.message });
        break;
        
      case 'GAME_START':
        setGameState('playing');
        setGameData({
          gameId: data.gameId,
          player1: data.player1,
          player2: data.player2,
          yourTurn: data.yourTurn,
          allWords: [],
          lastLetter: null
        });
        setError('');
        break;
        
      case 'WORD_ACCEPTED':
        setGameData(prev => ({
          ...prev,
          lastLetter: data.lastLetter,
          currentTurn: data.currentTurn,
          yourTurn: data.yourTurn,
          allWords: data.allWords
        }));
        setCurrentWord('');
        setError('');
        break;
        
      case 'GAME_OVER':
        setGameState('finished');
        setGameData(prev => ({ ...prev, ...data }));
        break;
        
      case 'ERROR':
        setError(data.message);
        break;
    }
  };

  const submitWord = () => {
    if (!currentWord.trim()) {
      setError('Enter a word!');
      return;
    }
    
    if (!gameData.yourTurn) {
      setError('Not your turn!');
      return;
    }
    
    ws.send(JSON.stringify({
      type: 'SUBMIT_WORD',
      gameId: gameData.gameId,
      userId: user.id,
      username: user.username,
      word: currentWord.trim()
    }));
    
    setError('');
  };

  const leaveGame = () => {
    if (ws && gameData) {
      ws.send(JSON.stringify({
        type: 'LEAVE_GAME',
        gameId: gameData.gameId,
        userId: user.id
      }));
      ws.close();
    }
    resetGame();
  };

  const resetGame = () => {
    if (ws) ws.close();
    setGameState('idle');
    setGameData(null);
    setCurrentWord('');
    setError('');
  };

  if (!user) {
    return (
      <div style={styles.container}>
        <div style={styles.card}>
          <p style={styles.text}>Please login to play Word Chain</p>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <div style={styles.mainCard}>
        
        {/* Header */}
        <div style={styles.header}>
          <h1 style={styles.title}>🔤 Word Chain</h1>
          <p style={styles.subtitle}>Chain words by starting with the last letter</p>
        </div>

        {/* IDLE - Join Game */}
        {gameState === 'idle' && (
          <div style={styles.centerContent}>
            <h2 style={styles.heading}>Ready to Play?</h2>
            <p style={styles.textSecondary}>First player says any word. Next word must start with the last letter!</p>
            <button onClick={connectAndJoin} style={styles.primaryButton}>
              Find Opponent
            </button>
          </div>
        )}

        {/* WAITING */}
        {gameState === 'waiting' && gameData && (
          <div style={styles.centerContent}>
            <div style={styles.emoji}>⏳</div>
            <h2 style={styles.heading}>{gameData.message}</h2>
            <p style={styles.textSecondary}>You go first!</p>
            <button onClick={leaveGame} style={styles.dangerButton}>
              Cancel
            </button>
          </div>
        )}

        {/* PLAYING */}
        {gameState === 'playing' && gameData && (
          <div>
            {/* Players */}
            <div style={styles.playersContainer}>
              <div style={styles.playerBox}>
                <div style={styles.playerLabel}>Player 1</div>
                <div style={styles.playerName}>{gameData.player1.username}</div>
              </div>
              <div style={styles.playerBox}>
                <div style={styles.playerLabel}>Player 2</div>
                <div style={styles.playerName}>{gameData.player2.username}</div>
              </div>
            </div>

            {/* Next Letter */}
            {gameData.lastLetter && (
              <div style={styles.letterBox}>
                <div style={styles.letterLabel}>Next word must start with:</div>
                <div style={styles.letter}>{gameData.lastLetter.toUpperCase()}</div>
              </div>
            )}

            {/* Word Chain */}
            <div style={styles.section}>
              <div style={styles.sectionLabel}>
                Word Chain ({gameData.allWords?.length || 0} words)
              </div>
              <div style={styles.wordList}>
                {gameData.allWords && gameData.allWords.length > 0 ? (
                  gameData.allWords.map((wordObj, idx) => (
                    <div
                      key={idx}
                      style={{
                        ...styles.wordItem,
                        backgroundColor: wordObj.playerId === user.id ? '#1e3a8a' : '#374151'
                      }}
                    >
                      <strong>{wordObj.playerName}:</strong> {wordObj.word}
                    </div>
                  ))
                ) : (
                  <div style={styles.emptyState}>
                    First player can say any word!
                  </div>
                )}
              </div>
            </div>

            {/* Turn Indicator */}
            <div style={{
              ...styles.turnIndicator,
              color: gameData.yourTurn ? '#22c55e' : '#eab308'
            }}>
              {gameData.yourTurn ? '🟢 Your Turn' : '⏳ Opponent\'s Turn'}
            </div>

            {/* Input */}
            <div style={styles.inputContainer}>
              <input
                type="text"
                value={currentWord}
                onChange={(e) => setCurrentWord(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && submitWord()}
                placeholder="Type your word..."
                disabled={!gameData.yourTurn}
                style={{
                  ...styles.input,
                  backgroundColor: gameData.yourTurn ? '#1e293b' : '#4b5563',
                  cursor: gameData.yourTurn ? 'text' : 'not-allowed'
                }}
              />
              <button
                onClick={submitWord}
                disabled={!gameData.yourTurn}
                style={{
                  ...styles.sendButton,
                  backgroundColor: gameData.yourTurn ? '#9333ea' : '#4b5563',
                  cursor: gameData.yourTurn ? 'pointer' : 'not-allowed'
                }}
              >
                Send
              </button>
            </div>
            
            {error && (
              <div style={styles.errorText}>⚠️ {error}</div>
            )}

            {/* Leave */}
            <button onClick={leaveGame} style={styles.leaveButton}>
              Leave Game
            </button>
          </div>
        )}

        {/* FINISHED */}
        {gameState === 'finished' && gameData && (
          <div style={styles.centerContent}>
            <div style={styles.emojiLarge}>
              {gameData.youWon ? '🎉' : '😢'}
            </div>
            <h2 style={styles.heading}>
              {gameData.youWon ? 'You Won!' : 'You Lost!'}
            </h2>
            <p style={styles.textSecondary}>
              Winner: <strong>{gameData.winner.username}</strong>
            </p>
            <p style={styles.textMuted}>{gameData.reason}</p>
            
            {/* Word List */}
            <div style={styles.finalWordList}>
              <div style={styles.sectionLabel}>
                Chain ({gameData.totalWords} words):
              </div>
              {gameData.allWords.map((wordObj, idx) => (
                <div key={idx} style={styles.finalWord}>
                  {idx + 1}. {wordObj.word} <span style={{ color: '#6b7280' }}>({wordObj.playerName})</span>
                </div>
              ))}
            </div>

            {/* Points */}
            {gameData.youWon && (
              <div style={styles.pointsText}>
                +10 Points Added! 🎯
              </div>
            )}
            
            <button onClick={resetGame} style={styles.primaryButton}>
              Play Again
            </button>
          </div>
        )}

        {/* Rules */}
        <div style={styles.rulesBox}>
          <h3 style={styles.rulesTitle}>📜 Rules:</h3>
          <ul style={styles.rulesList}>
            <li>First player says any valid English word</li>
            <li>Next word must start with the last letter of previous word</li>
            <li>Words cannot be repeated</li>
            <li>Invalid word = you lose, opponent gets +10 points</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

// ===================================
// INLINE STYLES (No external CSS needed)
// ===================================
const styles = {
  container: {
    minHeight: '100vh',
    backgroundColor: '#0f172a',
    padding: '24px',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center'
  },
  mainCard: {
    maxWidth: '600px',
    width: '100%'
  },
  card: {
    backgroundColor: '#1e293b',
    borderRadius: '8px',
    padding: '32px',
    border: '1px solid #334155'
  },
  header: {
    backgroundColor: '#1e293b',
    borderRadius: '8px',
    padding: '24px',
    marginBottom: '24px',
    border: '2px solid #9333ea'
  },
  title: {
    fontSize: '28px',
    fontWeight: 'bold',
    color: 'white',
    margin: '0 0 8px 0'
  },
  subtitle: {
    fontSize: '14px',
    color: '#9ca3af',
    margin: 0
  },
  centerContent: {
    backgroundColor: '#1e293b',
    borderRadius: '8px',
    padding: '32px',
    textAlign: 'center',
    border: '1px solid #475569'
  },
  heading: {
    fontSize: '24px',
    fontWeight: 'bold',
    color: 'white',
    marginBottom: '16px'
  },
  text: {
    color: 'white',
    fontSize: '18px'
  },
  textSecondary: {
    color: '#9ca3af',
    fontSize: '14px',
    marginBottom: '24px'
  },
  textMuted: {
    color: '#6b7280',
    fontSize: '14px',
    marginBottom: '16px'
  },
  emoji: {
    fontSize: '48px',
    marginBottom: '16px',
    animation: 'pulse 2s infinite'
  },
  emojiLarge: {
    fontSize: '64px',
    marginBottom: '16px'
  },
  primaryButton: {
    padding: '12px 32px',
    backgroundColor: '#9333ea',
    color: 'white',
    border: 'none',
    borderRadius: '8px',
    fontSize: '16px',
    fontWeight: 'bold',
    cursor: 'pointer'
  },
  dangerButton: {
    padding: '8px 24px',
    backgroundColor: '#dc2626',
    color: 'white',
    border: 'none',
    borderRadius: '8px',
    fontSize: '14px',
    cursor: 'pointer'
  },
  playersContainer: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '16px',
    marginBottom: '16px'
  },
  playerBox: {
    backgroundColor: '#0f172a',
    padding: '12px',
    borderRadius: '8px'
  },
  playerLabel: {
    fontSize: '12px',
    color: '#6b7280'
  },
  playerName: {
    color: 'white',
    fontWeight: 'bold'
  },
  letterBox: {
    backgroundColor: 'rgba(147, 51, 234, 0.2)',
    border: '2px solid #9333ea',
    borderRadius: '8px',
    padding: '16px',
    marginBottom: '16px',
    textAlign: 'center'
  },
  letterLabel: {
    fontSize: '12px',
    color: '#9ca3af',
    marginBottom: '4px'
  },
  letter: {
    fontSize: '36px',
    fontWeight: 'bold',
    color: '#c084fc'
  },
  section: {
    marginBottom: '16px'
  },
  sectionLabel: {
    fontSize: '12px',
    color: '#6b7280',
    marginBottom: '8px'
  },
  wordList: {
    backgroundColor: '#0f172a',
    borderRadius: '8px',
    padding: '12px',
    height: '180px',
    overflowY: 'auto'
  },
  wordItem: {
    marginBottom: '8px',
    padding: '8px',
    borderRadius: '4px',
    fontSize: '14px',
    color: '#e5e7eb'
  },
  emptyState: {
    color: '#6b7280',
    textAlign: 'center',
    paddingTop: '60px',
    fontSize: '14px'
  },
  turnIndicator: {
    textAlign: 'center',
    fontWeight: 'bold',
    marginBottom: '12px',
    fontSize: '16px'
  },
  inputContainer: {
    display: 'flex',
    gap: '8px',
    marginBottom: '12px'
  },
  input: {
    flex: 1,
    padding: '12px 16px',
    borderRadius: '8px',
    border: '2px solid #475569',
    color: 'white',
    fontSize: '14px',
    outline: 'none'
  },
  sendButton: {
    padding: '12px 24px',
    borderRadius: '8px',
    border: 'none',
    color: 'white',
    fontWeight: 'bold',
    fontSize: '14px'
  },
  errorText: {
    color: '#f87171',
    fontSize: '14px',
    marginTop: '8px',
    marginBottom: '8px'
  },
  leaveButton: {
    width: '100%',
    padding: '8px',
    backgroundColor: 'transparent',
    color: '#f87171',
    border: 'none',
    borderRadius: '8px',
    fontSize: '14px',
    cursor: 'pointer'
  },
  finalWordList: {
    backgroundColor: '#0f172a',
    borderRadius: '8px',
    padding: '12px',
    marginBottom: '16px',
    maxHeight: '120px',
    overflowY: 'auto',
    textAlign: 'left'
  },
  finalWord: {
    fontSize: '14px',
    color: '#d1d5db',
    marginBottom: '4px'
  },
  pointsText: {
    color: '#22c55e',
    fontWeight: 'bold',
    fontSize: '18px',
    marginBottom: '16px'
  },
  rulesBox: {
    backgroundColor: '#1e293b',
    borderRadius: '8px',
    padding: '16px',
    marginTop: '16px',
    border: '1px solid #374151'
  },
  rulesTitle: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: '14px',
    marginBottom: '8px'
  },
  rulesList: {
    fontSize: '12px',
    color: '#9ca3af',
    lineHeight: '1.6',
    paddingLeft: '20px',
    margin: 0
  }
};