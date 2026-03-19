const fs = require('fs');

function overrideFonts(filePath) {
    let content = fs.readFileSync(filePath, 'utf8');
    let modified = content;
    
    // Removing previous attempts just in case
    modified = modified.split(' allowFontScaling={false}').join('');
    
    // Add dynamically using regex matching first boundary character
    modified = modified.replace(/<Text([\\s\\n>])/g, '<Text allowFontScaling={false}$1');
    modified = modified.replace(/<TextInput([\\s\\n>])/g, '<TextInput allowFontScaling={false}$1');
    
    if (content !== modified) {
        fs.writeFileSync(filePath, modified, 'utf8');
        console.log('Modified', filePath);
    }
}

overrideFonts('C:/Users/danie/Downloads/CodeJury_APP/CodeJury_APP/codejury_movil-master/src/screens/auth/LoginScreen.tsx');
overrideFonts('C:/Users/danie/Downloads/CodeJury_APP/CodeJury_APP/codejury_movil-master/src/screens/auth/WelcomeScreen.tsx');
overrideFonts('C:/Users/danie/Downloads/CodeJury_APP/CodeJury_APP/codejury_movil-master/src/screens/dashboard/DashboardEvaluadorScreen.tsx');
overrideFonts('C:/Users/danie/Downloads/CodeJury_APP/CodeJury_APP/codejury_movil-master/src/components/common/Button.tsx');
