'use client';

import { useState, useEffect } from 'react';

const CARD_TYPES = {
  MAGE: {
    name: 'Mage',
    attack: 35,
    defense: 20,
    health: 80,
    ability: 'AOE',
    icon: '🧙',
    color: 'bg-purple-600',
    description: 'AOE damage to adjacent'
  },
  ARCHER: {
    name: 'Archer',
    attack: 55,
    defense: 15,
    health: 70,
    ability: 'PIERCE',
    icon: '🏹',
    color: 'bg-green-600',
    description: 'Ignores 50% defense'
  },
  WARRIOR: {
    name: 'Warrior',
    attack: 40,
    defense: 35,
    health: 100,
    ability: 'BLOCK',
    icon: '⚔️',
    color: 'bg-red-600',
    description: 'Reduces damage taken'
  }
};

export default function TacticalBattle3x3() {
  const [user, setUser] = useState(null);
  const [availableRoles, setAvailableRoles] = useState([]);
  const [selectedCardType, setSelectedCardType] = useState(null);
  const [placedCards, setPlacedCards] = useState([]);
  const [battleResult, setBattleResult] = useState(null);
  const [currentLogIndex, setCurrentLogIndex] = useState(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const userData = localStorage.getItem('user');
    if (userData) {
      setUser(JSON.parse(userData));
      fetchSetup();
    }
  }, []);

  const fetchSetup = async () => {
    try {
      const response = await fetch('http://localhost:8084/api/game/setup');
      const data = await response.json();
      setAvailableRoles(data.availableRoles);
    } catch (error) {
      console.error('Error:', error);
    }
  };

  const handleCellClick = (row, col) => {
    if (!selectedCardType) {
      alert('Select a card type first!');
      return;
    }

    // Check if already occupied
    if (placedCards.some(c => c.row === row && c.col === col)) {
      alert('Position already occupied!');
      return;
    }

    // Check if already placed 2 cards
    if (placedCards.length >= 2) {
      alert('You can only place 2 cards!');
      return;
    }

    setPlacedCards([...placedCards, {
      cardType: selectedCardType,
      row,
      col
    }]);
  };

  const removeCard = (row, col) => {
    setPlacedCards(placedCards.filter(c => !(c.row === row && c.col === col)));
  };

  const startBattle = async () => {
    if (placedCards.length !== 2) {
      alert('Place exactly 2 cards!');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('http://localhost:8084/api/game/battle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          username: user.username,
          userCards: placedCards
        })
      });

      const result = await response.json();
      if (response.ok) {
        setBattleResult(result);
        setCurrentLogIndex(0);
      } else {
        alert(result.error);
      }
    } catch (error) {
      alert('Battle failed!');
    } finally {
      setLoading(false);
    }
  };

  const resetGame = () => {
    setPlacedCards([]);
    setBattleResult(null);
    setCurrentLogIndex(0);
    setSelectedCardType(null);
    fetchSetup();
  };

  const nextLog = () => {
    if (currentLogIndex < battleResult.battleLog.length - 1) {
      setCurrentLogIndex(currentLogIndex + 1);
    }
  };

  const prevLog = () => {
    if (currentLogIndex > 0) {
      setCurrentLogIndex(currentLogIndex - 1);
    }
  };

  const renderGrid = (showBotCards = false) => {
    const grid = Array(3).fill(null).map(() => Array(3).fill(null));

    // Place user cards
    placedCards.forEach(card => {
      grid[card.row][card.col] = {
        ...card,
        owner: 'user'
      };
    });

    // Place bot cards if showing result
    if (showBotCards && battleResult) {
      battleResult.botCards.forEach(card => {
        grid[card.row][card.col] = {
          ...card,
          owner: 'bot'
        };
      });
    }

    return (
      <div className="grid grid-cols-3 gap-3">
        {grid.map((row, rowIdx) =>
          row.map((cell, colIdx) => {
            const cardInfo = cell ? CARD_TYPES[cell.cardType] : null;
            const isUserCard = cell?.owner === 'user';
            const isBotCard = cell?.owner === 'bot';

            return (
              <div
                key={`${rowIdx}-${colIdx}`}
                onClick={() => !battleResult && handleCellClick(rowIdx, colIdx)}
                className={`
                  h-28 border-2 rounded-xl flex flex-col items-center justify-center
                  transition-all cursor-pointer
                  ${cardInfo
                    ? isUserCard
                      ? 'bg-blue-600 border-blue-400 hover:bg-blue-700'
                      : 'bg-red-600 border-red-400'
                    : 'border-slate-600 bg-slate-800 hover:bg-slate-700'
                  }
                `}
              >
                {cardInfo ? (
                  <div
                    className="text-center"
                    onClick={(e) => {
                      if (isUserCard && !battleResult) {
                        e.stopPropagation();
                        removeCard(rowIdx, colIdx);
                      }
                    }}
                  >
                    <div className="text-5xl mb-1">{cardInfo.icon}</div>
                    <div className="text-white text-xs font-bold">{cardInfo.name}</div>
                  </div>
                ) : (
                  <div className="text-gray-500 text-xs">
                    [{rowIdx}, {colIdx}]
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    );
  };

  const renderFinalGrid = () => {
    if (!battleResult) return null;

    return (
      <div className="grid grid-cols-3 gap-3">
        {battleResult.finalGrid.map((row, rowIdx) =>
          row.map((cell, colIdx) => {
            return (
              <div
                key={`${rowIdx}-${colIdx}`}
                className={`
                  h-28 border-2 rounded-xl flex flex-col items-center justify-center
                  ${cell
                    ? cell.alive
                      ? cell.owner === 'user'
                        ? 'bg-blue-600 border-blue-400'
                        : 'bg-red-600 border-red-400'
                      : 'bg-gray-800 border-gray-600 opacity-50'
                    : 'bg-slate-800 border-slate-600'
                  }
                `}
              >
                {cell && (
                  <>
                    <div className="text-4xl mb-1">{cell.icon}</div>
                    <div className={`text-xs font-bold ${cell.alive ? 'text-green-400' : 'text-red-400'}`}>
                      {cell.health}
                    </div>
                    {!cell.alive && <div className="text-red-500 text-xl">💀</div>}
                  </>
                )}
              </div>
            );
          })
        )}
      </div>
    );
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="text-white text-xl">Please login to play</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 p-6">
      <div className="max-w-5xl mx-auto">
        <h1 className="text-5xl font-bold text-center text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-600 mb-8">
          ⚔️ Tactical Battle - 3x3
        </h1>

        {!battleResult ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Card Selection */}
            <div>
              <h2 className="text-2xl font-bold text-white mb-4">
                Your Cards ({placedCards.length}/2)
              </h2>

              <div className="space-y-3 mb-6">
                {availableRoles.map((role) => (
                  <button
                    key={role.type}
                    onClick={() => setSelectedCardType(role.type)}
                    className={`w-full p-4 rounded-xl transition-all ${
                      selectedCardType === role.type
                        ? `${CARD_TYPES[role.type].color} ring-4 ring-yellow-400`
                        : 'bg-slate-800 hover:bg-slate-700'
                    }`}
                  >
                    <div className="flex items-center space-x-4">
                      <div className="text-5xl">{role.icon}</div>
                      <div className="text-left text-white flex-1">
                        <h3 className="text-xl font-bold">{role.name}</h3>
                        <div className="text-xs grid grid-cols-2 gap-1">
                          <span>⚔️ {role.attack}</span>
                          <span>🛡️ {role.defense}</span>
                          <span>❤️ {role.health}</span>
                          <span>✨ {role.description}</span>
                        </div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>

              <div className="bg-slate-800 p-4 rounded-xl text-white text-sm mb-4">
                <h3 className="font-bold mb-2">📋 How to Play:</h3>
                <ol className="list-decimal list-inside space-y-1">
                  <li>Select a card type above</li>
                  <li>Click on grid to place (2 cards total)</li>
                  <li>Click placed card to remove it</li>
                  <li>Battle against 2 bot Warriors!</li>
                </ol>
              </div>

              <button
                onClick={startBattle}
                disabled={placedCards.length !== 2 || loading}
                className={`w-full py-4 rounded-xl text-white text-xl font-bold ${
                  placedCards.length === 2 && !loading
                    ? 'bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700'
                    : 'bg-gray-600 cursor-not-allowed'
                }`}
              >
                {loading ? '⚔️ Battling...' : '⚔️ Start Battle!'}
              </button>
            </div>

            {/* Grid */}
            <div>
              <h2 className="text-2xl font-bold text-white mb-4">Battlefield (3x3)</h2>
              <div className="bg-slate-800 p-6 rounded-xl">
                {renderGrid(false)}
                <div className="mt-4 text-center text-gray-400 text-sm">
                  Click on any cell to place your selected card
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Result Header */}
            <div
              className={`p-8 rounded-xl text-center ${
                battleResult.winner === 'user'
                  ? 'bg-gradient-to-r from-green-600 to-emerald-600'
                  : 'bg-gradient-to-r from-red-600 to-orange-600'
              }`}
            >
              <h2 className="text-4xl font-bold text-white mb-2">
                {battleResult.winner === 'user' ? '🎉 VICTORY!' : '💀 DEFEAT!'}
              </h2>
              <p className="text-white text-xl">
                {battleResult.winner === 'user'
                  ? `+${battleResult.pointsAwarded} Points Added!`
                  : 'Better luck next time!'}
              </p>
              <p className="text-white text-sm mt-2">
                Battle completed in {battleResult.totalTurns} turns
              </p>
            </div>

            {/* Final Grid */}
            <div>
              <h2 className="text-2xl font-bold text-white mb-4">Final Battlefield</h2>
              <div className="bg-slate-800 p-6 rounded-xl">{renderFinalGrid()}</div>
            </div>

            {/* Battle Log */}
            <div>
              <h2 className="text-2xl font-bold text-white mb-4">
                📜 Battle Replay ({battleResult.battleLog.length} actions)
              </h2>

              <div className="bg-slate-800 p-6 rounded-xl">
                {/* Navigation */}
                <div className="flex items-center justify-center space-x-4 mb-6">
                  <button
                    onClick={prevLog}
                    disabled={currentLogIndex === 0}
                    className="px-4 py-2 bg-slate-700 text-white rounded disabled:opacity-30"
                  >
                    ⬅️ Prev
                  </button>

                  <div className="text-white font-bold">
                    Action {currentLogIndex + 1} / {battleResult.battleLog.length}
                  </div>

                  <button
                    onClick={nextLog}
                    disabled={currentLogIndex >= battleResult.battleLog.length - 1}
                    className="px-4 py-2 bg-slate-700 text-white rounded disabled:opacity-30"
                  >
                    Next ➡️
                  </button>
                </div>

                {/* Current Log Entry */}
                {battleResult.battleLog[currentLogIndex] && (
                  <div className="bg-slate-900/50 p-6 rounded-lg border-l-4 border-purple-500">
                    <div className="mb-4">
                      <div className="text-purple-400 font-bold mb-2">
                        Turn {battleResult.battleLog[currentLogIndex].turn}
                      </div>

                      <div className="flex items-center justify-between mb-3">
                        <div className="text-white">
                          <span className="text-3xl mr-2">
                            {battleResult.battleLog[currentLogIndex].attacker.icon}
                          </span>
                          <span className="font-bold">
                            {battleResult.battleLog[currentLogIndex].attacker.type}
                          </span>
                          <span className="text-gray-400 text-sm ml-2">
                            [{battleResult.battleLog[currentLogIndex].attacker.position.row},
                            {battleResult.battleLog[currentLogIndex].attacker.position.col}]
                          </span>
                        </div>

                        <div className="text-red-400 font-bold text-xl">
                          ⚔️ {battleResult.battleLog[currentLogIndex].damage} dmg
                        </div>
                      </div>

                      <div className="text-gray-300">
                        attacks{' '}
                        <span className="text-3xl mx-2">
                          {battleResult.battleLog[currentLogIndex].target.icon}
                        </span>
                        <span className="font-bold">
                          {battleResult.battleLog[currentLogIndex].target.type}
                        </span>
                        <span className="text-gray-400 text-sm ml-2">
                          [{battleResult.battleLog[currentLogIndex].target.position.row},
                          {battleResult.battleLog[currentLogIndex].target.position.col}]
                        </span>
                      </div>

                      <div className="flex items-center space-x-2 mt-3 text-sm">
                        <span className="text-gray-400">Health:</span>
                        <span className="text-yellow-400">
                          {battleResult.battleLog[currentLogIndex].healthBefore}
                        </span>
                        <span className="text-gray-400">→</span>
                        <span
                          className={
                            battleResult.battleLog[currentLogIndex].defeated
                              ? 'text-red-400'
                              : 'text-green-400'
                          }
                        >
                          {battleResult.battleLog[currentLogIndex].healthAfter}
                        </span>
                        {battleResult.battleLog[currentLogIndex].defeated && (
                          <span className="text-red-500 font-bold ml-2">💀 DEFEATED!</span>
                        )}
                      </div>
                    </div>

                    {/* AOE Hits */}
                    {battleResult.battleLog[currentLogIndex].aoeHits.length > 0 && (
                      <div className="mt-4 p-4 bg-purple-900/50 rounded border border-purple-500">
                        <div className="text-purple-300 font-bold mb-3">💥 AOE Damage:</div>
                        {battleResult.battleLog[currentLogIndex].aoeHits.map((aoe, idx) => (
                          <div key={idx} className="text-sm text-gray-300 mb-2 ml-4">
                            • Hit {aoe.type} at [{aoe.position.row}, {aoe.position.col}]
                            <span className="text-red-400 ml-2">
                              {aoe.healthBefore} → {aoe.healthAfter} (-{aoe.damage})
                            </span>
                            {aoe.defeated && (
                              <span className="text-red-500 font-bold ml-2">💀</span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            <button
              onClick={resetGame}
              className="w-full py-4 bg-gradient-to-r from-purple-600 to-pink-600 text-white text-xl font-bold rounded-xl hover:from-purple-700"
            >
              🔄 Play Again
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
