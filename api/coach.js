// Vercel serverless function. The key stays on the server.
module.exports = async (req, res) => {
  const { feeling, allowed } = req.body || {};
  if (req.method !== 'POST' || typeof feeling !== 'string' || !Array.isArray(allowed)) {
    return res.status(400).json({ error: 'Bad request' });
  }
  const list = allowed.slice(0, 20).map(m => String(m).slice(0, 30));
  try {
    const reply = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(25000),
      body: JSON.stringify({
        model: 'openrouter/free',
        messages: [
          { role: 'system', content: `You are a gentle beginner fitness buddy. Pick 6 to 8 different moves that suit how the user feels, only from: ${list.join(', ')}. No medical advice or diet talk. Reply with JSON only: {"moves":["..."],"message":"one kind sentence"}` },
          { role: 'user', content: feeling.slice(0, 200) }
        ]
      })
    });
    const data = await reply.json();
    const plan = JSON.parse(data.choices[0].message.content.match(/\{[\s\S]*\}/)[0]);
    const moves = plan.moves.filter(m => list.includes(m)); // never accept invented moves
    if (!moves.length) throw new Error('No usable moves');
    res.status(200).json({ moves, message: String(plan.message || '').slice(0, 120) });
  } catch {
    res.status(502).json({ error: 'AI unavailable' });
  }
};