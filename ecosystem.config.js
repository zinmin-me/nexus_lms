const path = require("path");
const isWindows = process.platform === "win32";
const logDir = isWindows
  ? "C:\\ulearn-academy-logs"
  : "/var/log/ulearn-academy";

module.exports = {
  apps: [
    {
      name: "ulearn-backend",
      cwd: "./backend",
      script: "dist/main.js",
      instances: 1,
      exec_mode: "fork",
      env_production: {
        NODE_ENV: "production",
        PORT: 3001,
      },
      // Logging
      error_file: path.join(logDir, "backend-error.log"),
      out_file: path.join(logDir, "backend-out.log"),
      log_date_format: "YYYY-MM-DD HH:mm:ss Z",
      // Restart policy
      max_restarts: 10,
      min_uptime: "10s",
      restart_delay: 5000,
      max_memory_restart: "512M",
    },
    {
      name: "ulearn-frontend",
      cwd: "./frontend",
      script: isWindows
        ? "node_modules\\.bin\\next.cmd"
        : "node_modules/.bin/next",
      args: "start -p 3000",
      instances: 1,
      exec_mode: "fork",
      env_production: {
        NODE_ENV: "production",
        PORT: 3000,
      },
      // Logging
      error_file: path.join(logDir, "frontend-error.log"),
      out_file: path.join(logDir, "frontend-out.log"),
      log_date_format: "YYYY-MM-DD HH:mm:ss Z",
      // Restart policy
      max_restarts: 10,
      min_uptime: "10s",
      restart_delay: 5000,
      max_memory_restart: "512M",
    },
  ],
};
