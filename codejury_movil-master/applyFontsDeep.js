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
            let modified = content;
            
            // Remove previous attempts
            modified = modified.split(' allowFontScaling={false}').join('');
            
            modified = modified.replace(/<Text([\\s\\n>])/g, '<Text allowFontScaling={false}$1');
            modified = modified.replace(/<TextInput([\\s\\n>])/g, '<TextInput allowFontScaling={false}$1');
            
            if (content !== modified) {
                fs.writeFileSync(fullPath, modified, 'utf8');
                console.log('Modified:', fullPath);
            }
        }
    }
}

try {
    const screensPath = path.resolve(__dirname, 'src', 'screens');
    const componentsPath = path.resolve(__dirname, 'src', 'components');
    console.log('Scanning:', screensPath);
    processDir(screensPath);
    console.log('Scanning:', componentsPath);
    processDir(componentsPath);
    console.log('Done scanning all screens and components');
} catch (e) {
    console.error(e);
}
