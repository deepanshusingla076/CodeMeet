const mongoose = require('mongoose');

const participantSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  username: {
    type: String,
    required: true
  },
  status: {
    type: String,
    enum: ['waiting', 'approved', 'rejected'],
    default: 'waiting'
  },
  joinedAt: {
    type: Date,
    default: Date.now
  },
  isMuted: {
    type: Boolean,
    default: false
  },
  permissions: {
    canEdit: {
      type: Boolean,
      default: true
    },
    canChat: {
      type: Boolean,
      default: true
    }
  }
});

const sessionSchema = new mongoose.Schema({
  sessionCode: {
    type: String,
    required: true,
    unique: true,
    length: 6,
    uppercase: true
  },
  title: {
    type: String,
    required: true,
    maxlength: 100
  },
  description: {
    type: String,
    maxlength: 500,
    default: ''
  },
  ownerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  ownerUsername: {
    type: String,
    required: true
  },
  participants: [participantSchema],
  settings: {
    isLocked: {
      type: Boolean,
      default: false
    },
    allowChat: {
      type: Boolean,
      default: true
    },
    allowFileUploads: {
      type: Boolean,
      default: true
    },
    maxParticipants: {
      type: Number,
      default: 10,
      min: 2,
      max: 50
    },
    requireApproval: {
      type: Boolean,
      default: true
    }
  },
  status: {
    type: String,
    enum: ['active', 'ended', 'paused'],
    default: 'active'
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  endedAt: {
    type: Date,
    default: null
  }
});

// Generate unique session code
sessionSchema.statics.generateSessionCode = function() {
  const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = '';
  for (let i = 0; i < 6; i++) {
    result += characters.charAt(Math.floor(Math.random() * characters.length));
  }
  return result;
};

// Find participant by user ID
sessionSchema.methods.findParticipant = function(userId) {
  return this.participants.find(p => p.userId.toString() === userId.toString());
};

// Check if user is owner
sessionSchema.methods.isOwner = function(userId) {
  return this.ownerId.toString() === userId.toString();
};

// Add participant
sessionSchema.methods.addParticipant = function(user, status = 'waiting') {
  const existingParticipant = this.findParticipant(user._id);
  if (existingParticipant) {
    return false; // Already exists
  }
  
  this.participants.push({
    userId: user._id,
    username: user.username,
    status: status
  });
  return true;
};

// Remove participant
sessionSchema.methods.removeParticipant = function(userId) {
  this.participants = this.participants.filter(p => p.userId.toString() !== userId.toString());
};

module.exports = mongoose.model('Session', sessionSchema);
