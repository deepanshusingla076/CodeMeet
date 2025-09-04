const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadDir = path.join(__dirname, '../uploads');
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    // Generate unique filename with timestamp and random string
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const safeFileName = file.originalname.replace(/[^a-zA-Z0-9.-]/g, '_');
    cb(null, `${uniqueSuffix}_${safeFileName}`);
  }
});

const fileFilter = (req, file, cb) => {
  // Allow common file types
  const allowedTypes = [
    'text/plain',
    'text/markdown',
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/gif',
    'application/zip',
    'application/json',
    'text/csv'
  ];
  
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('UNSUPPORTED FILE TYPE'), false);
  }
};

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: parseInt(process.env.MAX_FILE_SIZE) || 10 * 1024 * 1024, // 10MB default
    files: 5 // Max 5 files per upload
  }
});

// All routes require authentication
router.use(authenticateToken);

// POST /files/upload - Upload files to session
router.post('/upload', upload.array('files', 5), async (req, res) => {
  try {
    const { sessionCode } = req.body;
    
    if (!sessionCode) {
      return res.status(400).json({ error: 'SESSION CODE REQUIRED' });
    }

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: 'NO FILES UPLOADED' });
    }

    // Validate session exists and user has access
    const Session = require('../models/Session');
    const session = await Session.findOne({ 
      sessionCode: sessionCode.toUpperCase(),
      status: 'active'
    });

    if (!session) {
      // Clean up uploaded files if session invalid
      for (const file of req.files) {
        await fs.unlink(file.path).catch(() => {});
      }
      return res.status(404).json({ error: 'SESSION NOT FOUND' });
    }

    // Check if user is in session
    const isOwner = session.isOwner(req.user._id);
    const participant = session.findParticipant(req.user._id);
    
    if (!isOwner && (!participant || participant.status !== 'approved')) {
      // Clean up files
      for (const file of req.files) {
        await fs.unlink(file.path).catch(() => {});
      }
      return res.status(403).json({ error: 'ACCESS DENIED' });
    }

    // Check if file uploads are allowed
    if (!session.settings.allowFileUploads) {
      // Clean up files
      for (const file of req.files) {
        await fs.unlink(file.path).catch(() => {});
      }
      return res.status(403).json({ error: 'FILE UPLOADS DISABLED' });
    }

    // Process uploaded files
    const uploadedFiles = req.files.map(file => ({
      id: path.basename(file.filename, path.extname(file.filename)),
      originalName: file.originalname,
      filename: file.filename,
      mimetype: file.mimetype,
      size: file.size,
      uploadedBy: req.user.username,
      uploadedAt: new Date().toISOString(),
      path: file.path
    }));

    // Store file info in session data (in-memory)
    const { io } = require('../server');
    const activeSessions = require('../server').activeSessions || new Map();
    
    if (!activeSessions.has(sessionCode)) {
      activeSessions.set(sessionCode, {
        notes: '',
        chat: [],
        files: [],
        participants: new Set()
      });
    }
    
    const sessionData = activeSessions.get(sessionCode);
    sessionData.files.push(...uploadedFiles);

    // Broadcast file upload to all session participants
    if (io) {
      io.to(sessionCode).emit('files_uploaded', {
        files: uploadedFiles,
        uploadedBy: req.user.username
      });
    }

    console.log(`[FILES] ${req.files.length} files uploaded to session ${sessionCode} by ${req.user.username}`);
    
    res.json({
      success: true,
      files: uploadedFiles
    });

  } catch (error) {
    console.error('[FILES] Upload error:', error.message);
    
    // Clean up files on error
    if (req.files) {
      for (const file of req.files) {
        await fs.unlink(file.path).catch(() => {});
      }
    }
    
    if (error.code === 'LIMIT_FILE_SIZE') {
      res.status(400).json({ error: 'FILE TOO LARGE (MAX 10MB)' });
    } else if (error.message === 'UNSUPPORTED FILE TYPE') {
      res.status(400).json({ error: 'UNSUPPORTED FILE TYPE' });
    } else {
      res.status(500).json({ error: 'FILE UPLOAD FAILED' });
    }
  }
});

