'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';

// Type color map for visual distinction (no images, just colors)
const TYPE_COLORS = {
  Fire:     { bg: 'bg-red-900',    border: 'border-red-500',    text: 'text-red-300',    badge: 'bg-red-600'    },
  Water:    { bg: 'bg-blue-900',   border: 'border-blue-500',   text: 'text-blue-300',   badge: 'bg-blue-600'   },
  Grass:    { bg: 'bg-green-900',  border: 'border-green-500',  text: 'text-green-300',  badge: 'bg-green-600'  },
  Electric: { bg: 'bg-yellow-900', border: 'border-yellow-500', text: 'text-yellow-300', badge: 'bg-yellow-600' },
  Psychic:  { bg: 'bg-pink-900',   border: 'border-pink-500',   text: 'text-pink-300',   badge: 'bg-pink-600'   },
  Fighting: { bg: 'bg-orange-900', border: 'border-orange-500', text: 'text-orange-300', badge: 'bg-orange-600' },
  Rock:     { bg: 'bg-stone-800',  border: 'border-stone-500',  text: 'text-stone-300',  badge: 'bg-stone-600'  },
  Ice:      { bg: 'bg-cyan-900',   border: 'border-cyan-500',   text: 'text-cyan-300',   badge: 'bg-cyan-600'   },
  Dragon:   { bg: 'bg-purple-900', border: 'border-purple-500', text: 'text-purple-300', badge: 'bg-purple-600' },
  Dark:     { bg: 'bg-gray-900',   border: 'border-gray-500',   text: 'text-gray-300',   badge: 'bg-gray-600'   },
  Steel:    { bg: 'bg-slate-800',  border: 'border-slate-400',  text: 'text-slate-300',  badge: 'bg-slate-500'  },
  Normal:   { bg: 'bg-neutral-800',border: 'border-neutral-500',text: 'text-neutral-300',badge: 'bg-neutral-600'},
};

function typeStyle(type) {
  return TYPE_COLORS[type] || TYPE_COLORS['Normal'];
}

function PokemonCard({ card, selected, onSelect, disabled }) {
  const s = typeStyle(card.type);
  return (
    <div
      onClick={() => !disabled && onSelect && onSelect(card)}
      className={`
        relative rounded-lg p-3 border-2 cursor-pointer transition-all text-sm w-full max-w-[160px]
        ${s.bg} ${selected ? 'border-white scale-105 shadow-lg shadow-white/20' : s.border}
        ${disabled ? 'opacity-50 cursor-not-allowed' : 'hover:scale-105 hover:border-white'}
      `}
    >
      {selected && (
        <div className="absolute -top-2 -right-2 bg-green-500 rounded-full w-5 h-5 flex items-center justify-center text-xs font-bold">✓</div>
      )}
      <div className="font-bold text-white truncate">{card.name}</div>
      <div className={`inline-block px-1.5 py-0.5 rounded text-xs font-semibold text-white mt-1 ${s.badge}`}>{card.type}</div>
      <div className="mt-2 space-y-0.5 text-xs">
        <div className="text-gray-300">⚔️ ATK: <span className="text-white font-bold">{card.attack}</span></div>
        <div className="text-red-400">❌ Weak: <span className="text-white">{card.weakness}</span></div>
        <div className="text-green-400">🛡️ Resist: <span className="text-white">{card.resistance}</span></div>
      </div>
    </div>
  );
}

