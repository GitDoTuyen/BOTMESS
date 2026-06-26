// ============================================
//   CORE/LOGGER.JS - HỆ THỐNG LOG
// ============================================

const winston = require('winston');
const path = require('path');
const fs = require('fs-extra');
const moment = require('moment-timezone');

const logsDir = path.join(__dirname, '../logs');
fs.ensureDirSync(logsDir);

const timezoneFormat = winston.format((info) => {
  info.timestamp = moment().tz('Asia/Ho_Chi_Minh').format('YYYY-MM-DD HH:mm:ss [GMT+7]');
  return info;
});

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    timezoneFormat(),
    winston.format.printf(({ timestamp, level, message }) => {
      return `[${timestamp}] [${level.toUpperCase()}] ${message}`;
    })
  ),
  transports: [
    // Console log với màu
    new winston.transports.Console({
      format: winston.format.combine(
        timezoneFormat(),
        winston.format.colorize(),
        winston.format.printf(({ timestamp, level, message }) => {
          return `[${timestamp}] [${level}] ${message}`;
        })
      )
    }),
    // Log file chung
    new winston.transports.File({
      filename: path.join(logsDir, 'activity.log'),
      maxsize: 5 * 1024 * 1024, // 5MB
      maxFiles: 5,
    }),
    // Log lỗi riêng
    new winston.transports.File({
      filename: path.join(logsDir, 'errors.log'),
      level: 'error',
      maxsize: 5 * 1024 * 1024,
      maxFiles: 3,
    }),
  ],
});

module.exports = logger;
