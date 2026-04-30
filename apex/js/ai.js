// AI-powered food parsing via Anthropic API
export async function parseFoodEntry(description) {
  const prompt = `Parse this food description into nutritional data. Return ONLY valid JSON, no markdown, no explanation.

Food: "${description}"

Return this exact structure:
{
  "name": "short meal name",
  "calories": number,
  "protein": number (grams),
  "fat": number (grams),
  "carbs": number (grams),
  "fiber": number (grams),
  "sugar": number (grams),
  "sodium": number (mg),
  "confidence": "high" | "medium" | "low"
}

Be realistic with portion estimates. If multiple foods, sum the totals.`;

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1000,
      messages: [{ role: 'user', content: prompt }]
    })
  });

  if (!res.ok) throw new Error('AI parse failed');
  const data = await res.json();
  const text = data.content.map(b => b.text || '').join('');
  try {
    return JSON.parse(text.replace(/```json|```/g, '').trim());
  } catch {
    throw new Error('Could not parse AI response');
  }
}

export async function getWeeklySummary(entries, goals) {
  const prompt = `Analyze this week's nutrition data and give a brief, encouraging weekly summary.

Goals: ${JSON.stringify(goals)}
This week's entries: ${JSON.stringify(entries)}

Return ONLY valid JSON:
{
  "headline": "one sentence overall assessment",
  "wins": ["up to 3 short wins"],
  "tips": ["up to 2 actionable tips for next week"],
  "score": number from 1-100
}`;

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1000,
      messages: [{ role: 'user', content: prompt }]
    })
  });

  if (!res.ok) throw new Error('Summary failed');
  const data = await res.json();
  const text = data.content.map(b => b.text || '').join('');
  return JSON.parse(text.replace(/```json|```/g, '').trim());
}
