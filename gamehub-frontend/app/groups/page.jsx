'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function GroupSelection() {
  const [user, setUser] = useState(null);
  const [groups, setGroups] = useState([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    isPrivate: false,
    groupCode: ''
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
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
      fetchUserGroups(parsedUser.id);
    } catch (err) {
      console.error('Error parsing user data:', err);
      router.push('/login');
    }
  }, [router]);

  const fetchUserGroups = async (userId) => {
    try {
      const response = await fetch('http://localhost:8080/api/groups/my-groups', {
        headers: { 
          'User-Id': String(userId),
          'Content-Type': 'application/json'
        }
      });
      
      if (!response.ok) {
        return
      }
      
      const data = await response.json();
      setGroups(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Error fetching groups:', error);
      setError('Failed to load groups. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateGroup = async (e) => {
    e.preventDefault();
    setError('');

    if (!formData.name.trim()) {
      setError('Group name is required');
      return;
    }

    try {
      const response = await fetch('http://localhost:8080/api/groups/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Id': String(user.id)
        },
        body: JSON.stringify({
          name: formData.name.trim(),
          description: formData.description.trim(),
          isPrivate: formData.isPrivate
        })
      });

      const data = await response.json();

      if (response.ok) {
        // Update user with new group
        const updatedUser = { ...user, currentGroupId: data.id };
        localStorage.setItem('user', JSON.stringify(updatedUser));
        router.push('/dashboard');
      } else {
        setError(data.message || 'Failed to create group');
      }
    } catch (err) {
      console.error('Error creating group:', err);
      setError('Server connection failed. Please check if the backend is running.');
    }
  };

  const handleJoinGroup = async (e) => {
    e.preventDefault();
    setError('');

    if (!formData.groupCode.trim()) {
      setError('Group code is required');
      return;
    }

    try {
      const response = await fetch('http://localhost:8080/api/groups/join', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Id': String(user.id)
        },
        body: JSON.stringify({
          groupCode: formData.groupCode.trim()
        })
      });

      const data = await response.json();

      if (response.ok) {
        const updatedUser = { ...user, currentGroupId: data.id };
        localStorage.setItem('user', JSON.stringify(updatedUser));
        router.push('/dashboard');
      } else {
        setError(data.message || 'Failed to join group');
      }
    } catch (err) {
      console.error('Error joining group:', err);
      setError('Server connection failed. Please check if the backend is running.');
    }
  };

  const selectGroup = (groupId) => {
    if (!groupId) {
      setError('Invalid group selected');
      return;
    }
    const updatedUser = { ...user, currentGroupId: groupId };
    localStorage.setItem('user', JSON.stringify(updatedUser));
    router.push('/dashboard');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="text-white text-xl flex flex-col items-center gap-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-500"></div>
          <p>Loading your groups...</p>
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

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex items-center justify-center p-4">
      <div className="max-w-4xl w-full">
        {/* Header */}
        <div className="text-center mb-8 fade-in">
          <h1 className="text-4xl md:text-5xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-600 mb-2">
            Welcome, {user.username}! 🎮
          </h1>
          <p className="text-gray-400">Select a group to start playing, or create your own</p>
        </div>

        {/* Error Display */}
        {error && !showCreateModal && !showJoinModal && (
          <div className="mb-6 bg-red-500/10 border border-red-500 text-red-500 px-4 py-3 rounded-lg text-sm">
            {error}
          </div>
        )}

        {/* Your Groups */}
        {groups.length > 0 && (
          <div className="mb-8 fade-in">
            <h2 className="text-2xl font-bold text-white mb-4">Your Groups</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {groups.map((group) => (
                <div
                  key={group.id}
                  onClick={() => selectGroup(group.id)}
                  className="bg-slate-800/50 backdrop-blur-xl rounded-xl border border-slate-700 p-6 hover:border-purple-500 transition-all cursor-pointer card-hover"
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex-1 min-w-0">
                      <h3 className="text-xl font-bold text-white mb-1 truncate">{group.name}</h3>
                      <p className="text-gray-400 text-sm line-clamp-2">{group.description || 'No description'}</p>
                    </div>
                    {group.isAdmin && (
                      <span className="px-2 py-1 bg-purple-600 text-white text-xs rounded ml-2 flex-shrink-0">Admin</span>
                    )}
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-400">👥 {group.memberCount || 0} members</span>
                    <span className="font-mono text-purple-400">{group.groupCode || 'N/A'}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 slide-in-right">
          <button
            onClick={() => {
              setError('');
              setFormData({ name: '', description: '', isPrivate: false, groupCode: '' });
              setShowCreateModal(true);
            }}
            className="bg-gradient-to-r from-purple-600 to-pink-600 text-white font-semibold py-6 rounded-xl hover:from-purple-700 hover:to-pink-700 transition-all transform hover:scale-105"
          >
            <span className="text-2xl">➕</span>
            <p className="text-xl mt-2">Create New Group</p>
            <p className="text-sm opacity-80">Start your own gaming community</p>
          </button>

          <button
            onClick={() => {
              setError('');
              setFormData({ name: '', description: '', isPrivate: false, groupCode: '' });
              setShowJoinModal(true);
            }}
            className="bg-slate-800/50 backdrop-blur-xl border border-slate-700 text-white font-semibold py-6 rounded-xl hover:border-purple-500 transition-all transform hover:scale-105"
          >
            <span className="text-2xl">🔗</span>
            <p className="text-xl mt-2">Join Existing Group</p>
            <p className="text-sm opacity-80">Enter a group code to join</p>
          </button>
        </div>

        {/* Create Group Modal */}
        {showCreateModal && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4 modal-overlay">
            <div className="bg-slate-800 rounded-2xl border border-slate-700 p-8 max-w-md w-full fade-in">
              <h2 className="text-2xl font-bold text-white mb-6">Create New Group</h2>
              
              <form onSubmit={handleCreateGroup} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Group Name *
                  </label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({...formData, name: e.target.value})}
                    className="w-full px-4 py-3 bg-slate-900/50 border border-slate-600 rounded-lg focus:ring-2 focus:ring-purple-500 text-white"
                    placeholder="My Gaming Squad"
                    required
                    maxLength={50}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Description
                  </label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData({...formData, description: e.target.value})}
                    className="w-full px-4 py-3 bg-slate-900/50 border border-slate-600 rounded-lg focus:ring-2 focus:ring-purple-500 text-white resize-none"
                    placeholder="A group for competitive gaming"
                    rows="3"
                    maxLength={200}
                  />
                </div>

                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id="isPrivate"
                    checked={formData.isPrivate}
                    onChange={(e) => setFormData({...formData, isPrivate: e.target.checked})}
                    className="w-4 h-4 rounded border-slate-600 text-purple-600 focus:ring-purple-500"
                  />
                  <label htmlFor="isPrivate" className="text-sm text-gray-300">
                    Private group (requires approval to join)
                  </label>
                </div>

                {error && (
                  <div className="bg-red-500/10 border border-red-500 text-red-500 px-4 py-3 rounded-lg text-sm">
                    {error}
                  </div>
                )}

                <div className="flex space-x-4 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowCreateModal(false);
                      setError('');
                    }}
                    className="flex-1 py-3 bg-slate-700 text-white rounded-lg hover:bg-slate-600 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-3 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-lg hover:from-purple-700 hover:to-pink-700 transition-all"
                  >
                    Create Group
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Join Group Modal */}
        {showJoinModal && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4 modal-overlay">
            <div className="bg-slate-800 rounded-2xl border border-slate-700 p-8 max-w-md w-full fade-in">
              <h2 className="text-2xl font-bold text-white mb-6">Join Group</h2>
              
              <form onSubmit={handleJoinGroup} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Group Code *
                  </label>
                  <input
                    type="text"
                    value={formData.groupCode}
                    onChange={(e) => setFormData({...formData, groupCode: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '')})}
                    className="w-full px-4 py-3 bg-slate-900/50 border border-slate-600 rounded-lg focus:ring-2 focus:ring-purple-500 text-white font-mono text-lg text-center tracking-wider"
                    placeholder="ABC12XYZ"
                    required
                    maxLength="8"
                    minLength="8"
                  />
                  <p className="text-xs text-gray-400 mt-2">Enter the 8-character group code</p>
                </div>

                {error && (
                  <div className="bg-red-500/10 border border-red-500 text-red-500 px-4 py-3 rounded-lg text-sm">
                    {error}
                  </div>
                )}

                <div className="flex space-x-4 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowJoinModal(false);
                      setError('');
                    }}
                    className="flex-1 py-3 bg-slate-700 text-white rounded-lg hover:bg-slate-600 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={formData.groupCode.length !== 8}
                    className="flex-1 py-3 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-lg hover:from-purple-700 hover:to-pink-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Join Group
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
