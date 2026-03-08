package main

import (
	"context"
	"encoding/json"
	"log"
	"net/http"
	"os"
	"sync"
	"time"

	"github.com/gorilla/websocket"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)

// ─── Models ──────────────────────────────────────────────────────────────────

type ChatMessage struct {
	ID        primitive.ObjectID `bson:"_id,omitempty" json:"id"`
	GroupID   string             `bson:"groupId"       json:"groupId"`
	UserID    string             `bson:"userId"        json:"userId"`
	Username  string             `bson:"username"      json:"username"`
	Message   string             `bson:"message"       json:"message"`
	Timestamp time.Time          `bson:"timestamp"     json:"timestamp"`
}

// What the client sends over WebSocket
type IncomingMessage struct {
	GroupID  string `json:"groupId"`
	UserID   string `json:"userId"`
	Username string `json:"username"`
	Message  string `json:"message"`
}

// ─── Hub: one per group, manages all connected clients ───────────────────────

type Client struct {
	conn    *websocket.Conn
	send    chan []byte  // buffered channel of outbound messages
	groupID string
}

type Hub struct {
	groupID    string
	clients    map[*Client]bool
	broadcast  chan []byte   // messages to fan-out to all clients
	register   chan *Client
	unregister chan *Client
	mu         sync.RWMutex
}

func newHub(groupID string) *Hub {
	return &Hub{
		groupID:    groupID,
		clients:    make(map[*Client]bool),
		broadcast:  make(chan []byte, 256),
		register:   make(chan *Client),
		unregister: make(chan *Client),
	}
}

// run is the goroutine that owns hub state — no locks needed for map access here
func (h *Hub) run() {
	for {
		select {
		case client := <-h.register:
			h.mu.Lock()
			h.clients[client] = true
			h.mu.Unlock()

		case client := <-h.unregister:
			h.mu.Lock()
			if _, ok := h.clients[client]; ok {
				delete(h.clients, client)
				close(client.send)
			}
			h.mu.Unlock()

		case message := <-h.broadcast:
			// Fan-out: send to every connected client concurrently via their send channel
			h.mu.RLock()
			for client := range h.clients {
				select {
				case client.send <- message:
				default:
					// Client's send buffer full → disconnect it
					close(client.send)
					delete(h.clients, client)
				}
			}
			h.mu.RUnlock()
		}
	}
}

// ─── HubManager: goroutine-safe map of groupID → Hub ─────────────────────────

type HubManager struct {
	hubs map[string]*Hub
	mu   sync.RWMutex
}

var hubManager = &HubManager{hubs: make(map[string]*Hub)}

func (hm *HubManager) getOrCreate(groupID string) *Hub {
	hm.mu.RLock()
	hub, exists := hm.hubs[groupID]
	hm.mu.RUnlock()

	if exists {
		return hub
	}

	hm.mu.Lock()
	defer hm.mu.Unlock()
	// Double-check after acquiring write lock
	if hub, exists = hm.hubs[groupID]; exists {
		return hub
	}
	hub = newHub(groupID)
	hm.hubs[groupID] = hub
	go hub.run() // each hub runs in its own goroutine
	return hub
}

// ─── MongoDB ──────────────────────────────────────────────────────────────────

var db *mongo.Database

func initMongo() {
	uri := os.Getenv("MONGO_URI")
	if uri == "" {
		uri = "mongodb://localhost:27017"
	}
	dbName := os.Getenv("MONGO_DB")
	if dbName == "" {
		dbName = "gamehub"   // same DB as Spring Boot — just a new collection
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	client, err := mongo.Connect(ctx, options.Client().ApplyURI(uri))
	if err != nil {
		log.Fatal("MongoDB connect error:", err)
	}

	db = client.Database(dbName)
	log.Println("Connected to MongoDB:", dbName)
}

func saveMessage(msg ChatMessage) error {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	_, err := db.Collection("chat_messages").InsertOne(ctx, msg)
	return err
}

func getRecentMessages(groupID string, limit int64) ([]ChatMessage, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	opts := options.Find().
		SetSort(bson.D{{Key: "timestamp", Value: -1}}).
		SetLimit(limit)

	cursor, err := db.Collection("chat_messages").Find(ctx,
		bson.M{"groupId": groupID}, opts)
	if err != nil {
		return nil, err
	}
	defer cursor.Close(ctx)

	var messages []ChatMessage
	if err = cursor.All(ctx, &messages); err != nil {
		return nil, err
	}

	// Reverse so oldest is first
	for i, j := 0, len(messages)-1; i < j; i, j = i+1, j-1 {
		messages[i], messages[j] = messages[j], messages[i]
	}
	return messages, nil
}

// ─── WebSocket upgrader ───────────────────────────────────────────────────────

var upgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool {
		return true // allow all origins for local dev
	},
}

