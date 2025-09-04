// CODEMEET SERVER
const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const dotenv = require('dotenv');

// LOAD ENVIRONMENT VARIABLES
dotenv.config();

// IMPORT MODULES
const connectDB = require('./config/database');
const authRoutes = require('./routes/auth');
const sessionRoutes = require('./routes/session');
const { router: filesRoutes } = require('./routes/files');
const exportRoutes = require('./routes/export');
const { optionalAuth } = require('./middleware/auth');

// INITIALIZE EXPRESS APP
const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: process.env.CLIENT_URL || "http://localhost:3000",
    methods: ["GET", "POST"]
  }
});

// CONNECT TO DATABASE
connectDB();

// SECURITY MIDDLEWARE
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'", "wss:", "ws:"]
    }
  }
}));

app.use(cors());

// RATE LIMITING
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'TOO MANY REQUESTS FROM THIS IP'
});
app.use('/api/', limiter);

// BODY PARSING MIDDLEWARE
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());

// STATIC FILES
app.use(express.static(path.join(__dirname, 'public')));

// VIEW ENGINE SETUP
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// GLOBAL MIDDLEWARE FOR USER CONTEXT
app.use(optionalAuth);

// ROUTES
app.use('/', authRoutes);
app.use('/session', sessionRoutes);
app.use('/files', filesRoutes);
app.use('/export', exportRoutes);

// HOME PAGE
app.get('/', (req, res) => {
  res.render('index', {
    title: 'CODEMEET - BRUTALIST COLLABORATION',
    user: req.user
  });
});

// DASHBOARD (PROTECTED)
app.get('/dashboard', require('./middleware/auth').authenticateToken, (req, res) => {
  res.render('dashboard', {
    title: 'DASHBOARD - CODEMEET',
    user: req.user
  });
});

// IN-MEMORY SESSION STORAGE
const activeSessions = new Map();
const sessionParticipants = new Map(); // sessionId -> Set of socketIds
const userSocketMap = new Map(); // userId -> socketId

