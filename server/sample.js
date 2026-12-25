import { newIncident } from './rules.js'

const examples = [
  ['Payment requests timing out', 'Checkout API', 'Priya Rao', 'Critical', 'High', 'Investigating', 14, 'Check the payment gateway logs for upstream timeouts.'],
  ['Elevated errors on sign-in', 'Auth service', 'Aarav Shah', 'High', 'Medium', 'Open', 23, 'Compare the error rate across regions after the last deploy.'],
  ['Read replica lag above 30 seconds', 'Orders DB', 'Maya Das', 'High', 'High', 'Investigating', 48, 'Check slow queries before resuming the nightly import.'],
  ['Delayed delivery receipts', 'Notifications', 'Kabir Sen', 'Low', 'Medium', 'Open', 75, 'Review the retry queue and confirm the oldest pending job.'],
  ['Stale product thumbnails', 'Media CDN', 'Priya Rao', 'Low', 'Low', 'Resolved', 96, 'Verify the cache keys for resized images.', 'Purged the stale cache entries and checked the refreshed images.'],
  ['Worker memory usage above 85%', 'Export worker', 'Aarav Shah', 'High', 'Low', 'Resolved', 130, 'Check which export job is using the most memory.', 'Reduced the batch size and confirmed stable memory usage.']
]

export function sampleIncidents() {
  return examples.map(([title, service, owner, severity, businessImpact, status, minutes, action, resolution]) => {
    const createdAt = new Date(Date.now() - minutes * 60_000)
    const updatedAt = status === 'Open' ? createdAt : new Date(+createdAt + 5 * 60_000)
    const incident = newIncident({ title, service, owner, severity, businessImpact, action })
    return { ...incident, status, createdAt, updatedAt, ...(resolution && { resolution }) }
  })
}
