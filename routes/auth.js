const express = require('express');
const router = express.Router();
const User = require('../models/User');
const { generateToken, redirectIfAuthenticated } = require('../middleware/auth');

// GET /signup - Show signup form
router.get('/signup', redirectIfAuthenticated, (req, res) => {
  res.render('auth/signup', { 
    title: 'SIGN UP - CODEMEET',
    error: null 
  });
});

// POST /signup - Handle signup
router.post('/signup', async (req, res) => {
  try {
    const { username, email, password, confirmPassword, bio } = req.body;

    // Validation
    if (!username || !email || !password) {
      return res.render('auth/signup', {
        title: 'SIGN UP - CODEMEET',
        error: 'ALL FIELDS ARE REQUIRED'
      });
    }

    if (password !== confirmPassword) {
      return res.render('auth/signup', {
        title: 'SIGN UP - CODEMEET',
        error: 'PASSWORDS DO NOT MATCH'
      });
    }

    if (password.length < 6) {
      return res.render('auth/signup', {
        title: 'SIGN UP - CODEMEET',
        error: 'PASSWORD MUST BE AT LEAST 6 CHARACTERS'
      });
    }

    // Check if user already exists
    const existingUser = await User.findOne({
      $or: [{ email }, { username }]
    });

    if (existingUser) {
      const field = existingUser.email === email ? 'EMAIL' : 'USERNAME';
      return res.render('auth/signup', {
        title: 'SIGN UP - CODEMEET',
        error: `${field} ALREADY EXISTS`
      });
    }

    // Create new user
    const user = new User({
      username: username.trim(),
      email: email.toLowerCase().trim(),
      passwordHash: password,
      bio: bio ? bio.trim() : ''
    });

    await user.save();

    // Generate token and set cookie
    const token = generateToken(user._id);
    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
    });

    console.log(`[AUTH] New user registered: ${username}`);
    res.redirect('/dashboard');

  } catch (error) {
    console.error('[AUTH] Signup error:', error.message);
    res.render('auth/signup', {
      title: 'SIGN UP - CODEMEET',
      error: 'SIGNUP FAILED. TRY AGAIN.'
    });
  }
});

// GET /login - Show login form
router.get('/login', redirectIfAuthenticated, (req, res) => {
  res.render('auth/login', { 
    title: 'LOGIN - CODEMEET',
    error: null 
  });
});

// POST /login - Handle login
router.post('/login', async (req, res) => {
  try {
    const { emailOrUsername, password } = req.body;

    if (!emailOrUsername || !password) {
      return res.render('auth/login', {
        title: 'LOGIN - CODEMEET',
        error: 'EMAIL/USERNAME AND PASSWORD REQUIRED'
      });
    }

    // Find user by email or username
    const user = await User.findOne({
      $or: [
        { email: emailOrUsername.toLowerCase().trim() },
        { username: emailOrUsername.trim() }
      ]
    });

    if (!user) {
      return res.render('auth/login', {
        title: 'LOGIN - CODEMEET',
        error: 'INVALID CREDENTIALS'
      });
    }

    // Check password
    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      return res.render('auth/login', {
        title: 'LOGIN - CODEMEET',
        error: 'INVALID CREDENTIALS'
      });
    }

    // Update last login
    user.lastLogin = new Date();
    await user.save();

    // Generate token and set cookie
    const token = generateToken(user._id);
    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
    });

    console.log(`[AUTH] User logged in: ${user.username}`);
    res.redirect('/dashboard');

  } catch (error) {
    console.error('[AUTH] Login error:', error.message);
    res.render('auth/login', {
      title: 'LOGIN - CODEMEET',
      error: 'LOGIN FAILED. TRY AGAIN.'
    });
  }
});

// POST /logout - Handle logout
router.post('/logout', (req, res) => {
  res.clearCookie('token');
  console.log('[AUTH] User logged out');
  res.redirect('/');
});

// GET /profile - Show profile page
router.get('/profile', require('../middleware/auth').authenticateToken, (req, res) => {
  res.render('auth/profile', {
    title: 'PROFILE - CODEMEET',
    user: req.user,
    success: null,
    error: null
  });
});

// POST /profile - Update profile
router.post('/profile', require('../middleware/auth').authenticateToken, async (req, res) => {
  try {
    const { username, bio, avatar } = req.body;
    const user = req.user;

    // Validation
    if (!username || username.trim().length < 3) {
      return res.render('auth/profile', {
        title: 'PROFILE - CODEMEET',
        user: req.user,
        success: null,
        error: 'USERNAME MUST BE AT LEAST 3 CHARACTERS'
      });
    }

    // Check if username is taken by someone else
    if (username.trim() !== user.username) {
      const existingUser = await User.findOne({ username: username.trim() });
      if (existingUser) {
        return res.render('auth/profile', {
          title: 'PROFILE - CODEMEET',
          user: req.user,
          success: null,
          error: 'USERNAME ALREADY TAKEN'
        });
      }
    }

    // Update user
    user.username = username.trim();
    user.bio = bio ? bio.trim() : '';
    if (avatar && avatar.trim()) {
      user.avatar = avatar.trim();
    }

    await user.save();

    console.log(`[AUTH] Profile updated: ${user.username}`);
    res.render('auth/profile', {
      title: 'PROFILE - CODEMEET',
      user: user,
      success: 'PROFILE UPDATED SUCCESSFULLY',
      error: null
    });

  } catch (error) {
    console.error('[AUTH] Profile update error:', error.message);
    res.render('auth/profile', {
      title: 'PROFILE - CODEMEET',
      user: req.user,
      success: null,
      error: 'PROFILE UPDATE FAILED'
    });
  }
});

module.exports = router;
