// Helper script to start Next.js server
// This is forked by utilityProcess in Electron

const path = require("path");

// Get the server path from environment or determine it
const serverPath = process.env.SERVER_PATH || path.join(__dirname, "../.next/standalone/server.js");
const serverCwd = path.dirname(serverPath);

// Change to the server directory
process.chdir(serverCwd);

// Set environment
process.env.NODE_ENV = "production";
process.env.HOSTNAME = "localhost";

// Require and run the server
require(serverPath);