export default function PokemonGame() {
  const router = useRouter();
  const [user, setUser]           = useState(null);
  const wsRef                     = useRef(null);
  const [gameState, setGameState] = useState('idle');   // idle|waiting|playing|finished
  const [gameData, setGameData]   = useState(null);     // { gameId, player1, player2, yourHand, opponentName }
  const [myHand, setMyHand]       = useState([]);
  const [selectedCard, setSelectedCard] = useState(null);
  const [locked, setLocked]       = useState(false);
  const [roundResult, setRoundResult] = useState(null);
  const [scores, setScores]       = useState({ p1: 0, p2: 0 });
  const [timer, setTimer]         = useState(15);
  const [history, setHistory]     = useState([]);
  const [finalResult, setFinalResult] = useState(null);
  const timerRef                  = useRef(null);

  useEffect(() => {
    const u = localStorage.getItem('user');
    if (!u) { router.push('/login'); return; }
    setUser(JSON.parse(u));
  }, []);

  // Countdown timer for selection
  const startCountdown = useCallback(() => {
    setTimer(15);
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setTimer(prev => {
        if (prev <= 1) { clearInterval(timerRef.current); return 0; }
        return prev - 1;
      });
    }, 1000);
  }, []);

  const stopCountdown = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
  }, []);

  // Handle all server messages
  const handleMsg = useCallback((data) => {
    switch (data.type) {

      case 'WAITING':
        setGameState('waiting');
        break;

      case 'GAME_START':
        setGameState('playing');
        setGameData(data);
        setMyHand(data.yourHand);
        setScores({ p1: 0, p2: 0 });
        setHistory([]);
        setRoundResult(null);
        setSelectedCard(null);
        setLocked(false);
        break;

      case 'ROUND_START':
        setRoundResult(null);
        setSelectedCard(null);
        setLocked(false);
        startCountdown();
        break;

      case 'CARD_SELECTED':
        setLocked(true);
        stopCountdown();
        break;

      case 'ROUND_RESULT': {
        stopCountdown();
        setRoundResult(data);
        setScores({ p1: data.p1Wins, p2: data.p2Wins });
        // Remove the used card from hand
        setMyHand(prev => {
          // Figure out which card was used (the one we selected or first)
          const usedCardName = data.p1Card?.name; // simplified — remove by selection
          return prev.filter((_, idx) => idx !== 0 || selectedCard);
        });
        // Add to history
        setHistory(prev => [...prev, {
          round: data.round,
          p1Card: data.p1Card,
          p2Card: data.p2Card,
          p1Damage: data.p1Damage,
          p2Damage: data.p2Damage,
          roundWinner: data.roundWinner,
          p1TimedOut: data.p1TimedOut,
          p2TimedOut: data.p2TimedOut,
        }]);
        setSelectedCard(null);
        setLocked(false);
        break;
      }

      case 'GAME_OVER':
        stopCountdown();
        setGameState('finished');
        setFinalResult(data);
        break;
    }
  }, [startCountdown, stopCountdown, selectedCard]);

  function connect(user) {
    const ws = new WebSocket('ws://localhost:8086');
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'JOIN_GAME', userId: user.id, username: user.username }));
    };
    ws.onmessage = (e) => handleMsg(JSON.parse(e.data));
    ws.onclose = () => { wsRef.current = null; };
    ws.onerror = () => console.error('WS error');
  }

  function joinGame() {
    if (!user) return;
    connect(user);
  }

  function selectCard(card) {
    if (locked || gameState !== 'playing') return;
    setSelectedCard(card);

    wsRef.current?.send(JSON.stringify({
      type:   'SELECT_CARD',
      gameId: gameData.gameId,
      userId: user.id,
      cardId: card.id
    }));
    setLocked(true);
    stopCountdown();
  }

  function leaveGame() {
    if (wsRef.current && gameData) {
      wsRef.current.send(JSON.stringify({ type: 'LEAVE_GAME', gameId: gameData.gameId, userId: user.id }));
    }
    wsRef.current?.close();
    setGameState('idle');
    setGameData(null);
    setMyHand([]);
    setHistory([]);
    setFinalResult(null);
    setRoundResult(null);
    stopCountdown();
  }

  if (!user) return null;

  // ── IDLE ──
  if (gameState === 'idle') return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-6">
      <div className="text-center max-w-md">
        <div className="text-6xl mb-4">🎴</div>
        <h1 className="text-4xl font-bold text-white mb-3">Pokemon Card Battle</h1>
        <p className="text-gray-400 mb-2">10 cards each. Both players pick a card simultaneously.</p>
        <p className="text-gray-400 mb-2">Type matchups determine damage. Most rounds won after 10 rounds wins!</p>
        <p className="text-gray-400 mb-8 text-sm">15 seconds to pick — or your first card is auto-selected.</p>
        <button onClick={joinGame}
          className="px-8 py-3 bg-yellow-500 hover:bg-yellow-400 text-black font-bold rounded-lg text-lg">
          Find Opponent
        </button>
        <button onClick={() => router.push('/dashboard')}
          className="block mt-4 text-gray-500 hover:text-gray-300 text-sm mx-auto">
          ← Back to Dashboard
        </button>
      </div>
    </div>
  );

  // ── WAITING ──
  if (gameState === 'waiting') return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-6">
      <div className="text-center">
        <div className="text-5xl mb-4 animate-bounce">⏳</div>
        <h2 className="text-2xl font-bold text-white mb-4">Waiting for opponent...</h2>
        <p className="text-gray-400 mb-8">You will get 10 random cards when they join!</p>
        <button onClick={leaveGame} className="px-6 py-2 bg-red-700 hover:bg-red-600 text-white rounded-lg">
          Cancel
        </button>
      </div>
    </div>
  );

  // ── FINISHED ──
  if (gameState === 'finished' && finalResult) {
    const isMe = (finalResult.winner === 'player1' && gameData?.player1?.userId === user.id)
              || (finalResult.winner === 'player2' && gameData?.player2?.userId === user.id);
    return (
      <div className="min-h-screen bg-slate-900 p-6">
        <div className="max-w-2xl mx-auto">
          <div className="text-center mb-8">
            <div className="text-6xl mb-3">{finalResult.winner === 'tie' ? '🤝' : isMe ? '🏆' : '💀'}</div>
            <h1 className="text-4xl font-bold text-white mb-2">
              {finalResult.winner === 'tie' ? "It's a Tie!" : isMe ? 'You Win!' : 'You Lose!'}
            </h1>
            <div className="text-xl text-gray-300 mb-1">
              Final Score: <span className="text-white font-bold">{finalResult.p1Wins}</span>
              <span className="text-gray-500 mx-2">vs</span>
              <span className="text-white font-bold">{finalResult.p2Wins}</span>
            </div>
            {isMe && <div className="text-yellow-400 font-bold mt-2">+10 Points Added! 🎯</div>}
          </div>

          {/* Round history */}
          <div className="bg-slate-800 rounded-xl p-4 mb-6 border border-slate-700">
            <h3 className="text-white font-bold mb-3">Round History</h3>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {history.map((r, i) => (
                <div key={i} className={`flex items-center justify-between p-2 rounded text-sm
                  ${r.roundWinner === 'tie' ? 'bg-slate-700' :
                    ((r.roundWinner === 'player1' && gameData?.player1?.userId === user.id) ||
                     (r.roundWinner === 'player2' && gameData?.player2?.userId === user.id))
                    ? 'bg-green-900/40' : 'bg-red-900/40'}`}>
                  <span className="text-gray-400">Rd {r.round}</span>
                  <span className="text-white">{r.p1Card?.name} <span className="text-gray-400">({r.p1Damage}dmg)</span></span>
                  <span className="text-gray-500">vs</span>
                  <span className="text-white">{r.p2Card?.name} <span className="text-gray-400">({r.p2Damage}dmg)</span></span>
                  <span className={r.roundWinner === 'tie' ? 'text-gray-400' : r.roundWinner === 'player1' ? 'text-green-400' : 'text-red-400'}>
                    {r.roundWinner === 'tie' ? 'TIE' : r.roundWinner === 'player1' ? 'P1 ✓' : 'P2 ✓'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex gap-4">
            <button onClick={() => { setGameState('idle'); setFinalResult(null); setHistory([]); }}
              className="flex-1 py-3 bg-yellow-500 hover:bg-yellow-400 text-black font-bold rounded-lg">
              Play Again
            </button>
            <button onClick={() => router.push('/dashboard')}
              className="flex-1 py-3 bg-slate-700 hover:bg-slate-600 text-white rounded-lg">
              Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── PLAYING ──
  const myIsP1 = gameData?.player1?.userId === user.id;
  const myWins  = myIsP1 ? scores.p1 : scores.p2;
  const oppWins = myIsP1 ? scores.p2 : scores.p1;
  const currentRound = history.length + 1;

  return (
    <div className="min-h-screen bg-slate-900 p-4">
      <div className="max-w-5xl mx-auto">

        {/* Header scoreboard */}
        <div className="flex items-center justify-between mb-4 bg-slate-800 rounded-xl p-4 border border-slate-700">
          <div className="text-center">
            <div className="text-xs text-gray-400">You</div>
            <div className="text-white font-bold">{user.username}</div>
            <div className="text-3xl font-bold text-green-400">{myWins}</div>
          </div>
          <div className="text-center">
            <div className="text-gray-400 text-sm">Round</div>
            <div className="text-2xl font-bold text-white">{Math.min(currentRound, 10)}/10</div>
            {!locked && gameState === 'playing' && (
              <div className={`text-lg font-bold ${timer <= 4 ? 'text-red-400 animate-pulse' : 'text-yellow-400'}`}>
                ⏱ {timer}s
              </div>
            )}
            {locked && <div className="text-green-400 text-sm">✓ Locked</div>}
          </div>
          <div className="text-center">
            <div className="text-xs text-gray-400">Opponent</div>
            <div className="text-white font-bold">{gameData?.opponentName}</div>
            <div className="text-3xl font-bold text-red-400">{oppWins}</div>
          </div>
        </div>

        {/* Round result panel */}
        {roundResult && (
          <div className="mb-4 bg-slate-800 rounded-xl p-4 border border-slate-600">
            <h3 className="text-white font-bold mb-3 text-center">Round {roundResult.round} Result</h3>
            <div className="grid grid-cols-3 gap-4 items-center text-center">
              <div>
                <div className="font-bold text-white">{roundResult.p1Card?.name}</div>
                <div className={`text-xs ${typeStyle(roundResult.p1Card?.type).text}`}>{roundResult.p1Card?.type}</div>
                <div className="text-2xl font-bold text-orange-400">{roundResult.p1Damage} dmg</div>
                {roundResult.p1TimedOut && <div className="text-xs text-red-400">⏱ Auto-selected</div>}
              </div>
              <div>
                <div className={`text-lg font-bold ${roundResult.roundWinner === 'tie' ? 'text-gray-400' : roundResult.roundWinner === 'player1' ? 'text-yellow-400' : 'text-yellow-400'}`}>
                  {roundResult.roundWinner === 'tie' ? '🤝 Tie' : roundResult.roundWinner === 'player1' ? '← Wins' : 'Wins →'}
                </div>
              </div>
              <div>
                <div className="font-bold text-white">{roundResult.p2Card?.name}</div>
                <div className={`text-xs ${typeStyle(roundResult.p2Card?.type).text}`}>{roundResult.p2Card?.type}</div>
                <div className="text-2xl font-bold text-orange-400">{roundResult.p2Damage} dmg</div>
                {roundResult.p2TimedOut && <div className="text-xs text-red-400">⏱ Auto-selected</div>}
              </div>
            </div>
          </div>
        )}

        {/* Selection prompt */}
        {!locked && !roundResult && (
          <div className="text-center mb-3 text-yellow-400 font-bold animate-pulse">
            ⚡ Select your card now!
          </div>
        )}
        {locked && (
          <div className="text-center mb-3 text-green-400 font-bold">
            ✅ Card locked in! Waiting for opponent...
          </div>
        )}

        {/* My hand */}
        <div className="mb-4">
          <div className="text-sm text-gray-400 mb-2">Your Hand ({myHand.length} cards)</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {myHand.map((card) => (
              <div key={card.id} style={{ width: 'calc(20% - 7px)', minWidth: 0 }}>
              <PokemonCard
                card={card}
                selected={selectedCard?.id === card.id}
                onSelect={selectCard}
                disabled={locked}
              />
              </div>
            ))}
            {myHand.length === 0 && (
              <div className="text-gray-500 text-center py-4 w-full">No cards left</div>
            )}
          </div>
        </div>

        {/* Mini round history */}
        {history.length > 0 && (
          <div className="bg-slate-800 rounded-xl p-3 border border-slate-700">
            <div className="text-xs text-gray-400 mb-2">Previous Rounds</div>
            <div className="flex flex-wrap gap-2">
              {history.map((r, i) => (
                <div key={i} className={`text-xs px-2 py-1 rounded ${
                  r.roundWinner === 'tie' ? 'bg-slate-600 text-gray-300'
                  : ((r.roundWinner === 'player1' && myIsP1) || (r.roundWinner === 'player2' && !myIsP1))
                    ? 'bg-green-900 text-green-300' : 'bg-red-900 text-red-300'
                }`}>
                  R{r.round}: {((r.roundWinner === 'player1' && myIsP1) || (r.roundWinner === 'player2' && !myIsP1)) ? '✓' : r.roundWinner === 'tie' ? '=' : '✗'}
                </div>
              ))}
            </div>
          </div>
        )}

        <button onClick={leaveGame}
          className="mt-4 w-full py-2 bg-red-900/30 hover:bg-red-900/50 text-red-400 rounded-lg text-sm">
          Leave Game
        </button>

      </div>
    </div>
  );
}