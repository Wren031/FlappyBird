const fastify = require('fastify')({ logger: true });
const fs = require('fs');
const path = require('path');

// 1. Enable CORS so your React Native app can talk to this server
fastify.register(require('@fastify/cors'), { 
  origin: true 
});

// Path to our "database" file
const DATA_FILE = path.join(__dirname, 'scores.json');

// Helper: Load scores from the JSON file
const loadScores = () => {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const data = fs.readFileSync(DATA_FILE, 'utf8');
      return JSON.parse(data);
    }
  } catch (err) {
    console.error("Error reading scores file:", err);
  }
  // Default if file doesn't exist or is corrupted
  return { easy: 0, medium: 0, hard: 0 };
};

// Helper: Save scores to the JSON file
const saveScores = (scores) => {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(scores, null, 2));
  } catch (err) {
    console.error("Error saving scores file:", err);
  }
};

// Initialize our local variable with saved data
let highScores = loadScores();

// 2. GET Route: Fetch all high scores
fastify.get('/scores', async (request, reply) => {
  return highScores;
});

// 3. POST Route: Update high score
fastify.post('/scores', async (request, reply) => {
  const { difficulty, score } = request.body;

  // Validation: Check if difficulty exists in our object
  if (!difficulty || typeof score !== 'number') {
    return reply.status(400).send({ error: 'Invalid data provided' });
  }

  // Only update if the new score is higher than the existing one
  if (score > highScores[difficulty]) {
    highScores[difficulty] = score;
    saveScores(highScores); // Write to scores.json
    return { success: true, highScores };
  }

  return { success: false, message: 'Not a high score', currentHigh: highScores[difficulty] };
});

// 4. Start the Server
const start = async () => {
  try {
    // Port 3000, Host 0.0.0.0 (necessary for mobile devices to connect)
    await fastify.listen({ port: 3000, host: '0.0.0.0' });
    console.log(`Server is LIVE at http://192.168.8.34:3000`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

start();