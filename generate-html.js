const fs = require('fs');
const path = require('path');

const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Remote Benchmark Tool</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #f5f5f5; min-height: 100vh; }
    .container { max-width: 1200px; margin: 0 auto; padding: 20px; }
    h1 { text-align: center; margin-bottom: 30px; color: #333; }
    .status { text-align: center; padding: 15px; margin-bottom: 20px; border-radius: 8px; }
    .status.connected { background: #d4edda; color: #155724; }
    .status.disconnected { background: #f8d7da; color: #721c24; }
    .status.checking { background: #fff3cd; color: #856404; }
    .config-section { background: white; border-radius: 12px; padding: 20px; margin-bottom: 20px; }
    .config-section h2 { margin-bottom: 15px; }
    .form-group { margin-bottom: 15px; }
    .form-group label { display: block; margin-bottom: 5px; font-weight: bold; }
    .form-group input { width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 4px; font-size: 14px; }
    .tests-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 20px; margin-bottom: 30px; }
    .test-card { background: white; border-radius: 12px; padding: 20px; box-shadow: 0 2px 8px rgba(0,0,0,0.1); }
    .test-card h3 { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; }
    .test-card p { color: #666; margin-bottom: 15px; font-size: 14px; }
    .btn { padding: 10px 20px; border: none; border-radius: 6px; cursor: pointer; font-size: 14px; margin: 5px; }
    .btn:disabled { opacity: 0.5; cursor: not-allowed; }
    .btn-primary { background: #007bff; color: white; }
    .btn-success { background: #28a745; color: white; }
    .btn-secondary { background: #6c757d; color: white; }
    .terminal { background: #1e1e1e; color: #0f0; padding: 15px; border-radius: 8px; font-family: monospace; font-size: 12px; max-height: 300px; overflow-y: auto; white-space: pre-wrap; margin-top: 10px; }
    .results-section { background: white; border-radius: 12px; padding: 20px; margin-top: 30px; }
    .result-item { display: flex; justify-content: space-between; padding: 10px; border-bottom: 1px solid #eee; }
    .installed { color: #28a745; }
    .not-installed { color: #dc3545; }
  </style>
</head>
<body>
  <div class="container">
    <h1>Remote Benchmark Tool</h1>
    
    <div class="config-section">
      <h2>SSH Configuration</h2>
      <div class="form-group">
        <label>Host:</label>
        <input type="text" id="ssh-host" placeholder="192.168.1.100 or hostname">
      </div>
      <div class="form-group">
        <label>Port:</label>
        <input type="number" id="ssh-port" value="22">
      </div>
      <div class="form-group">
        <label>Username:</label>
        <input type="text" id="ssh-user" placeholder="root">
      </div>
      <div class="form-group">
        <label>Password:</label>
        <input type="password" id="ssh-pass" placeholder="password">
      </div>
      <button class="btn btn-success" onclick="saveConfig()">Save & Connect</button>
      <button class="btn btn-secondary" onclick="testConnection()">Test Connection</button>
      <div id="config-status" style="margin-top:10px;"></div>
    </div>

    <div id="status" class="status checking">Checking...</div>
    <div id="tests" class="tests-grid"></div>
    <div class="results-section">
      <h2>Results</h2>
      <div id="results"></div>
    </div>
  </div>
  <script>
    const statusEl = document.getElementById('status');
    const testsEl = document.getElementById('tests');
    const resultsEl = document.getElementById('results');
    let tests = [];

    async function saveConfig() {
      const host = document.getElementById('ssh-host').value;
      const port = document.getElementById('ssh-port').value;
      const user = document.getElementById('ssh-user').value;
      const pass = document.getElementById('ssh-pass').value;
      
      if (!host || !user) {
        document.getElementById('config-status').textContent = 'Please fill in host and username';
        return;
      }

      document.getElementById('config-status').textContent = 'Saving...';
      
      const res = await fetch('/api/config', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({host: host, port: parseInt(port), username: user, password: pass})
      });
      const data = await res.json();
      
      if (data.success) {
        document.getElementById('config-status').textContent = 'Config saved! Checking connection...';
        checkStatus();
      } else {
        document.getElementById('config-status').textContent = 'Error: ' + data.error;
      }
    }

    async function testConnection() {
      document.getElementById('config-status').textContent = 'Testing...';
      checkStatus();
    }

    async function checkStatus() {
      try {
        const res = await fetch('/api/status');
        const data = await res.json();
        if (data.status === 'connected') {
          statusEl.className = 'status connected';
          statusEl.textContent = 'Server Connected';
          document.getElementById('config-status').textContent = '';
        } else {
          statusEl.className = 'status disconnected';
          statusEl.textContent = 'Server Disconnected: ' + (data.error || 'Unknown');
        }
      } catch (e) {
        statusEl.className = 'status disconnected';
        statusEl.textContent = 'Cannot connect to server';
      }
    }

    async function loadTests() {
      try {
        const res = await fetch('/api/tests');
        tests = await res.json();
      } catch (e) {
        tests = [];
      }
      renderTests();
    }

    async function renderTests() {
      testsEl.innerHTML = '';
      
      if (tests.length === 0) {
        testsEl.innerHTML = '<p>No tests available</p>';
        return;
      }
      
      for (let i = 0; i < tests.length; i++) {
        const test = tests[i];
        let installed = false;
        try {
          const r = await fetch('/api/installed/' + test.id);
          const d = await r.json();
          installed = d.installed;
        } catch {}
        const card = document.createElement('div');
        card.className = 'test-card';
        card.innerHTML = '<h3>' + (test.icon||'') + ' ' + test.name + '</h3>' +
          '<p>' + test.description + '</p>' +
          '<p class="' + (installed?'installed':'not-installed') + '">' + (installed?'[Installed]':'[Not Installed]') + '</p>' +
          '<div><button class="btn btn-secondary" data-action="install" data-id="' + test.id + '">Install</button>' +
          '<button class="btn btn-primary" '+(installed?'':'disabled ')+'data-action="run" data-id="' + test.id + '">Run Test</button></div>' +
          '<div id="output-'+test.id+'" class="terminal" style="display:none;"></div>';
        testsEl.appendChild(card);
      }
      
      document.querySelectorAll('.test-card button').forEach(function(btn) {
        btn.onclick = function() {
          const id = this.getAttribute('data-id');
          const action = this.getAttribute('data-action');
          if (action === 'install') installTest(id);
          else if (action === 'run') runTest(id);
        };
      });
    }

    async function installTest(testId) {
      const el = document.getElementById('output-'+testId);
      el.style.display = 'block'; el.textContent = 'Installing...';
      try {
        const r = await fetch('/api/install/'+testId, {method:'POST'});
        const d = await r.json();
        el.textContent = d.success ? 'Install complete!' : 'Failed: '+d.error;
        if(d.success) renderTests();
      } catch(e) { el.textContent = 'Error: '+e.message; }
    }

    async function runTest(testId) {
      const el = document.getElementById('output-'+testId);
      el.style.display = 'block'; el.textContent = 'Running...';
      try {
        const r = await fetch('/api/run/'+testId, {method:'POST', headers:{'Content-Type':'application/json'}, body:'{}'});
        const d = await r.json();
        el.textContent = d.success ? d.output : 'Failed: '+d.error;
        if(d.success) loadResults();
      } catch(e) { el.textContent = 'Error: '+e.message; }
    }

    async function loadResults() {
      const r = await fetch('/api/results');
      const files = await r.json();
      resultsEl.innerHTML = '';
      if (files.length === 0) {
        resultsEl.innerHTML = '<p>No results</p>';
        return;
      }
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        const div = document.createElement('div');
        div.className = 'result-item';
        div.innerHTML = '<span>' + f.name + '</span><button class="btn btn-secondary" data-action="view" data-name="' + f.name + '">View</button>';
        resultsEl.appendChild(div);
      }
      document.querySelectorAll('.result-item button').forEach(function(btn) {
        btn.onclick = function() {
          viewResult(this.getAttribute('data-name'));
        };
      });
    }

    async function viewResult(name) {
      const r = await fetch('/api/results/'+encodeURIComponent(name));
      alert(await r.text());
    }

    checkStatus(); loadTests(); loadResults();
  </script>
</body>
</html>`;

fs.writeFileSync(path.join(__dirname, 'public', 'index.html'), html);
console.log('OK');