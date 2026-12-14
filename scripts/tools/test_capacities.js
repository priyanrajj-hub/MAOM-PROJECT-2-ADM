const apiKey = process.env.GEMINI_API_KEY || '';
if (!apiKey) {
  console.error('Set GEMINI_API_KEY in environment before running this script.');
  process.exit(1);
}

const systemPrompt = 'You are a grounded AI tutor for Strategic Lessons from Mahābhārata.';

async function testModel(model) {
  console.log('Testing', model);
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          { role: 'user', parts: [{ text: systemPrompt }] },
          { role: 'model', parts: [{ text: 'Understood.' }] },
          { role: 'user', parts: [{ text: 'explain chapter 7' }] },
        ],
      }),
    });
    const d = await res.json();
    console.log(model, res.status, res.status === 200 ? 'SUCCESS' : d.error?.status || d);
  } catch (e) {
    console.log(model, 'FAILED', e.message);
  }
}

async function run() {
  await testModel('gemini-3-flash-preview');
  await testModel('gemini-3.1-flash-lite');
  await testModel('gemini-flash-lite-latest');
}
run();