// ─── Per-client goroutines ────────────────────────────────────────────────────

// writePump — goroutine that drains client.send and writes to WebSocket
func writePump(client *Client) {
	ticker := time.NewTicker(54 * time.Second)
	defer func() {
		ticker.Stop()
		client.conn.Close()
	}()

	for {
		select {
		case message, ok := <-client.send:
			client.conn.SetWriteDeadline(time.Now().Add(10 * time.Second))
			if !ok {
				client.conn.WriteMessage(websocket.CloseMessage, []byte{})
				return
			}
			if err := client.conn.WriteMessage(websocket.TextMessage, message); err != nil {
				return
			}

		case <-ticker.C:
			// Keep-alive ping
			client.conn.SetWriteDeadline(time.Now().Add(10 * time.Second))
			if err := client.conn.WriteMessage(websocket.PingMessage, nil); err != nil {
				return
			}
		}
	}
}

// readPump — goroutine that reads from WebSocket, persists, and broadcasts
func readPump(client *Client, hub *Hub) {
	defer func() {
		hub.unregister <- client
		client.conn.Close()
	}()

	client.conn.SetReadLimit(512)
	client.conn.SetReadDeadline(time.Now().Add(60 * time.Second))
	client.conn.SetPongHandler(func(string) error {
		client.conn.SetReadDeadline(time.Now().Add(60 * time.Second))
		return nil
	})

	for {
		_, rawMsg, err := client.conn.ReadMessage()
		if err != nil {
			break
		}

		var incoming IncomingMessage
		if err := json.Unmarshal(rawMsg, &incoming); err != nil {
			continue
		}

		// Build and persist the message
		msg := ChatMessage{
			ID:        primitive.NewObjectID(),
			GroupID:   incoming.GroupID,
			UserID:    incoming.UserID,
			Username:  incoming.Username,
			Message:   incoming.Message,
			Timestamp: time.Now(),
		}

		// Save to MongoDB in a separate goroutine — don't block the read loop
		go func(m ChatMessage) {
			if err := saveMessage(m); err != nil {
				log.Println("Failed to save message:", err)
			}
		}(msg)

		// Broadcast JSON to all clients in this group
		out, _ := json.Marshal(msg)
		hub.broadcast <- out
	}
}

// ─── HTTP Handlers ────────────────────────────────────────────────────────────

// GET /chat/history?groupId=xxx  — load last 50 messages
func historyHandler(w http.ResponseWriter, r *http.Request) {
	setCORSHeaders(w)
	if r.Method == http.MethodOptions {
		return
	}

	groupID := r.URL.Query().Get("groupId")
	if groupID == "" {
		http.Error(w, "groupId required", http.StatusBadRequest)
		return
	}

	messages, err := getRecentMessages(groupID, 50)
	if err != nil {
		http.Error(w, "DB error", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(messages)
}

// GET /chat/ws?groupId=xxx  — WebSocket upgrade
func wsHandler(w http.ResponseWriter, r *http.Request) {
	groupID := r.URL.Query().Get("groupId")
	if groupID == "" {
		http.Error(w, "groupId required", http.StatusBadRequest)
		return
	}

	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		log.Println("Upgrade error:", err)
		return
	}

	hub := hubManager.getOrCreate(groupID)
	client := &Client{
		conn:    conn,
		send:    make(chan []byte, 256),
		groupID: groupID,
	}

	hub.register <- client

	// Each connection gets two goroutines: one for reading, one for writing
	go writePump(client)
	go readPump(client, hub)
}

func setCORSHeaders(w http.ResponseWriter) {
	w.Header().Set("Access-Control-Allow-Origin", "http://localhost:3000")
	w.Header().Set("Access-Control-Allow-Methods", "GET, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
}

// ─── Main ─────────────────────────────────────────────────────────────────────

func main() {
	initMongo()

	http.HandleFunc("/chat/ws", wsHandler)
	http.HandleFunc("/chat/history", historyHandler)

	port := os.Getenv("PORT")
	if port == "" {
		port = "8082"
	}

	log.Printf("Chat microservice running on :%s", port)
	log.Fatal(http.ListenAndServe(":"+port, nil))
}
