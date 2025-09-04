# CodeMeet Installation & Setup Guide

## 🚀 Quick Start

### 1. Install Dependencies
```bash
cd CodeMeet
npm install
```

### 2. Setup MongoDB
```bash
# Option A: Local MongoDB
# Install MongoDB from https://mongodb.com/try/download/community
# Start MongoDB service:
mongod

# Option B: MongoDB Atlas (Cloud)
# 1. Create account at https://cloud.mongodb.com
# 2. Create a cluster
# 3. Get connection string
# 4. Update MONGODB_URI in .env file
```

### 3. Configure Environment
```bash
# Copy environment template
cp .env.example .env

# Edit .env file with your settings:
# - MONGODB_URI (your MongoDB connection string)
# - JWT_SECRET (change to a secure random string)
# - PORT (default: 3000)
```

### 4. Start the Application
```bash
# Development mode (with auto-restart)
npm run dev

# Production mode
npm start
```

### 5. Access the Application
```
Open browser to: http://localhost:3000
```

## 📝 Default Environment Variables

```env
# Database
MONGODB_URI=mongodb://localhost:27017/codemeet

# Security (CHANGE IN PRODUCTION!)
JWT_SECRET=codemeet_brutalist_secret_key_change_this_in_production_2024
JWT_EXPIRE=7d

# Server
PORT=3000
NODE_ENV=development

# Features
MAX_FILE_SIZE=10485760  # 10MB
STUN_SERVER=stun:stun.l.google.com:19302
```

## 🎮 How to Use

### Creating Your First Session
1. **Sign Up**: Go to `/signup` and create an account
2. **Login**: Access your dashboard at `/dashboard`
3. **Create Session**: Click "CREATE NEW SESSION"
4. **Configure**: Set title, max participants, permissions
5. **Share Code**: Give the 6-character code to participants

### Joining a Session
1. **Get Code**: Obtain 6-character code from session owner
2. **Join**: Enter code on dashboard or `/session/join`
3. **Wait**: Owner approval required (if enabled)
4. **Collaborate**: Start using notes, chat, files, video/voice

### Session Features
- **📝 Real-time Notes**: Collaborative Markdown editing
- **💬 Chat**: Instant messaging with emojis
- **📁 Files**: Upload/download temporary files
- **📹 Video/Voice**: WebRTC-powered calling
- **🔒 Owner Controls**: Lock notes, mute/remove users
- **📄 Export**: Download session data as PDF

## 🛠️ Troubleshooting

### Common Issues

**1. MongoDB Connection Failed**
```bash
# Check if MongoDB is running
mongo --eval 'db.runCommand("ping").ok'

# For Atlas: verify connection string format
mongodb+srv://username:password@cluster.mongodb.net/codemeet
```

**2. Port Already in Use**
```bash
# Find process using port 3000
lsof -i :3000

# Kill the process (replace PID)
kill -9 <PID>

# Or change PORT in .env file
PORT=3001
```

**3. File Upload Issues**
```bash
# Check uploads directory exists and is writable
ls -la uploads/
chmod 755 uploads/
```

**4. WebRTC Not Working**
- Ensure HTTPS for production (WebRTC requires secure context)
- Check browser permissions for camera/microphone
- Verify STUN server accessibility

**5. PDF Export Fails**
```bash
# Install additional dependencies for puppeteer
npm install puppeteer

# For Linux, may need additional packages:
sudo apt-get install -y gconf-service libasound2 libatk1.0-0 libc6 libcairo2
```

### Browser Compatibility
- **Chrome** 80+ ✅ (Recommended)
- **Firefox** 75+ ✅
- **Safari** 13+ ✅
- **Edge** 80+ ✅

### Performance Tips
- **Sessions**: Recommended max 20-30 active participants
- **Files**: Keep uploads under 5MB for best performance
- **Notes**: Large documents (>100KB) may cause lag
- **Memory**: Server restarts clear all session data

## 🔧 Advanced Configuration

### Custom STUN/TURN Servers
```env
# Add to .env for better WebRTC connectivity
STUN_SERVER=stun:your-stun-server.com:3478
TURN_SERVER=turn:your-turn-server.com:3478
TURN_USERNAME=username
TURN_PASSWORD=password
```

### Production Deployment
```bash
# 1. Set production environment
NODE_ENV=production

# 2. Use process manager
npm install -g pm2
pm2 start server.js --name codemeet

# 3. Setup reverse proxy (nginx)
# 4. Enable HTTPS with SSL certificate
# 5. Configure firewall rules
```

### Database Backup
```bash
# Backup MongoDB
mongodump --db codemeet --out ./backup

# Restore MongoDB
mongorestore --db codemeet ./backup/codemeet
```

## 📊 Monitoring

### Check Application Health
```bash
# View logs
pm2 logs codemeet

# Monitor resources
pm2 monit

# Check active sessions
# Access MongoDB and query sessions collection
```

### Important Directories
```
CodeMeet/
├── uploads/          # Temporary file storage (auto-cleanup)
├── config/          # Database configuration
├── models/          # MongoDB schemas
├── routes/          # API endpoints
├── views/           # EJS templates
├── public/          # Static assets (CSS, JS)
├── middleware/      # Authentication & security
└── server.js        # Main application entry
```

## ⚠️ Security Notes

1. **Change JWT_SECRET** in production
2. **Use HTTPS** for production deployment
3. **Firewall** rules to limit access
4. **Rate limiting** is enabled for API endpoints
5. **File uploads** are validated and size-limited
6. **No permanent storage** of session data (privacy by design)

## 🎨 Customization

### Modify Brutalist Theme
Edit `/public/css/brutalist.css`:
- Colors: Update CSS variables in `:root`
- Fonts: Change font imports and family variables
- Layout: Modify grid systems and spacing

### Add New Features
1. Create new routes in `/routes/`
2. Add corresponding views in `/views/`
3. Update Socket.IO events in `server.js`
4. Test thoroughly

## 📞 Support

### Getting Help
1. Check this installation guide
2. Review error logs in terminal
3. Verify all dependencies are installed
4. Ensure MongoDB is running and accessible

### Common Commands
```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Start production server
npm start

# Check MongoDB connection
mongo codemeet --eval "db.users.count()"

# View application logs
tail -f /var/log/codemeet.log
```

---

**🎉 You're ready to collaborate with brutal efficiency!**

*"NO FLUFF. NO CURVES. NO COMPROMISE."*
