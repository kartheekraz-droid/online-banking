// Small wrapper around fetch: returns the JSON, or throws an Error
// whose message can be shown to the user.
export async function api(path, body) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method: body ? 'POST' : 'GET',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Cannot reach the bank server. Check your connection and try again.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401) window.dispatchEvent(new Event('signed-out'));
    throw new Error(data.error ?? 'Cannot reach the bank server. Please try again.');
  }
  return data;
}
