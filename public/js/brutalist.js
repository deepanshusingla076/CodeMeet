// BRUTALIST THEME JAVASCRIPT
document.addEventListener('DOMContentLoaded', function() {
  console.log('[CODEMEET] Brutalist theme loaded');
  
  // ADD KEYBOARD SHORTCUTS
  document.addEventListener('keydown', function(e) {
    // Ctrl/Cmd + K for quick navigation
    if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
      e.preventDefault();
      const navbar = document.querySelector('.navbar-nav');
      if (navbar) {
        const firstLink = navbar.querySelector('a');
        if (firstLink) firstLink.focus();
      }
    }
    
    // Escape to blur active element
    if (e.key === 'Escape') {
      document.activeElement.blur();
    }
  });
  
  // ADD FORM ENHANCEMENTS
  const forms = document.querySelectorAll('form');
  forms.forEach(form => {
    // Prevent double submission
    form.addEventListener('submit', function() {
      const submitBtn = form.querySelector('button[type="submit"]');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'PROCESSING...';
        
        // Re-enable after 3 seconds (in case of errors)
        setTimeout(() => {
          submitBtn.disabled = false;
          submitBtn.textContent = submitBtn.dataset.originalText || 'SUBMIT';
        }, 3000);
      }
    });
    
    // Store original button text
    const submitBtn = form.querySelector('button[type="submit"]');
    if (submitBtn && !submitBtn.dataset.originalText) {
      submitBtn.dataset.originalText = submitBtn.textContent;
    }
  });
  
  // ADD BUTTON SOUND EFFECTS (OPTIONAL)
  const buttons = document.querySelectorAll('.btn');
  buttons.forEach(button => {
    button.addEventListener('click', function() {
      // Add click feedback
      this.style.transform = 'translate(0, 0)';
      this.style.boxShadow = '2px 2px 0 var(--black)';
      
      setTimeout(() => {
        this.style.transform = '';
        this.style.boxShadow = '';
      }, 100);
    });
  });
  
  // AUTO-UPPERCASE INPUTS (for brutalist effect)
  const textInputs = document.querySelectorAll('input[type="text"]:not([data-no-uppercase])');
  textInputs.forEach(input => {
    input.addEventListener('input', function() {
      // Don't uppercase email or password fields
      if (this.type !== 'email' && this.type !== 'password' && 
          !this.name.includes('email') && !this.name.includes('password')) {
        const start = this.selectionStart;
        const end = this.selectionEnd;
        this.value = this.value.toUpperCase();
        this.setSelectionRange(start, end);
      }
    });
  });
  
  // ADD GLITCH EFFECT TO ERRORS (OPTIONAL)
  const errorAlerts = document.querySelectorAll('.alert-error');
  errorAlerts.forEach(alert => {
    let glitchInterval;
    
    const startGlitch = () => {
      glitchInterval = setInterval(() => {
        alert.style.transform = `translate(${Math.random() * 4 - 2}px, ${Math.random() * 4 - 2}px)`;
      }, 100);
    };
    
    const stopGlitch = () => {
      clearInterval(glitchInterval);
      alert.style.transform = 'translate(0, 0)';
    };
    
    alert.addEventListener('mouseenter', startGlitch);
    alert.addEventListener('mouseleave', stopGlitch);
  });
  
  // CONSOLE BRUTALIST BANNER
  console.log(`
  ╔══════════════════════════════════════╗
  ║              CODEMEET                ║
  ║     BRUTALIST COLLABORATION          ║
  ║                                      ║
  ║   NO FLUFF. NO CURVES. NO BULLSHIT.  ║
  ╚══════════════════════════════════════╝
  `);
});

// UTILITY FUNCTIONS
window.CodeMeet = {
  // Copy text to clipboard
  copyToClipboard: function(text) {
    navigator.clipboard.writeText(text).then(() => {
      console.log('[CODEMEET] Copied to clipboard:', text);
    }).catch(err => {
      console.error('[CODEMEET] Failed to copy:', err);
    });
  },
  
  // Show notification
  notify: function(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `alert alert-${type}`;
    notification.textContent = message;
    notification.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      z-index: 1000;
      max-width: 300px;
      animation: slideIn 0.3s ease;
    `;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
      notification.remove();
    }, 3000);
  },
  
  // Format time for brutalist display
  formatTime: function(date) {
    return new Date(date).toLocaleTimeString('en-US', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit'
    });
  }
};

// ADD CSS ANIMATIONS
const style = document.createElement('style');
style.textContent = `
  @keyframes slideIn {
    from { transform: translateX(100%); opacity: 0; }
    to { transform: translateX(0); opacity: 1; }
  }
  
  @keyframes glitch {
    0% { transform: translate(0); }
    20% { transform: translate(-2px, 2px); }
    40% { transform: translate(-2px, -2px); }
    60% { transform: translate(2px, 2px); }
    80% { transform: translate(2px, -2px); }
    100% { transform: translate(0); }
  }
  
  .glitch {
    animation: glitch 0.3s linear infinite;
  }
`;
document.head.appendChild(style);
