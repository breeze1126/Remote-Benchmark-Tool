const express = require('express');
const SSH2Shell = require('./ssh-lib');
const fs = require('fs');
const path = require('path');

const app = express();

app.use(express.json());
app.use(express.static('public'));

function loadConfig() {
  const configPath = path.join(__dirname, 'config.json');
  if (fs.existsSync(configPath)) {
    return require('./config.json');
  }
  return { server: {}, resultDir: './results' };
}

let config = loadConfig();

function loadTests() {
  const testsDir = path.join(__dirname, 'tests');
  const tests = {};
  if (fs.existsSync(testsDir)) {
    fs.readdirSync(testsDir).forEach(file => {
      if (file.endsWith('.json')) {
        const test = require(path.join(testsDir, file));
        tests[test.id] = test;
      }
    });
  }
  return tests;
}

app.get('/api/tests', (req, res) => {
  const tests = loadTests();
  const list = Object.values(tests).map(t => ({ id: t.id, name: t.name, description: t.description, icon: t.icon }));
  res.json(list);
});

app.get('/api/tests/:id', (req, res) => {
  const tests = loadTests();
  const test = tests[req.params.id];
  if (!test) return res.status(404).json({ error: 'Test not found' });
  res.json(test);
});

app.get('/api/status', async (req, res) => {
  const cfg = loadConfig();
  if (!cfg.server || !cfg.server.host || cfg.server.host === 'YOUR_SERVER_IP') {
    return res.json({ status: 'disconnected', error: 'SSH not configured' });
  }
  try {
    const ssh = new SSH2Shell(cfg.server);
    await ssh.connect();
    const result = await ssh.exec('echo ok');
    await ssh.disconnect();
    res.json({ status: 'connected', response: result });
  } catch (err) {
    res.json({ status: 'disconnected', error: err.message });
  }
});

app.post('/api/config', async (req, res) => {
  const cfg = loadConfig();
  cfg.server = {
    host: req.body.host,
    port: req.body.port || 22,
    username: req.body.username,
    password: req.body.password
  };
  fs.writeFileSync(path.join(__dirname, 'config.json'), JSON.stringify(cfg, null, 2));
  config = cfg;
  res.json({ success: true });
});

app.post('/api/install/:testId', async (req, res) => {
  const cfg = loadConfig();
  const tests = loadTests();
  const test = tests[req.params.testId];
  if (!test) return res.status(404).json({ error: 'Test not found' });
  if (!test.install) return res.json({ success: true, message: 'No install needed' });
  try {
    const ssh = new SSH2Shell(cfg.server);
    await ssh.connect();
    const result = await ssh.exec(test.install);
    await ssh.disconnect();
    res.json({ success: true, output: result });
  } catch (err) {
    res.json({ success: false, error: err.message });
  }
});

app.get('/api/installed/:testId', async (req, res) => {
  const cfg = loadConfig();
  const tests = loadTests();
  const test = tests[req.params.testId];
  if (!test || !test.installCheck) return res.json({ installed: true });
  try {
    const ssh = new SSH2Shell(cfg.server);
    await ssh.connect();
    await ssh.exec(test.installCheck);
    await ssh.disconnect();
    res.json({ installed: true });
  } catch { res.json({ installed: false }); }
});

app.post('/api/run/:testId', async (req, res) => {
  const cfg = loadConfig();
  const tests = loadTests();
  const test = tests[req.params.testId];
  if (!test) return res.status(404).json({ error: 'Test not found' });
  const subTest = req.body.subTest;
  const command = test.commands[subTest] || test.commands.default;
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  try {
    const ssh = new SSH2Shell(cfg.server);
    await ssh.connect();
    const output = await ssh.exec(command);
    const resultFile = path.join(cfg.resultDir || './results', test.id + '-' + (subTest || 'default') + '-' + timestamp + '.txt');
    fs.writeFileSync(resultFile, output);
    await ssh.disconnect();
    res.json({ success: true, output: output, resultFile: resultFile });
  } catch (err) {
    res.json({ success: false, error: err.message });
  }
});

app.get('/api/results', (req, res) => {
  const cfg = loadConfig();
  const resultsDir = cfg.resultDir || './results';
  if (!fs.existsSync(resultsDir)) return res.json([]);
  const files = fs.readdirSync(resultsDir).filter(f => f.endsWith('.txt')).map(f => ({ name: f, time: fs.statSync(path.join(resultsDir, f)).mtime })).sort((a, b) => b.time - a.time);
  res.json(files);
});

app.get('/api/results/:filename', (req, res) => {
  const cfg = loadConfig();
  const resultsDir = cfg.resultDir || './results';
  const filePath = path.join(resultsDir, req.params.filename);
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'File not found' });
  res.sendFile(filePath);
});

app.post('/api/commands/:testId', async (req, res) => {
  const testsDir = path.join(__dirname, 'tests');
  const testFile = path.join(testsDir, req.params.testId + '.json');
  
  if (!fs.existsSync(testFile)) {
    return res.status(404).json({ error: 'Test not found' });
  }
  
  try {
    const test = JSON.parse(fs.readFileSync(testFile, 'utf8'));
    const { key, command } = req.body;
    
    if (!test.commands) {
      test.commands = {};
    }
    test.commands[key] = command;
    
    fs.writeFileSync(testFile, JSON.stringify(test, null, 2));
    res.json({ success: true });
  } catch (err) {
    res.json({ success: false, error: err.message });
  }
});

const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0';
app.listen(PORT, HOST, () => { console.log('Server started: http://localhost:' + PORT); });