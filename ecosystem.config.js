module.exports = {
  apps: [
    {
      name: 'autobot247',
      script: 'bot.js',
      cwd: 'D:\\Autobot247',
      watch: false,
      autorestart: true,
      max_restarts: 10,
      restart_delay: 5000,
      env: {
        NODE_ENV: 'production',
      },
      // Ghi log ra file
      log_file: 'D:\\Autobot247\\logs\\pm2-combined.log',
      out_file: 'D:\\Autobot247\\logs\\pm2-out.log',
      error_file: 'D:\\Autobot247\\logs\\pm2-error.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      merge_logs: true,
    },
  ],
};
