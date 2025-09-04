const express = require('express');
const router = express.Router();
const Session = require('../models/Session');
const { authenticateToken } = require('../middleware/auth');

// All routes require authentication
router.use(authenticateToken);

// GET /session/create - Show create session form
router.get('/create', (req, res) => {
  res.render('session/create', {
    title: 'CREATE SESSION - CODEMEET',
    user: req.user,
    error: null
  });
});

// POST /session/create - Create new session
router.post('/create', async (req, res) => {
  try {
    const { title, description, maxParticipants, requireApproval, allowChat, allowFileUploads } = req.body;

    if (!title || title.trim().length === 0) {
      return res.render('session/create', {
        title: 'CREATE SESSION - CODEMEET',
        user: req.user,
        error: 'SESSION TITLE IS REQUIRED'
      });
    }

    // Generate unique session code
    let sessionCode;
    let isUnique = false;
    let attempts = 0;

    while (!isUnique && attempts < 10) {
      sessionCode = Session.generateSessionCode();
      const existingSession = await Session.findOne({ sessionCode });
      if (!existingSession) {
        isUnique = true;
      }
      attempts++;
    }

    if (!isUnique) {
      return res.render('session/create', {
        title: 'CREATE SESSION - CODEMEET',
        user: req.user,
        error: 'FAILED TO GENERATE UNIQUE SESSION CODE. TRY AGAIN.'
      });
    }

    // Create session
    const session = new Session({
      sessionCode,
      title: title.trim(),
      description: description ? description.trim() : '',
      ownerId: req.user._id,
      ownerUsername: req.user.username,
      settings: {
        maxParticipants: parseInt(maxParticipants) || 10,
        requireApproval: requireApproval === 'on',
        allowChat: allowChat !== 'off', // Default true
        allowFileUploads: allowFileUploads !== 'off' // Default true
      }
    });

    await session.save();
    console.log(`[SESSION] Created: ${sessionCode} by ${req.user.username}`);

    res.redirect(`/session/${sessionCode}`);

  } catch (error) {
    console.error('[SESSION] Create error:', error.message);
    res.render('session/create', {
      title: 'CREATE SESSION - CODEMEET',
      user: req.user,
      error: 'FAILED TO CREATE SESSION. TRY AGAIN.'
    });
  }
});

// GET /session/join - Show join session form
router.get('/join', (req, res) => {
  res.render('session/join', {
    title: 'JOIN SESSION - CODEMEET',
    user: req.user,
    error: null
  });
});

// POST /session/join - Join existing session
router.post('/join', async (req, res) => {
  try {
    const { sessionCode } = req.body;

    if (!sessionCode || sessionCode.trim().length !== 6) {
      return res.render('session/join', {
        title: 'JOIN SESSION - CODEMEET',
        user: req.user,
        error: 'INVALID SESSION CODE FORMAT'
      });
    }

    const session = await Session.findOne({ 
      sessionCode: sessionCode.trim().toUpperCase(),
      status: 'active'
    });

    if (!session) {
      return res.render('session/join', {
        title: 'JOIN SESSION - CODEMEET',
        user: req.user,
        error: 'SESSION NOT FOUND OR ENDED'
      });
    }

    // Check if session is full
    const approvedParticipants = session.participants.filter(p => p.status === 'approved').length;
    if (approvedParticipants >= session.settings.maxParticipants) {
      return res.render('session/join', {
        title: 'JOIN SESSION - CODEMEET',
        user: req.user,
        error: 'SESSION IS FULL'
      });
    }

    res.redirect(`/session/${session.sessionCode}`);

  } catch (error) {
    console.error('[SESSION] Join error:', error.message);
    res.render('session/join', {
      title: 'JOIN SESSION - CODEMEET',
      user: req.user,
      error: 'FAILED TO JOIN SESSION. TRY AGAIN.'
    });
  }
});

