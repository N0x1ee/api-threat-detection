const BASE = ''

export async function upload(path, file, csrf) {
  const body = new FormData()
  body.append('file', file)
  const res = await fetch(BASE + path, { method: 'POST', body, credentials: 'same-origin', headers: { 'X-CSRF-Token': csrf } })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || res.statusText)
  return data
}

export async function api(path, options = {}) {
  const { method = 'GET', body, csrf, ...rest } = options
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) }
  if (csrf && method !== 'GET') headers['X-CSRF-Token'] = csrf

  const res = await fetch(BASE + path, {
    method,
    headers,
    credentials: 'same-origin',
    body: body ? JSON.stringify(body) : undefined,
    ...rest,
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || res.statusText)
  return data
}