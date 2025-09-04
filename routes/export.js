const express = require('express');
const puppeteer = require('puppeteer');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');

// All routes require authentication
router.use(authenticateToken);

// POST /export/pdf - Export session data as PDF
router.post('/pdf', async (req, res) => {
  let browser = null;
  
  try {
    const { sessionCode, includeNotes, includeChat, includeFiles } = req.body;
    
    if (!sessionCode) {
      return res.status(400).json({ error: 'SESSION CODE REQUIRED' });
    }

    // Validate session and user access
    const Session = require('../models/Session');
    const session = await Session.findOne({ 
      sessionCode: sessionCode.toUpperCase()
    });

    if (!session) {
      return res.status(404).json({ error: 'SESSION NOT FOUND' });
    }

    const isOwner = session.isOwner(req.user._id);
    const participant = session.findParticipant(req.user._id);
    
    if (!isOwner && (!participant || participant.status !== 'approved')) {
      return res.status(403).json({ error: 'ACCESS DENIED' });
    }

    // Get session data
    const activeSessions = require('../server').activeSessions || new Map();
    const sessionData = activeSessions.get(sessionCode);
    
    if (!sessionData) {
      return res.status(404).json({ error: 'SESSION DATA NOT FOUND' });
    }

    // Generate HTML content for PDF
    const htmlContent = generatePDFContent(session, sessionData, {
      includeNotes: includeNotes === 'true',
      includeChat: includeChat === 'true',
      includeFiles: includeFiles === 'true',
      exportedBy: req.user.username,
      exportedAt: new Date()
    });

    // Launch puppeteer
    browser = await puppeteer.launch({
      headless: 'new',
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });
    
    const page = await browser.newPage();
    
    // Set content and generate PDF
    await page.setContent(htmlContent, { waitUntil: 'networkidle0' });
    
    const pdfBuffer = await page.pdf({
      format: 'A4',
      margin: {
        top: '20mm',
        right: '15mm',
        bottom: '20mm',
        left: '15mm'
      },
      printBackground: true,
      preferCSSPageSize: true
    });

    // Set response headers
    const filename = `codemeet-${sessionCode}-${Date.now()}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', pdfBuffer.length);

    // Send PDF
    res.send(pdfBuffer);

    console.log(`[EXPORT] PDF exported for session ${sessionCode} by ${req.user.username}`);

  } catch (error) {
    console.error('[EXPORT] PDF generation error:', error.message);
    res.status(500).json({ error: 'PDF EXPORT FAILED' });
  } finally {
    if (browser) {
      await browser.close();
    }
  }
});

// Function to generate HTML content for PDF
function generatePDFContent(session, sessionData, options) {
  const { includeNotes, includeChat, includeFiles, exportedBy, exportedAt } = options;
  
  let html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>CodeMeet Session Export</title>
      <style>
        @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;600&family=Inter:wght@400;500;600&display=swap');
        
        * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
        }
        
        body {
          font-family: 'Inter', sans-serif;
          font-size: 12px;
          line-height: 1.6;
          color: #333;
          background: #fff;
        }
        
        .header {
          background: #000;
          color: #00ff00;
          padding: 20px;
          margin-bottom: 30px;
          text-align: center;
        }
        
        .header h1 {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 24px;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 2px;
          margin-bottom: 10px;
        }
        
        .header .session-info {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 14px;
          color: #00ffff;
        }
        
        .meta-info {
          background: #f5f5f5;
          padding: 15px;
          margin-bottom: 30px;
          border-left: 4px solid #00ff00;
        }
        
        .meta-info h3 {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 14px;
          font-weight: 600;
          text-transform: uppercase;
          margin-bottom: 10px;
          color: #000;
        }
        
        .meta-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 20px;
        }
        
        .meta-item {
          font-size: 11px;
        }
        
        .meta-label {
          font-weight: 600;
          color: #666;
        }
        
        .section {
          margin-bottom: 40px;
          page-break-inside: avoid;
        }
        
        .section-title {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 16px;
          font-weight: 600;
          text-transform: uppercase;
          color: #000;
          border-bottom: 2px solid #00ff00;
          padding-bottom: 5px;
          margin-bottom: 20px;
        }
        
        .notes-content {
          background: #f9f9f9;
          padding: 20px;
          border: 1px solid #ddd;
          font-family: 'IBM Plex Mono', monospace;
          font-size: 11px;
          line-height: 1.8;
          white-space: pre-wrap;
          word-wrap: break-word;
        }
        
        .chat-message {
          margin-bottom: 15px;
          padding: 10px;
          border-left: 3px solid #00ffff;
          background: #fafafa;
        }
        
        .chat-header {
          font-size: 10px;
          color: #666;
          margin-bottom: 5px;
          font-weight: 500;
        }
        
        .chat-content {
          font-size: 11px;
          line-height: 1.5;
        }
        
        .file-item {
          padding: 10px;
          margin-bottom: 10px;
          border: 1px solid #ddd;
          background: #f9f9f9;
        }
        
        .file-name {
          font-weight: 600;
          font-size: 11px;
          margin-bottom: 5px;
          color: #333;
        }
        
        .file-meta {
          font-size: 10px;
          color: #666;
        }
        
        .footer {
          margin-top: 50px;
          padding: 20px;
          background: #f0f0f0;
          text-align: center;
          font-size: 10px;
          color: #666;
          border-top: 2px solid #ddd;
        }
        
        .page-break {
          page-break-before: always;
        }
        
        @page {
          margin: 20mm 15mm;
        }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>CodeMeet Session Export</h1>
        <div class="session-info">
          ${escapeHtml(session.title)} • CODE: ${session.sessionCode}
        </div>
      </div>
      
      <div class="meta-info">
        <h3>Session Information</h3>
        <div class="meta-grid">
          <div class="meta-item">
            <div class="meta-label">Session Code:</div>
            <div>${session.sessionCode}</div>
          </div>
          <div class="meta-item">
            <div class="meta-label">Title:</div>
            <div>${escapeHtml(session.title)}</div>
          </div>
          <div class="meta-item">
            <div class="meta-label">Owner:</div>
            <div>${escapeHtml(session.ownerUsername)}</div>
          </div>
          <div class="meta-item">
            <div class="meta-label">Created:</div>
            <div>${new Date(session.createdAt).toLocaleString()}</div>
          </div>
          <div class="meta-item">
            <div class="meta-label">Participants:</div>
            <div>${session.participants.filter(p => p.status === 'approved').length}</div>
          </div>
          <div class="meta-item">
            <div class="meta-label">Status:</div>
            <div>${session.status.toUpperCase()}</div>
          </div>
          <div class="meta-item">
            <div class="meta-label">Exported By:</div>
            <div>${escapeHtml(exportedBy)}</div>
          </div>
          <div class="meta-item">
            <div class="meta-label">Exported At:</div>
            <div>${exportedAt.toLocaleString()}</div>
          </div>
        </div>
      </div>
  `;
  
  // Description
  if (session.description) {
    html += `
      <div class="section">
        <h2 class="section-title">Description</h2>
        <div style="padding: 15px; background: #f9f9f9; border-left: 4px solid #00ffff;">
          ${escapeHtml(session.description)}
        </div>
      </div>
    `;
  }
  
  // Notes section
  if (includeNotes && sessionData.notes) {
    html += `
      <div class="section">
        <h2 class="section-title">Collaborative Notes</h2>
        <div class="notes-content">${escapeHtml(sessionData.notes)}</div>
      </div>
    `;
  }
  
  // Chat section
  if (includeChat && sessionData.chat && sessionData.chat.length > 0) {
    html += `
      <div class="section page-break">
        <h2 class="section-title">Chat Messages</h2>
    `;
    
    sessionData.chat.forEach(message => {
      const time = new Date(message.timestamp).toLocaleString();
      html += `
        <div class="chat-message">
          <div class="chat-header">
            ${escapeHtml(message.username)} • ${time}
          </div>
          <div class="chat-content">
            ${escapeHtml(message.content)}
          </div>
        </div>
      `;
    });
    
    html += `</div>`;
  }
  
  // Files section
  if (includeFiles && sessionData.files && sessionData.files.length > 0) {
    html += `
      <div class="section">
        <h2 class="section-title">Files</h2>
    `;
    
    sessionData.files.forEach(file => {
      const size = formatFileSize(file.size);
      const time = new Date(file.uploadedAt).toLocaleString();
      html += `
        <div class="file-item">
          <div class="file-name">${escapeHtml(file.originalName)}</div>
          <div class="file-meta">
            ${size} • Uploaded by ${escapeHtml(file.uploadedBy)} • ${time}
          </div>
        </div>
      `;
    });
    
    html += `</div>`;
  }
  
  // Footer
  html += `
      <div class="footer">
        <div>
          Generated by CodeMeet - Brutalist Real-Time Collaborative Platform<br>
          Exported on ${exportedAt.toLocaleString()} by ${escapeHtml(exportedBy)}
        </div>
      </div>
    </body>
    </html>
  `;
  
  return html;
}

// Helper functions
function escapeHtml(text) {
  if (!text) return '';
  const map = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  };
  return text.toString().replace(/[&<>"']/g, m => map[m]);
}

function formatFileSize(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

module.exports = router;
