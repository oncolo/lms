module.exports = {
  apps: [{
    name: 'lms',
    script: 'node_modules/next/dist/bin/next',
    args: 'start',
    cwd: 'C:\\Users\\Min\\OneDrive\\AppData\\Skrivbord\\lms',
    instances: 4,
    exec_mode: 'cluster',
    max_memory_restart: '500M',
    env: {
      NODE_ENV: 'production',
      PORT: 3000
    }
  }]
}