// GET /files/download/:filename - Download file
router.get('/download/:filename', async (req, res) => {
  try {
    const { filename } = req.params;
    const { sessionCode } = req.query;
    
    if (!sessionCode) {
      return res.status(400).json({ error: 'SESSION CODE REQUIRED' });
    }

    // Validate session and user access
    const Session = require('../models/Session');
    const session = await Session.findOne({ 
      sessionCode: sessionCode.toUpperCase(),
      status: 'active'
    });

    if (!session) {
      return res.status(404).json({ error: 'SESSION NOT FOUND' });
    }

    const isOwner = session.isOwner(req.user._id);
    const participant = session.findParticipant(req.user._id);
    
    if (!isOwner && (!participant || participant.status !== 'approved')) {
      return res.status(403).json({ error: 'ACCESS DENIED' });
    }

    // Check if file exists in session
    const activeSessions = require('../server').activeSessions || new Map();
    const sessionData = activeSessions.get(sessionCode);
    
    if (!sessionData) {
      return res.status(404).json({ error: 'SESSION DATA NOT FOUND' });
    }

    const file = sessionData.files.find(f => f.filename === filename);
    if (!file) {
      return res.status(404).json({ error: 'FILE NOT FOUND' });
    }

    const filePath = path.join(__dirname, '../uploads', filename);
    
    // Check if file exists on disk
    try {
      await fs.access(filePath);
    } catch (error) {
      return res.status(404).json({ error: 'FILE NOT FOUND ON DISK' });
    }

    // Set headers for download
    res.setHeader('Content-Disposition', `attachment; filename="${file.originalName}"`);
    res.setHeader('Content-Type', file.mimetype);
    
    // Send file
    res.sendFile(filePath);

    console.log(`[FILES] File downloaded: ${filename} by ${req.user.username}`);

  } catch (error) {
    console.error('[FILES] Download error:', error.message);
    res.status(500).json({ error: 'FILE DOWNLOAD FAILED' });
  }
});

// DELETE /files/:filename - Delete file (uploader or owner only)
router.delete('/:filename', async (req, res) => {
  try {
    const { filename } = req.params;
    const { sessionCode } = req.body;
    
    if (!sessionCode) {
      return res.status(400).json({ error: 'SESSION CODE REQUIRED' });
    }

    // Validate session
    const Session = require('../models/Session');
    const session = await Session.findOne({ 
      sessionCode: sessionCode.toUpperCase(),
      status: 'active'
    });

    if (!session) {
      return res.status(404).json({ error: 'SESSION NOT FOUND' });
    }

    const isOwner = session.isOwner(req.user._id);
    
    // Get session data
    const activeSessions = require('../server').activeSessions || new Map();
    const sessionData = activeSessions.get(sessionCode);
    
    if (!sessionData) {
      return res.status(404).json({ error: 'SESSION DATA NOT FOUND' });
    }

    const fileIndex = sessionData.files.findIndex(f => f.filename === filename);
    if (fileIndex === -1) {
      return res.status(404).json({ error: 'FILE NOT FOUND' });
    }

    const file = sessionData.files[fileIndex];
    
    // Check permissions (owner or uploader can delete)
    if (!isOwner && file.uploadedBy !== req.user.username) {
      return res.status(403).json({ error: 'PERMISSION DENIED' });
    }

    // Remove from session data
    sessionData.files.splice(fileIndex, 1);

    // Delete file from disk
    const filePath = path.join(__dirname, '../uploads', filename);
    await fs.unlink(filePath).catch(() => {});

    // Broadcast file deletion
    const { io } = require('../server');
    if (io) {
      io.to(sessionCode).emit('file_deleted', {
        filename: filename,
        deletedBy: req.user.username
      });
    }

    console.log(`[FILES] File deleted: ${filename} by ${req.user.username}`);
    
    res.json({ success: true });

  } catch (error) {
    console.error('[FILES] Delete error:', error.message);
    res.status(500).json({ error: 'FILE DELETE FAILED' });
  }
});

// Cleanup function for session files
const cleanupSessionFiles = async (sessionCode) => {
  try {
    const activeSessions = require('../server').activeSessions || new Map();
    const sessionData = activeSessions.get(sessionCode);
    
    if (sessionData && sessionData.files) {
      for (const file of sessionData.files) {
        const filePath = path.join(__dirname, '../uploads', file.filename);
        await fs.unlink(filePath).catch(() => {});
      }
      console.log(`[FILES] Cleaned up ${sessionData.files.length} files for session ${sessionCode}`);
    }
  } catch (error) {
    console.error('[FILES] Cleanup error:', error.message);
  }
};

module.exports = { router, cleanupSessionFiles };
