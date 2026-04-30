// GitHub Gist sync for Apex data persistence
const GIST_FILENAME = 'apex-data.json';

export async function saveToGist(token, gistId, data) {
  const body = {
    files: {
      [GIST_FILENAME]: {
        content: JSON.stringify(data, null, 2)
      }
    }
  };
  const url = gistId
    ? `https://api.github.com/gists/${gistId}`
    : 'https://api.github.com/gists';
  const method = gistId ? 'PATCH' : 'POST';
  if (!gistId) {
    body.description = 'Apex Health Tracker Data';
    body.public = false;
  }
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `token ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(body)
  });
  if (!res.ok) throw new Error('Gist save failed: ' + res.status);
  const json = await res.json();
  return json.id;
}

export async function loadFromGist(token, gistId) {
  const res = await fetch(`https://api.github.com/gists/${gistId}`, {
    headers: { Authorization: `token ${token}` }
  });
  if (!res.ok) throw new Error('Gist load failed: ' + res.status);
  const json = await res.json();
  const content = json.files[GIST_FILENAME]?.content;
  return content ? JSON.parse(content) : null;
}

export async function listGists(token) {
  const res = await fetch('https://api.github.com/gists', {
    headers: { Authorization: `token ${token}` }
  });
  if (!res.ok) throw new Error('Gist list failed');
  const gists = await res.json();
  return gists.find(g => g.files[GIST_FILENAME]) || null;
}
