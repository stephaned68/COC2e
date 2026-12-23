// watch.mjs
import { execSync } from 'node:child_process';
import fs from 'node:fs';

let timer = null;
let isBuilding = false;

function runBuild() {
  if (isBuilding) return;
  isBuilding = true;
  console.clear();
  console.log('🔄 Changement détecté dans src/, compilation en cours...');
  try {
    execSync('node build.mjs', { stdio: 'inherit' });
  } catch {
    console.error('❌ Erreur lors de la compilation. En attente de correction...');
  } finally {
    isBuilding = false;
    console.log('👀 En écoute des modifications dans src/ (Ctrl+C pour arrêter)...');
  }
}

// Premier build au lancement
runBuild();

// Surveillance récursive du dossier src/ (supporté nativement sous Windows/macOS)
fs.watch('src', { recursive: true }, (_eventType, filename) => {
  if (!filename) return;
  clearTimeout(timer);
  timer = setTimeout(runBuild, 200);
});
