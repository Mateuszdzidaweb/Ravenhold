// Fetches what the editor works on from the dev server (server.js).
const ADDRESSES = ['/editor/api/meta', '/editor/api/map', '/editor/api/dungeons'];

const NO_SERVER = `
  <div style="grid-column:1/-1;display:grid;place-items:center;padding:40px;text-align:center">
    <div style="max-width:620px">
      <h3>The map editor can't reach its server</h3>
      <p style="color:var(--dim)">It needs a server started with the current code and <b>RAVENHOLD_DEV=1</b>, for
        example:<br>
        <code>RAVENHOLD_DEV=1 PORT=5280 DATA_DIR=&lt;scratch folder&gt; node server.js</code><br>
        then open <b>/editor</b> on that port.</p>
    </div>
  </div>`;

// `meta`: what may be placed (`known`) and what each creature is (`enemy`).
export async function loadMaps() {
  try {
    const [meta, map, dungeonFile] = await Promise.all(ADDRESSES.map(fetchJson));
    return { meta, map, dungeonFile };
  } catch (error) {
    document.querySelector('.ed').innerHTML = NO_SERVER;
    throw new Error('The editor has no server', { cause: error });
  }
}

async function fetchJson(address) {
  const response = await fetch(address);
  return response.json();
}
