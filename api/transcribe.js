export const config = {
  api: {
    bodyParser: {
      sizeLimit: '20mb',
    },
  },
};

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { audioData, mimeType } = req.body;
  const geminiKey = process.env.GEMINI_API_KEY;

  if (!geminiKey) return res.status(500).json({ error: 'APIキーが設定されていません' });
  if (!audioData) return res.status(400).json({ error: '音声データがありません' });

  try {
    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${geminiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [
              {
                inline_data: {
                  mime_type: mimeType || 'audio/mp4',
                  data: audioData
                }
              },
              {
                text: `この音声を文字起こしして下さい。英語は英語のまま、日本語は日本語のまま正確に書き起こしてください。
話し言葉のフィラー（えー、あの、うーん、uhm、like など）は省略し、読みやすい文章にしてください。
句読点や改行を適切に使ってください。
文字起こし結果のみを出力し、余計な説明や前置きは不要です。`
              }
            ]
          }],
          generationConfig: { maxOutputTokens: 8192 }
        })
      }
    );

    if (!geminiRes.ok) {
      const err = await geminiRes.json();
      return res.status(geminiRes.status).json({ error: err.error?.message || 'Gemini APIエラー' });
    }

    const data = await geminiRes.json();
    const transcript = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    return res.status(200).json({ transcript });

  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
