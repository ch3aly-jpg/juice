// Copies the library into the skill folder so agents that install only the skill still get it.
import { copyFileSync } from 'node:fs'
copyFileSync(new URL('../src/juice.js', import.meta.url), new URL('../skills/juice/assets/juice.js', import.meta.url))
console.log('skills/juice/assets/juice.js updated')
