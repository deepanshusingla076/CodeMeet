# CodeMeet - Brutalist Real-Time Collaborative Session Platform

![CodeMeet Banner](https://via.placeholder.com/800x200/000000/00FF00?text=CODEMEET+-+BRUTALIST+COLLABORATION)

## 🔥 OVERVIEW

CodeMeet is a **brutalist-themed** real-time collaborative platform that combines Google Meet functionality with CodePad-style collaboration. Built with raw efficiency and no-nonsense design.

## ⚡ FEATURES

### 🔐 Authentication
- **JWT + bcrypt** secure authentication
- User profiles with avatars and bios
- MongoDB user storage

### 🎯 Session Management
- **Create/Join** sessions with unique 6-character codes
- **Owner controls**: approve/reject participants, lock notes, mute/remove users
- **Waiting room** functionality for controlled access
- Session-based permissions and settings

### 🚀 Real-Time Collaboration
- **Collaborative notes** with Markdown support and real-time sync
- **Chat system** with emojis and typing indicators
- **File uploads** with temporary storage (auto-delete after session)
- **Video/Voice calling** via WebRTC
- All powered by **Socket.IO**

### 🛡️ Privacy First
- **No permanent storage** of notes, chat, or files
- All session data stored **in-memory only**
- **Export functionality** for notes/chat as PDF before session ends
- Complete data cleanup after sessions

### 🎨 Brutalist UI Theme
- **Bold typography** (IBM Plex Mono + Inter)
- **High-contrast colors** (black/white/neon accents)
- **Raw grid layouts** with sharp corners
- **Minimal interactions** with direct feedback
- No rounded corners, no fluff, pure function

## 🛠️ TECH STACK

- **Backend**: Node.js + Express.js
- **Frontend**: EJS templates with brutalist CSS
- **Database**: MongoDB with Mongoose
- **Authentication**: JWT + bcryptjs
- **Real-time**: Socket.IO
- **Video/Audio**: WebRTC
- **File Upload**: Multer
- **PDF Export**: Puppeteer
- **Security**: Helmet, CORS, Rate Limiting

## 🚀 QUICK START

### Prerequisites
- Node.js (v16+)
- MongoDB (local or Atlas)
- Modern web browser with WebRTC support

### Installation

1. **Clone and install**
```bash
git clone https://github.com/your-username/codemeet.git
cd codemeet
npm install
```

2. **Configure environment**
```bash
cp .env.example .env
# Edit .env with your MongoDB URI and JWT secret
```

3. **Start MongoDB**
```bash
# Local MongoDB
mongod

# Or use MongoDB Atlas (update MONGODB_URI in .env)
```

4. **Run the application**
```bash
# Development mode
npm run dev

# Production mode
npm start
```

5. **Access the application**
```
http://localhost:3000
```

## 📁 PROJECT STRUCTURE

```
codemeet/
├── config/
│   └── database.js          # MongoDB connection
├── middleware/
│   └── auth.js               # JWT authentication middleware
├── models/
│   ├── User.js               # User schema
│   └── Session.js            # Session schema
├── routes/
│   ├── auth.js               # Authentication routes
│   └── session.js            # Session management routes
├── views/
│   ├── partials/
│   │   └── layout.ejs        # Main layout template
│   ├── auth/                 # Authentication pages
│   ├── session/              # Session pages
│   ├── index.ejs             # Landing page
│   ├── dashboard.ejs         # User dashboard
│   └── error.ejs             # Error page
├── public/
│   ├── css/
│   │   └── brutalist.css     # Brutalist theme styles
│   └── js/
│       └── brutalist.js      # Client-side functionality
├── uploads/                  # Temporary file storage
├── server.js                 # Main server file
├── package.json
└── README.md
```

## 🎮 USAGE

### Creating a Session
1. **Sign up/Login** to your account
2. **Navigate to Dashboard**
3. **Click "CREATE NEW SESSION"**
4. **Configure session settings**:
   - Title and description
   - Max participants (5-50)
   - Require approval toggle
   - Chat and file upload permissions
5. **Share the 6-character code** with participants

### Joining a Session
1. **Get session code** from session owner
2. **Enter code** on dashboard or join page
3. **Wait for approval** (if required)
4. **Start collaborating** immediately

### Session Features
- **Notes**: Real-time collaborative editing with Markdown
- **Chat**: Instant messaging with emoji support
- **Files**: Upload and share temporary files
- **Video/Voice**: WebRTC-powered calling
- **Controls**: Owner can manage all participants

## 🔧 CONFIGURATION

### Environment Variables
```env
# Database
MONGODB_URI=mongodb://localhost:27017/codemeet

# Security
JWT_SECRET=your-super-secret-jwt-key
JWT_EXPIRE=7d

# Server
PORT=3000
NODE_ENV=development

# Features
MAX_FILE_SIZE=10485760  # 10MB
STUN_SERVER=stun:stun.l.google.com:19302
```

### MongoDB Schema

**User Collection:**
```javascript
{
  username: String (unique),
  email: String (unique),
  passwordHash: String,
  avatar: String (optional),
  bio: String (optional),
  createdAt: Date,
  lastLogin: Date
}
```

**Session Collection:**
```javascript
{
  sessionCode: String (6-char unique),
  title: String,
  description: String,
  ownerId: ObjectId,
  ownerUsername: String,
  participants: [ParticipantSchema],
  settings: {
    isLocked: Boolean,
    allowChat: Boolean,
    allowFileUploads: Boolean,
    maxParticipants: Number,
    requireApproval: Boolean
  },
  status: String (active/ended/paused),
  createdAt: Date,
  endedAt: Date
}
```

## 🔗 API ENDPOINTS

### Authentication
- `GET /signup` - Signup form
- `POST /signup` - Create account
- `GET /login` - Login form
- `POST /login` - Authenticate user
- `POST /logout` - Logout user
- `GET /profile` - User profile
- `POST /profile` - Update profile

### Sessions
- `GET /session/create` - Create session form
- `POST /session/create` - Create new session
- `GET /session/join` - Join session form
- `POST /session/join` - Join existing session
- `GET /session/:code` - Session workspace
- `POST /session/:code/end` - End session (owner)
- `POST /session/:code/participant/:userId/approve` - Approve participant
- `POST /session/:code/participant/:userId/reject` - Reject participant

### Socket.IO Events

**Client to Server:**
- `authenticate` - Authenticate with JWT
- `join_session` - Join session room
- `leave_session` - Leave session room
- `notes_update` - Update collaborative notes
- `chat_message` - Send chat message
- `typing_start` / `typing_stop` - Typing indicators
- `webrtc_offer` / `webrtc_answer` / `webrtc_ice_candidate` - WebRTC signaling

**Server to Client:**
- `authenticated` - Authentication successful
- `session_joined` - Successfully joined session
- `participant_joined` / `participant_left` - Participant updates
- `notes_updated` - Notes changed by another user
- `chat_message` - New chat message
- `user_typing` / `user_stopped_typing` - Typing indicators
- `session_ended` - Session terminated
- `error` - Error messages

## 🎨 BRUTALIST DESIGN SYSTEM

### Color Palette
```css
--black: #000000
--white: #ffffff
--red: #ff0000
--neon-green: #00ff00
--neon-cyan: #00ffff
--neon-yellow: #ffff00
--dark-gray: #1a1a1a
--medium-gray: #333333
--light-gray: #666666
```

### Typography
- **Headings**: IBM Plex Mono (bold, uppercase, high contrast)
- **Body**: Inter (medium weight, clean readability)
- **Code**: IBM Plex Mono (consistent monospace)

### Design Principles
- **No rounded corners** - Everything is sharp and angular
- **High contrast** - Bold colors on black backgrounds
- **Grid-based layouts** - Structured, mathematical positioning
- **Minimal hover effects** - Direct, immediate feedback
- **Uppercase text** - Strong, commanding presence
- **Thick borders** - 2px and 4px border weights
- **Functional over beautiful** - Every element serves a purpose

## 🔐 SECURITY FEATURES

- **JWT authentication** with secure HTTP-only cookies
- **bcrypt password hashing** with salt rounds
- **Rate limiting** on API endpoints
- **CORS protection** for cross-origin requests
- **Helmet.js** for security headers
- **Input validation** and sanitization
- **Session-based access control**
- **Temporary file storage** with auto-cleanup

## 📱 BROWSER SUPPORT

- **Chrome** 80+ (recommended)
- **Firefox** 75+
- **Safari** 13+
- **Edge** 80+

*WebRTC features require modern browser support*

## 🚨 KNOWN LIMITATIONS

- **In-memory storage**: All session data is lost on server restart
- **Single server**: No clustering or load balancing
- **File size limits**: 10MB per file upload
- **Session limits**: Recommended max 50 participants per session
- **No persistence**: Chat and notes are not saved permanently

## 🔄 FUTURE ENHANCEMENTS

- [ ] **Redis integration** for session persistence
- [ ] **File encryption** for uploaded files
- [ ] **Screen sharing** via WebRTC
- [ ] **Session recording** and playback
- [ ] **Mobile app** with React Native
- [ ] **Plugin system** for extensibility
- [ ] **Advanced permissions** per participant
- [ ] **Session templates** and presets

## 🤝 CONTRIBUTING

1. **Fork the repository**
2. **Create feature branch**: `git checkout -b feature/amazing-feature`
3. **Commit changes**: `git commit -m 'Add amazing feature'`
4. **Push to branch**: `git push origin feature/amazing-feature`
5. **Open Pull Request**

### Development Guidelines
- Follow **brutalist design principles**
- Maintain **zero external dependencies** where possible
- Write **uppercase error messages** for consistency
- Use **monospace fonts** for technical elements
- Keep **high contrast** in all UI elements

## 📄 LICENSE

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 ACKNOWLEDGMENTS

- **IBM Plex** font family for typography
- **Socket.IO** for real-time communication
- **WebRTC** specification for video/audio
- **Brutalist architecture** for design inspiration
- **MongoDB** for flexible data storage

---

**Built with 💪 for maximum efficiency and zero fluff.**

*"FUNCTION OVER FORM. EFFICIENCY OVER ELEGANCE. BRUTALISM OVER BEAUTY."*
