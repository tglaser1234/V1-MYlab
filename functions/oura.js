exports.handler = async function(event, context) {
  const token = process.env.OURA_TOKEN
  if (!token) return { statusCode: 500, body: JSON.stringify({ error: 'OURA_TOKEN not set' }) }

  const today = new Date().toISOString().split('T')[0]
  const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0]
  const base = 'https://api.ouraring.com/v2/usercollection'
  const headers = { Authorization: `Bearer ${token}` }

  try {
    const [readiness, sleep, hrv] = await Promise.all([
      fetch(`${base}/daily_readiness?start_date=${yesterday}&end_date=${today}`, { headers }).then(r => r.json()),
      fetch(`${base}/daily_sleep?start_date=${yesterday}&end_date=${today}`, { headers }).then(r => r.json()),
      fetch(`${base}/daily_hrv?start_date=${yesterday}&end_date=${today}`, { headers }).then(r => r.json()),
    ])

    const r = readiness?.data?.[0] || {}
    const s = sleep?.data?.[0] || {}
    const h = hrv?.data?.[0] || {}

    const readinessScore = r.score || 70
    const sleepScore = s.score || 70
    const sleepDuration = s.contributors ? Math.round((s.contributors.total_sleep || 25200) / 360) / 10 : 7.0
    const sleepEfficiency = s.contributors?.efficiency || 85
    const hrvValue = Math.round(h.average_hrv || 45)
    const restingHR = r.contributors?.resting_heart_rate || 58
    const performanceIndex = Math.min(100, Math.round(
      readinessScore * 0.4 + sleepScore * 0.35 + Math.min(hrvValue * 1.2, 100) * 0.25
    ))

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
      body: JSON.stringify({ readinessScore, sleepScore, sleepDuration, sleepEfficiency, hrvValue, restingHR, performanceIndex, date: new Date().toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' }) })
    }
  } catch (e) {
    return { statusCode: 500, body: JSON.stringify({ error: e.message }) }
  }
}