// SOCKET.IO CONNECTION HANDLING
io.on('connection', (socket) => {
  console.log(`[SOCKET] New connection: ${socket.id}`);
  
  // USER AUTHENTICATION
  socket.on('authenticate', async (token) => {
    try {
      const jwt = require('jsonwebtoken');
      const User = require('./models/User');
      
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'codemeet_secret_key_change_in_production');
      const user = await User.findById(decoded.userId);
      
      if (user) {
        socket.userId = user._id.toString();
        socket.username = user.username;
        userSocketMap.set(socket.userId, socket.id);
        
        console.log(`[SOCKET] User authenticated: ${user.username} (${socket.id})`);
        socket.emit('authenticated', { user: user.toJSON() });
      } else {
        socket.emit('auth_error', 'INVALID TOKEN');
      }
    } catch (error) {
      console.error('[SOCKET] Auth error:', error.message);
      socket.emit('auth_error', 'AUTHENTICATION FAILED');
    }
  });
  
  // JOIN SESSION
  socket.on('join_session', async (sessionCode) => {
    try {
      if (!socket.userId) {
        socket.emit('error', 'AUTHENTICATION REQUIRED');
        return;
      }
      
      const Session = require('./models/Session');
      const session = await Session.findOne({ sessionCode }).populate('ownerId');
      
      if (!session) {
        socket.emit('error', 'SESSION NOT FOUND');
        return;
      }
      
      if (session.status !== 'active') {
        socket.emit('error', 'SESSION IS NOT ACTIVE');
        return;
      }
      
      // Check if user is already in session
      const participant = session.findParticipant(socket.userId);
      const isOwner = session.isOwner(socket.userId);
      
      if (!isOwner && !participant) {
        // Add as new participant
        const User = require('./models/User');
        const user = await User.findById(socket.userId);
        session.addParticipant(user, session.settings.requireApproval ? 'waiting' : 'approved');
        await session.save();
      }
      
      // Join socket room
      socket.join(sessionCode);
      socket.currentSession = sessionCode;
      
      // Track participants
      if (!sessionParticipants.has(sessionCode)) {
        sessionParticipants.set(sessionCode, new Set());
      }
      sessionParticipants.get(sessionCode).add(socket.id);
      
      // Get or create session data
      if (!activeSessions.has(sessionCode)) {
        activeSessions.set(sessionCode, {
          notes: '',
          chat: [],
          files: [],
          participants: new Set()
        });
      }
      
      const sessionData = activeSessions.get(sessionCode);
      sessionData.participants.add(socket.userId);
      
      // Send session data to user
      socket.emit('session_joined', {
        session: session.toJSON(),
        sessionData: {
          notes: sessionData.notes,
          chat: sessionData.chat,
          files: sessionData.files
        }
      });
      
      // Notify other participants
      socket.to(sessionCode).emit('participant_joined', {
        userId: socket.userId,
        username: socket.username
      });
      
      console.log(`[SOCKET] ${socket.username} joined session ${sessionCode}`);
      
    } catch (error) {
      console.error('[SOCKET] Join session error:', error.message);
      socket.emit('error', 'FAILED TO JOIN SESSION');
    }
  });
  
  // LEAVE SESSION
  socket.on('leave_session', () => {
    if (socket.currentSession) {
      leaveSession(socket);
    }
  });
  
  // NOTES UPDATE
  socket.on('notes_update', (data) => {
    if (!socket.currentSession || !socket.userId) return;
    
    const sessionData = activeSessions.get(socket.currentSession);
    if (sessionData) {
      sessionData.notes = data.content;
      
      // Broadcast to other participants
      socket.to(socket.currentSession).emit('notes_updated', {
        content: data.content,
        updatedBy: socket.username,
        timestamp: new Date().toISOString()
      });
    }
  });
  
  // CHAT MESSAGE
  socket.on('chat_message', (data) => {
    if (!socket.currentSession || !socket.userId) return;
    
    const sessionData = activeSessions.get(socket.currentSession);
    if (sessionData) {
      const message = {
        id: Date.now().toString(),
        userId: socket.userId,
        username: socket.username,
        content: data.content,
        timestamp: new Date().toISOString(),
        type: data.type || 'text' // text, emoji, file
      };
      
      sessionData.chat.push(message);
      
      // Broadcast to all participants including sender
      io.to(socket.currentSession).emit('chat_message', message);
    }
  });
  
  // TYPING INDICATOR
  socket.on('typing_start', () => {
    if (socket.currentSession) {
      socket.to(socket.currentSession).emit('user_typing', {
        userId: socket.userId,
        username: socket.username
      });
    }
  });
  
  socket.on('typing_stop', () => {
    if (socket.currentSession) {
      socket.to(socket.currentSession).emit('user_stopped_typing', {
        userId: socket.userId
      });
    }
  });
  
  // WEBRTC SIGNALING
  socket.on('webrtc_offer', (data) => {
    socket.to(data.targetUserId).emit('webrtc_offer', {
      offer: data.offer,
      fromUserId: socket.userId,
      fromUsername: socket.username
    });
  });
  
  socket.on('webrtc_answer', (data) => {
    socket.to(data.targetUserId).emit('webrtc_answer', {
      answer: data.answer,
      fromUserId: socket.userId
    });
  });
  
  socket.on('webrtc_ice_candidate', (data) => {
    socket.to(data.targetUserId).emit('webrtc_ice_candidate', {
      candidate: data.candidate,
      fromUserId: socket.userId
    });
  });
  
  // DISCONNECT HANDLING
  socket.on('disconnect', () => {
    console.log(`[SOCKET] Disconnected: ${socket.id}`);
    
    if (socket.currentSession) {
      leaveSession(socket);
    }
    
    if (socket.userId) {
      userSocketMap.delete(socket.userId);
    }
  });
  
  // HELPER FUNCTION TO LEAVE SESSION
  function leaveSession(socket) {
    const sessionCode = socket.currentSession;
    
    // Remove from session participants
    const participants = sessionParticipants.get(sessionCode);
    if (participants) {
      participants.delete(socket.id);
      if (participants.size === 0) {
        sessionParticipants.delete(sessionCode);
        // Clean up session data if no participants
        activeSessions.delete(sessionCode);
        console.log(`[SOCKET] Session ${sessionCode} cleaned up (no participants)`);
      }
    }
    
    // Remove from session data
    const sessionData = activeSessions.get(sessionCode);
    if (sessionData && socket.userId) {
      sessionData.participants.delete(socket.userId);
    }
    
    // Leave socket room
    socket.leave(sessionCode);
    
    // Notify other participants
    socket.to(sessionCode).emit('participant_left', {
      userId: socket.userId,
      username: socket.username
    });
    
    console.log(`[SOCKET] ${socket.username || socket.id} left session ${sessionCode}`);
    socket.currentSession = null;
  }
});

// ERROR HANDLING
app.use((req, res) => {
  res.status(404).render('error', {
    title: '404 - PAGE NOT FOUND',
    error: 'PAGE NOT FOUND',
    message: 'THE REQUESTED PAGE DOES NOT EXIST',
    user: req.user
  });
});

app.use((err, req, res, next) => {
  console.error('[ERROR]', err.stack);
  res.status(500).render('error', {
    title: '500 - INTERNAL ERROR',
    error: 'INTERNAL SERVER ERROR',
    message: 'SOMETHING WENT WRONG ON OUR END',
    user: req.user
  });
});

// START SERVER
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`
  ╔══════════════════════════════════════╗
  ║              CODEMEET                ║
  ║        SERVER RUNNING ON             ║
  ║         PORT ${PORT}                    ║
  ║                                      ║
  ║   BRUTALIST COLLABORATION READY      ║
  ╚══════════════════════════════════════╝
  `);
});

// GRACEFUL SHUTDOWN
process.on('SIGTERM', () => {
  console.log('[SERVER] SIGTERM received. Shutting down gracefully...');
  server.close(() => {
    console.log('[SERVER] Process terminated');
  });
});

module.exports = { app, server, io };
