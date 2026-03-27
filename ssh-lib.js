const Client = require('ssh2').Client;

class SSH2Shell {
  constructor(config) {
    this.config = config;
    this.client = new Client();
  }

  connect() {
    return new Promise((resolve, reject) => {
      const connConfig = {
        host: this.config.host,
        port: this.config.port || 22,
        username: this.config.username
      };

      if (this.config.password) {
        connConfig.password = this.config.password;
      } else if (this.config.privateKey) {
        connConfig.privateKey = this.config.privateKey;
        if (this.config.passphrase) {
          connConfig.passphrase = this.config.passphrase;
        }
      }

      this.client.on('ready', () => resolve());
      this.client.on('error', (err) => reject(err));
      this.client.connect(connConfig);
    });
  }

  exec(command) {
    return new Promise((resolve, reject) => {
      this.client.exec(command, (err, stream) => {
        if (err) return reject(err);
        let output = '';
        let error = '';
        stream.on('close', () => {
          if (error) reject(new Error(error));
          else resolve(output);
        });
        stream.on('data', (data) => { output += data.toString(); });
        stream.stderr.on('data', (data) => { error += data.toString(); });
      });
    });
  }

  disconnect() {
    return new Promise((resolve) => {
      this.client.end();
      resolve();
    });
  }
}

module.exports = SSH2Shell;