// GET /session/:code - Session workspace
router.get('/:code', async (req, res) => {
  try {
    const { code } = req.params;
    
    const session = await Session.findOne({ 
      sessionCode: code.toUpperCase(),
      status: 'active'
    }).populate('ownerId');

    if (!session) {
      return res.render('error', {
        title: 'SESSION NOT FOUND - CODEMEET',
        error: 'SESSION NOT FOUND',
        message: 'THE SESSION DOES NOT EXIST OR HAS ENDED',
        user: req.user
      });
    }

    // Check if user is owner or participant
    const isOwner = session.isOwner(req.user._id);
    const participant = session.findParticipant(req.user._id);
    
    if (!isOwner && !participant) {
      // First time joining - will be handled by Socket.IO
    } else if (participant && participant.status === 'rejected') {
      return res.render('error', {
        title: 'ACCESS DENIED - CODEMEET',
        error: 'ACCESS DENIED',
        message: 'YOU HAVE BEEN REJECTED FROM THIS SESSION',
        user: req.user
      });
    }

    res.render('session/workspace', {
      title: `${session.title} - CODEMEET`,
      user: req.user,
      session: session.toJSON(),
      isOwner,
      participant
    });

  } catch (error) {
    console.error('[SESSION] Workspace error:', error.message);
    res.render('error', {
      title: 'ERROR - CODEMEET',
      error: 'SESSION ERROR',
      message: 'FAILED TO LOAD SESSION',
      user: req.user
    });
  }
});

// POST /session/:code/end - End session (owner only)
router.post('/:code/end', async (req, res) => {
  try {
    const { code } = req.params;
    
    const session = await Session.findOne({ sessionCode: code.toUpperCase() });
    
    if (!session) {
      return res.status(404).json({ error: 'SESSION NOT FOUND' });
    }

    if (!session.isOwner(req.user._id)) {
      return res.status(403).json({ error: 'ONLY OWNER CAN END SESSION' });
    }

    session.status = 'ended';
    session.endedAt = new Date();
    await session.save();

    console.log(`[SESSION] Ended: ${code} by ${req.user.username}`);
    
    // Notify all participants via Socket.IO (if available)
    const { io } = require('../server');
    if (io) {
      io.to(code).emit('session_ended', {
        message: 'SESSION ENDED BY OWNER',
        endedBy: req.user.username
      });
    }

    res.json({ success: true });

  } catch (error) {
    console.error('[SESSION] End session error:', error.message);
    res.status(500).json({ error: 'FAILED TO END SESSION' });
  }
});

// POST /session/:code/participant/:userId/approve - Approve participant (owner only)
router.post('/:code/participant/:userId/approve', async (req, res) => {
  try {
    const { code, userId } = req.params;
    
    const session = await Session.findOne({ sessionCode: code.toUpperCase() });
    
    if (!session || !session.isOwner(req.user._id)) {
      return res.status(403).json({ error: 'UNAUTHORIZED' });
    }

    const participant = session.findParticipant(userId);
    if (!participant) {
      return res.status(404).json({ error: 'PARTICIPANT NOT FOUND' });
    }

    participant.status = 'approved';
    await session.save();

    console.log(`[SESSION] Approved participant: ${participant.username} in ${code}`);
    
    res.json({ success: true });

  } catch (error) {
    console.error('[SESSION] Approve participant error:', error.message);
    res.status(500).json({ error: 'FAILED TO APPROVE PARTICIPANT' });
  }
});

// POST /session/:code/participant/:userId/reject - Reject participant (owner only)
router.post('/:code/participant/:userId/reject', async (req, res) => {
  try {
    const { code, userId } = req.params;
    
    const session = await Session.findOne({ sessionCode: code.toUpperCase() });
    
    if (!session || !session.isOwner(req.user._id)) {
      return res.status(403).json({ error: 'UNAUTHORIZED' });
    }

    const participant = session.findParticipant(userId);
    if (!participant) {
      return res.status(404).json({ error: 'PARTICIPANT NOT FOUND' });
    }

    participant.status = 'rejected';
    await session.save();

    console.log(`[SESSION] Rejected participant: ${participant.username} in ${code}`);
    
    res.json({ success: true });

  } catch (error) {
    console.error('[SESSION] Reject participant error:', error.message);
    res.status(500).json({ error: 'FAILED TO REJECT PARTICIPANT' });
  }
});

module.exports = router;
