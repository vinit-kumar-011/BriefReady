// Fixed inline script: no user data. Runs before first paint and follows OS until overridden.
export const themeBootScript = `(function(){
  var key='briefready-theme', root=document.documentElement, media=window.matchMedia('(prefers-color-scheme: dark)');
  function read(){try{var v=localStorage.getItem(key);return v==='light'||v==='dark'?v:null;}catch{return null;}}
  function apply(){root.dataset.theme=read()||(media.matches?'dark':'light');window.dispatchEvent(new Event('briefready-theme-change'));}
  apply();
  media.addEventListener('change',function(){if(!read())apply();});
  window.addEventListener('storage',function(e){if(e.key===key||e.key===null)apply();});
})();`;

export function setTheme(theme: 'light' | 'dark') {
  try { localStorage.setItem('briefready-theme', theme); } catch { /* usable without storage */ }
  document.documentElement.dataset.theme = theme;
  window.dispatchEvent(new Event('briefready-theme-change'));
}

export function subscribeTheme(callback: () => void) {
  window.addEventListener('briefready-theme-change', callback);
  return () => window.removeEventListener('briefready-theme-change', callback);
}

export function getTheme(): 'light' | 'dark' {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}
export function getServerTheme(): 'light' | 'dark' { return 'light'; }
