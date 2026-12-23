// Starts the Chrome on this computer. Set CHROME if it lives somewhere else.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const PLACES = ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'];
export function launch(options = {}) {
  const executablePath = process.env.CHROME || PLACES.find((p) => fs.existsSync(p));
  if (!executablePath) throw new Error('Chrome was not found. Set CHROME to its path.');
  return puppeteer.launch({ executablePath, headless: 'new', ...options });
}
