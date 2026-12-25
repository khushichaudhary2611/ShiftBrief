export async function request(path = '', method = 'GET', body) {
  const response = await fetch('/api/incidents' + path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: JSON.stringify(body)
  })
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || 'The request failed. Please try again.')
  return result
}
