'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';

const CHAT_WS_URL   = 'ws://localhost:8082/chat/ws';
const CHAT_HTTP_URL = 'http://localhost:8082/chat/history';

export default function ChatPage() {
  const [user, setUser]         = useState(null);
  const [groupId, setGroupId]   = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput]       = useState('');
  const [connected, setConnected] = useState(false);
  const wsRef      = useRef(null);
  const bottomRef  = useRef(null);
  const router     = useRouter();

  // ─── Auth check + load history ───────────────────────────────────────────
  useEffect(() => {
    const token    = localStorage.getItem('token');
    const userData = localStorage.getItem('user');
    if (!token || !userData) { router.push('/login'); return; }

    const parsed = JSON.parse(userData);
    if (!parsed.currentGroupId) { router.push('/groups'); return; }

    setUser(parsed);
    setGroupId(parsed.currentGroupId);
  }, [router]);

  // ─── Fetch history + open WebSocket once groupId is known ────────────────
  useEffect(() => {
    if (!groupId || !user) return;

    // Load previous messages via HTTP
    fetch(`${CHAT_HTTP_URL}?groupId=${groupId}`)
      .then(r => r.json())
      .then(data => setMessages(Array.isArray(data) ? data : []))
      .catch(() => {});

    // Open WebSocket
    const ws = new WebSocket(`${CHAT_WS_URL}?groupId=${groupId}`);
    wsRef.current = ws;

    ws.onopen  = () => setConnected(true);
    ws.onclose = () => setConnected(false);

    ws.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data);
        setMessages(prev => [...prev, msg]);
      } catch {}
    };

    return () => ws.close();
  }, [groupId, user]);

  // ─── Auto-scroll to bottom when messages change ───────────────────────────
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // ─── Send a message ───────────────────────────────────────────────────────
  const sendMessage = () => {
    const text = input.trim();
    if (!text || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;

    wsRef.current.send(JSON.stringify({
      groupId:  groupId,
      userId:   user.id,
      username: user.username,
      message:  text,
    }));

    setInput('');
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <p className="text-white">Loading...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900 flex flex-col">

      {/* ── Header ── */}
      <div className="bg-slate-800 border-b border-slate-700 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push('/dashboard')}
            className="text-gray-400 hover:text-white text-sm"
          >
            ← Back
          </button>
          <h1 className="text-white font-semibold">Group Chat</h1>
          {/* tiny live dot */}
          <span className={`w-2 h-2 rounded-full ${connected ? 'bg-green-500' : 'bg-gray-500'}`} />
        </div>
        <span className="text-gray-500 text-xs">{user.username}</span>
      </div>

      {/* ── Message list ── */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
        {messages.length === 0 && (
          <p className="text-gray-500 text-sm text-center mt-8">
            No messages yet. Say something!
          </p>
        )}

        {messages.map((msg, i) => {
          const isMe = msg.userId === user.id;
          return (
            <div key={msg.id || i} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
              {/* username */}
              {!isMe && (
                <span className="text-xs text-gray-400 mb-1 px-1">{msg.username}</span>
              )}
              {/* bubble */}
              <div className={`px-3 py-2 rounded-lg max-w-xs lg:max-w-md break-words text-sm ${
                isMe
                  ? 'bg-purple-600 text-white'
                  : 'bg-slate-700 text-gray-100'
              }`}>
                {msg.message}
              </div>
              {/* timestamp */}
              <span className="text-xs text-gray-600 mt-1 px-1">
                {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {/* ── Input bar ── */}
      <div className="bg-slate-800 border-t border-slate-700 px-4 py-3 flex gap-2">
        <input
          type="text"
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={connected ? "Type a message..." : "Connecting..."}
          disabled={!connected}
          maxLength={500}
          className="flex-1 bg-slate-700 text-white rounded-lg px-3 py-2 text-sm outline-none
                     placeholder-gray-500 disabled:opacity-50 focus:ring-1 focus:ring-purple-500"
        />
        <button
          onClick={sendMessage}
          disabled={!connected || !input.trim()}
          className="bg-purple-600 hover:bg-purple-700 disabled:opacity-40 disabled:cursor-not-allowed
                     text-white px-4 py-2 rounded-lg text-sm transition-colors"
        >
          Send
        </button>
      </div>
    </div>
  );
}