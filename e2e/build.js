// Builds both modes of the page once, before the tests, into .e2e-site/<mode>/.
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');

module.exports = async () => {
  for (const mode of ['public', 'personal']) {
    const out = path.join(root, '.e2e-site', mode);
    fs.mkdirSync(out, { recursive: true });
    execFileSync('python3', ['-I', path.join(root, 'src', 'build.py'), path.join(root, 'src', 'base.html'), out, mode]);
    fs.copyFileSync(path.join(root, 'data', 'sample', 'data.json'), path.join(out, 'data.json'));
  }
};
