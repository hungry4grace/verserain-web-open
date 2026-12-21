import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { loadUiDict } from './lib/uiDictStore.js'
import { initialUiLang } from './lib/routes.js'
import PrivacyPage from './PrivacyPage.jsx'
import DeleteAccountPage from './DeleteAccountPage.jsx'

// Apply 長輩模式 before the first paint so the page doesn't jump in size.
try { if (localStorage.getItem('verserain_elder_mode') === 'true') document.documentElement.classList.add('elder-mode'); } catch { /* ignore */ }

const RootApp = window.location.pathname.startsWith('/privacy')
  ? PrivacyPage
  : window.location.pathname.startsWith('/delete-account')
    ? DeleteAccountPage
    : App

const render = () => createRoot(document.getElementById('root')).render(
  <StrictMode>
    <RootApp />
  </StrictMode>,
)

// Fetch the starting language's UI dictionary (one small chunk; none for
// Chinese or English) before the first paint, so the page doesn't flash in
// English first. Never block for long: render anyway after 2.5 s.
if (RootApp === App) {
  Promise.race([
    loadUiDict(initialUiLang()),
    new Promise((resolve) => setTimeout(resolve, 2500)),
  ]).catch(() => null).then(render)
} else {
  render()
}
