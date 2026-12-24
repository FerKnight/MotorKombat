// Compara version.json (siempre del servidor) con la última versión descargada
const status = document.getElementById('version');
const button = document.getElementById('check');
const menu = document.getElementById('msg');
let busy = false;

async function update(force = false) {
  if (busy || (!force && menu.style.display === 'none')) return;
  busy = true;
  try {
    const res = await fetch(`version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(res.status);
    const { version, files } = await res.json();
    if (!force && localStorage.getItem('version') === version) {
      status.textContent = `Versión ${version} (al día)`;
      return;
    }
    status.textContent = `Descargando versión ${version}…`;
    await Promise.all(files.map(async file => {
      const r = await fetch(file, { cache: 'reload' });
      if (!r.ok) throw new Error(file);
      await r.arrayBuffer();
    }));
    // Si no se puede guardar, no se recarga (evita un bucle)
    localStorage.setItem('version', version);
    if (menu.style.display !== 'none') location.reload();
  } catch {
    status.textContent = 'No se pudo comprobar la versión';
  } finally {
    busy = false;
  }
}

button.onclick = () => update(true);
document.addEventListener('visibilitychange', () => { if (!document.hidden) update(); });
setInterval(update, 120000);
update();
