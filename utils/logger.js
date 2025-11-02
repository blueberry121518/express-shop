const fs = require('fs');
const path = require('path');

class LoggerService {
  constructor() {
    this.logDir = path.join(__dirname, '../logs');
    this.ensureLogDirectory();
  }

  ensureLogDirectory() {
    if (!fs.existsSync(this.logDir)) {
      fs.mkdirSync(this.logDir, { recursive: true });
    }
  }

  getLogFilename(type = 'app') {
    const date = new Date().toISOString().split('T')[0];
    return path.join(this.logDir, `${type}-${date}.log`);
  }

  formatMessage(level, message, metadata = {}) {
    const timestamp = new Date().toISOString();
    const metadataStr = Object.keys(metadata).length > 0 
      ? ` | ${JSON.stringify(metadata)}`
      : '';
    return `[${timestamp}] [${level.toUpperCase()}] ${message}${metadataStr}\n`;
  }

  log(level, message, metadata = {}) {
    const logMessage = this.formatMessage(level, message, metadata);
    
    // Console output
    console.log(logMessage.trim());
    
    // File output
    const logFile = this.getLogFilename();
    fs.appendFileSync(logFile, logMessage);
  }

  info(message, metadata) {
    this.log('info', message, metadata);
  }

  warn(message, metadata) {
    this.log('warn', message, metadata);
  }

  error(message, metadata) {
    this.log('error', message, metadata);
  }

  debug(message, metadata) {
    if (process.env.NODE_ENV === 'development') {
      this.log('debug', message, metadata);
    }
  }
}

module.exports = new LoggerService();

