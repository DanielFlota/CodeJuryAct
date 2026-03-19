const fs = require('fs');
const path = require('path');

function processDir(dir) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    if (fs.statSync(fullPath).isDirectory()) {
      processDir(fullPath);
    } else if (fullPath.endsWith('.tsx') || fullPath.endsWith('.ts')) {
      let content = fs.readFileSync(fullPath, 'utf8');
      
      let modified = content
        .replace(/<Text([\\s>])/g, '<Text allowFontScaling={false}$1')
        .replace(/<TextInput([\\s>])/g, '<TextInput allowFontScaling={false}$1');
      
      if (modified !== content) {
        fs.writeFileSync(fullPath, modified, 'utf8');
        console.log('Modified', fullPath);
      }
    }
  }
}

try {
  processDir('./src/screens');
  processDir('./src/components');
} catch (e) {
  console.error(e);
}
