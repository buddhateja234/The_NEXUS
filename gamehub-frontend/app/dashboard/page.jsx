'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function MainDashboard() {
  const [user, setUser] = useState(null);
  const [currentGroup, setCurrentGroup] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);
  const [selectedSection, setSelectedSection] = useState('leaderboard');
  const [theme, setTheme] = useState('dark');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const router = useRouter();

  useEffect(() => {
    const token = localStorage.getItem('token');
    const userData = localStorage.getItem('user');
    
    if (!token || !userData) {
      router.push('/login');
      return;
    }
    
    try {
      const parsedUser = JSON.parse(userData);
      if (!parsedUser || !parsedUser.id) {
        console.error('Invalid user data');
        router.push('/login');
        return;
      }
      setUser(parsedUser);
      
      // Only fetch group data if user has a current group
      if (parsedUser.currentGroupId) {
        fetchCurrentGroup(parsedUser.id);
        fetchLeaderboard(parsedUser.currentGroupId, parsedUser.id);
      } else {
        setLoading(false);
        setError('No group selected. Please join or create a group.');
      }
    } catch (err) {
      console.error('Error parsing user data:', err);
      router.push('/login');
    }
  }, [router]);

  const fetchCurrentGroup = async (userId) => {
    try {
      const response = await fetch('http://localhost:8080/api/groups/current', {
        headers: { 
          'User-Id': String(userId),
          'Content-Type': 'application/json'
        }
      });
      
      if (!response.ok) {
        throw new Error('Failed to fetch current group');
      }
      
      const data = await response.json();
      setCurrentGroup(data);
      setTheme(data.theme || 'dark');
    } catch (error) {
      console.error('Error fetching group:', error);
      setError('Failed to load group information');
    } finally {
      setLoading(false);
    }
  };

  const fetchLeaderboard = async (groupId, userId) => {
    if (!groupId) {
      setLoading(false);
      return;
    }
    
    try {
      const response = await fetch(`http://localhost:8080/api/groups/${groupId}/leaderboard`, {
        headers: { 
          'User-Id': String(userId),
          'Content-Type': 'application/json'
        }
      });
      
      if (!response.ok) {
        throw new Error('Failed to fetch leaderboard');
      }
      
      const data = await response.json();
      setLeaderboard(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Error fetching leaderboard:', error);
      // Don't show error for leaderboard, just keep it empty
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    router.push('/login');
  };

  const handleSwitchGroup = () => {
    router.push('/groups');
  };

  const toggleTheme = () => {
    const newTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(newTheme);
  };

  const menuSections = [
    {
      title: 'Game Categories',
      icon: '🎮',
      items: ['Action', 'Puzzle', 'Multiplayer', 'Racing']
    },
    {
      title: 'Top Games',
      icon: '🏆',
      items: ['Snake Battle', 'Quiz Master', 'Speed Run', 'Memory Match']
    },
    {
      title: 'Your Games',
      icon: '⭐',
      items: ['Recently Played', 'Favorites', 'Achievements']
    },
    {
      title: 'Social/Community',
      icon: '👥',
      items: ['Group Chat', 'Members', 'Invite Friends', 'Events']
    },
    {
      title: 'FAQs',
      icon: '❓',
      items: ['How to Play', 'Scoring System', 'Group Rules', 'Support']
    }
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="text-white text-xl flex flex-col items-center gap-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-500"></div>
          <p>Loading dashboard...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="text-white text-xl">Redirecting...</div>
      </div>
    );
  }

  const bgColor = theme === 'dark' ? 'bg-slate-900' : 'bg-gray-100';
  const cardBg = theme === 'dark' ? 'bg-slate-800/50' : 'bg-white';
  const textColor = theme === 'dark' ? 'text-white' : 'text-gray-900';
  const textSecondary = theme === 'dark' ? 'text-gray-400' : 'text-gray-600';
  const borderColor = theme === 'dark' ? 'border-slate-700' : 'border-gray-300';

  return (
    <div className={`min-h-screen ${bgColor} flex flex-col md:flex-row`}>
      {/* Left Vertical Navbar */}
      <aside className={`w-full md:w-80 ${cardBg} border-r ${borderColor} flex flex-col`}>
        {/* User Profile Section */}
        <div className={`p-6 border-b ${borderColor}`}>
          <div className="flex items-center space-x-4 mb-4">
            <div className="w-16 h-16 rounded-full bg-gradient-to-r from-purple-600 to-pink-600 flex items-center justify-center text-white text-2xl font-bold flex-shrink-0">
              {user.username?.[0]?.toUpperCase() || 'U'}
            </div>
            <div className="flex-1 min-w-0">
              <h2 className={`text-xl font-bold ${textColor} truncate`}>{user.username || 'User'}</h2>
              <p className={`text-sm ${textSecondary}`}>Level 12 • Rank #{user.rank || 'N/A'}</p>
            </div>
          </div>
          
          {/* Current Group Info */}
          {currentGroup ? (
            <div className={`mt-4 p-3 ${theme === 'dark' ? 'bg-slate-900/50' : 'bg-gray-50'} rounded-lg`}>
              <div className="flex items-center justify-between">
                <div className="flex-1 min-w-0">
                  <p className={`text-xs ${textSecondary}`}>Current Group</p>
                  <p className={`font-semibold ${textColor} truncate`}>{currentGroup.name}</p>
                  <p className={`text-xs ${textSecondary}`}>{currentGroup.memberCount || 0} members</p>
                </div>
                <button 
                  onClick={handleSwitchGroup}
                  className="text-purple-500 text-sm hover:text-purple-400 transition-colors ml-2 flex-shrink-0"
                >
                  Switch
                </button>
              </div>
            </div>
          ) : (
            <div className={`mt-4 p-3 ${theme === 'dark' ? 'bg-slate-900/50' : 'bg-gray-50'} rounded-lg`}>
              <p className={`text-sm ${textSecondary} mb-2`}>No group selected</p>
              <button 
                onClick={handleSwitchGroup}
                className="w-full py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors text-sm"
              >
                Join a Group
              </button>
            </div>
          )}
        </div>

        {/* Navigation Sections */}
        <nav className="flex-1 overflow-y-auto p-4 space-y-6">
          {menuSections.map((section, idx) => (
            <div key={idx}>
              <div className="flex items-center space-x-2 mb-3">
                <span className="text-2xl">{section.icon}</span>
                <h3 className={`font-semibold ${textColor}`}>{section.title}</h3>
              </div>
              <ul className="space-y-2 ml-8">
                {section.items.map((item, itemIdx) => (
                  <li key={itemIdx}>
                    <button
                      className={`text-sm ${textSecondary} hover:text-purple-500 transition-colors text-left w-full`}
                      onClick={() => setSelectedSection(item.toLowerCase().replace(/\s+/g, '-'))}
                    >
                      {item}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div className={`px-4 pb-2`}>
          <button
            onClick={() => router.push('/chat')}
            className={`w-full py-2 px-4 rounded-lg text-left text-sm
              ${theme === 'dark'
                ? 'bg-slate-700/50 text-gray-300 hover:bg-slate-700 hover:text-white'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200 hover:text-gray-900'}
              transition-all flex items-center gap-2`}
          >
            💬 <span>Group Chat</span>
          </button>
        </div>
        {/* Logout Button */}
        <div className={`p-4 border-t ${borderColor}`}>
          <button
            onClick={handleLogout}
            className={`w-full py-2 px-4 rounded-lg ${theme === 'dark' ? 'bg-red-600/20 text-red-400 hover:bg-red-600/30' : 'bg-red-50 text-red-600 hover:bg-red-100'} transition-all`}
          >
            🚪 Logout
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-h-screen md:min-h-0">
        {/* Top Header */}
        <header className={`${cardBg} border-b ${borderColor} px-6 py-4`}>
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div className="flex-1 min-w-0">
              <h1 className={`text-2xl font-bold ${textColor} truncate`}>
                {currentGroup?.name || 'GameHub'} 🎮
              </h1>
              {currentGroup?.groupCode && (
                <p className={`text-sm ${textSecondary}`}>
                  Group Code: <span className="font-mono text-purple-500">{currentGroup.groupCode}</span>
                </p>
              )}
            </div>
            
            <div className="flex items-center space-x-4 flex-shrink-0">
              {/* Theme Toggle */}
              <button
                onClick={toggleTheme}
                className={`p-2 rounded-lg ${theme === 'dark' ? 'bg-slate-700' : 'bg-gray-200'} hover:opacity-80 transition-opacity`}
                aria-label="Toggle theme"
              >
                {theme === 'dark' ? '🌙' : '☀️'}
              </button>
              
              {/* Notifications */}
              <button 
                className={`p-2 rounded-lg ${theme === 'dark' ? 'bg-slate-700' : 'bg-gray-200'} relative`}
                aria-label="Notifications"
              >
                🔔
                <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full animate-pulse"></span>
              </button>
              
              {/* Settings */}
              <button 
                className={`p-2 rounded-lg ${theme === 'dark' ? 'bg-slate-700' : 'bg-gray-200'}`}
                aria-label="Settings"
              >
                ⚙️
              </button>
            </div>
          </div>
        </header>

        {/* Center Content - Leaderboard */}
        <main className="flex-1 overflow-y-auto p-6">
          <div className="max-w-4xl mx-auto">
            {/* Error Message */}
            {error && (
              <div className="mb-6 bg-yellow-500/10 border border-yellow-500 text-yellow-500 px-4 py-3 rounded-lg text-sm">
                {error}
              </div>
            )}

            {/* Leaderboard Section */}
            {currentGroup && (
              <div className={`${cardBg} rounded-xl border ${borderColor} p-6 mb-6`}>
                <div className="flex items-center justify-between mb-6 flex-wrap gap-4">
                  <h2 className={`text-2xl font-bold ${textColor}`}>🏆 Group Leaderboard</h2>
                  <select className={`px-4 py-2 rounded-lg ${theme === 'dark' ? 'bg-slate-700' : 'bg-gray-200'} ${textColor} border-none focus:ring-2 focus:ring-purple-500`}>
                    <option>All Time</option>
                    <option>This Month</option>
                    <option>This Week</option>
                    <option>Today</option>
                  </select>
                </div>

                {/* Leaderboard Table */}
                <div className="space-y-3">
                  {leaderboard.length > 0 ? (
                    leaderboard.map((entry, idx) => (
                      <div
                        key={entry.userId || idx}
                        className={`flex items-center space-x-4 p-4 rounded-lg ${
                          theme === 'dark' ? 'bg-slate-900/50' : 'bg-gray-50'
                        } ${entry.userId === user.id ? 'ring-2 ring-purple-500' : ''}`}
                      >
                        {/* Rank */}
                        <div className={`w-12 h-12 flex items-center justify-center rounded-full ${
                          idx === 0 ? 'bg-yellow-500' :
                          idx === 1 ? 'bg-gray-400' :
                          idx === 2 ? 'bg-orange-600' :
                          theme === 'dark' ? 'bg-slate-700' : 'bg-gray-200'
                        } font-bold ${textColor} flex-shrink-0`}>
                          {entry.rank || idx + 1}
                        </div>

                        {/* Avatar */}
                        <div className="w-12 h-12 rounded-full bg-gradient-to-r from-blue-500 to-purple-500 flex items-center justify-center text-white font-bold flex-shrink-0">
                          {entry.username?.[0]?.toUpperCase() || 'U'}
                        </div>

                        {/* User Info */}
                        <div className="flex-1 min-w-0">
                          <p className={`font-semibold ${textColor} truncate`}>
                            {entry.username || 'Unknown'}
                            {entry.userId === user.id && <span className="ml-2 text-purple-500">(You)</span>}
                          </p>
                          <p className={`text-sm ${textSecondary}`}>{entry.gamesPlayed || 0} games played</p>
                        </div>

                        {/* Score */}
                        <div className="text-right flex-shrink-0">
                          <p className={`text-2xl font-bold ${textColor}`}>{(entry.score || 0).toLocaleString()}</p>
                          <p className={`text-xs ${textSecondary}`}>points</p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className={`text-center py-12 ${textSecondary}`}>
                      <p className="text-4xl mb-4">🎮</p>
                      <p>No scores yet. Start playing to appear on the leaderboard!</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Quick Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
              <div className={`${cardBg} border ${borderColor} rounded-xl p-4 text-center`}>
                <p className={`text-3xl font-bold ${textColor}`}>{user.gamesPlayed || 0}</p>
                <p className={`text-sm ${textSecondary}`}>Games Played</p>
              </div>
              <div className={`${cardBg} border ${borderColor} rounded-xl p-4 text-center`}>
                <p className={`text-3xl font-bold ${textColor}`}>{user.highScore || 0}</p>
                <p className={`text-sm ${textSecondary}`}>High Score</p>
              </div>
              <div className={`${cardBg} border ${borderColor} rounded-xl p-4 text-center`}>
                <p className={`text-3xl font-bold ${textColor}`}>{user.achievements || 0}</p>
                <p className={`text-sm ${textSecondary}`}>Achievements</p>
              </div>
            </div>

            {/* Game Placeholder - This is where games will be embedded */}
            <div className={`${cardBg} border ${borderColor} rounded-xl p-6`}>
              <h3 className={`text-xl font-bold ${textColor} mb-4`}>🎯 Play Games</h3>
              <div className={`h-96 ${theme === 'dark' ? 'bg-slate-900/50' : 'bg-gray-50'} rounded-lg flex items-center justify-center ${textSecondary}`}>
                <div className="text-center px-4">
                  <p className="text-6xl mb-4">🎮</p>
                  <p className="text-xl mb-2">Select a game from the menu</p>
                  <p className="text-sm">Games will appear here when you click on them</p>
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
