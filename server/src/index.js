import { createApp } from './app.js';

const PORT = Number(process.env.PORT || 5055);
const { app } = createApp();

app.listen(PORT, '0.0.0.0', () => {
  console.log(`NemoAI backend API running on http://127.0.0.1:${PORT}`);
});
