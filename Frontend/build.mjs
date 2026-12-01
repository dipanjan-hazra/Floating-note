import { copyFile } from 'node:fs/promises';
await Promise.all(['index.html', 'style.css'].map(file => copyFile('src/' + file, 'dist/' + file)));
await Promise.all(['popup.html', 'popup.css', 'manifest.json'].map(file => copyFile('extension/' + file, 'extension-dist/' + file)));
