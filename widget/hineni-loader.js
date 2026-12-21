// Hineni · הִנֵּנִי: iPhone widget (for the free Scriptable app).
// Paste this once. Each time it runs it fetches the latest Hineni widget from the site, so it stays up to date by
// itself; when offline it uses the last copy it saved.
// Setup: Scriptable → + → paste → name it "Hineni" → tap ▶ once (it learns where you are) → add a Scriptable widget
// to your home screen or lock screen and choose Script: Hineni.

const LATEST = 'https://maxatrilion1.github.io/Hineni/widget/hineni-widget.js';
const fm = FileManager.local(), saved = fm.joinPath(fm.documentsDirectory(), 'hineni-widget-latest.js');
let code = null;
try {
  const r = new Request(LATEST);
  r.timeoutInterval = 10;
  const text = await r.loadString();
  if (r.response.statusCode === 200 && text.includes('Hineni')) { code = text; fm.writeString(saved, text); }
} catch (e) {}
if (!code && fm.fileExists(saved)) code = fm.readString(saved);
if (code) {
  const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
  await new AsyncFunction(code)();
} else {
  const w = new ListWidget();
  w.addText('Hineni: connect to the internet once to load.');
  if (config.runsInWidget) Script.setWidget(w); else await w.presentSmall();
  Script.complete();
}
