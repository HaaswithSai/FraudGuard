require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const connectDB = require('./config/db');

// Initialize database connection
connectDB();

const app = express();
const server = http.createServer(app);

// Initialize Socket.io with permissive CORS for local client connections
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

// Attach Socket.io instance to Express context for routing access
app.set('io', io);

// Configure server middlewares
app.use(cors({ origin: '*' }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Socket.io connection logging handlers
io.on('connection', (socket) => {
  console.log(`[Socket] Admin client established connection: ${socket.id}`);

  socket.on('disconnect', () => {
    console.log(`[Socket] Client disconnected: ${socket.id}`);
  });
});

// Register RESTful API Routing Modules
const authRoutes = require('./routes/auth');
const adminRoutes = require('./routes/admin');

app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);

// Root heartbeat route
app.get('/', (req, res) => {
  res.status(200).send('FraudGuard Central Orchestrator Server is active.');
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(`[Express Global Error] ${err.stack}`);
  res.status(500).json({ error: 'Critical internal server exception' });
});

// Spin up Express and Socket.io listener
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`[Server] Central Orchestrator active and listening on port ${PORT}`);
});
