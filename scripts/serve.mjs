// Starts `vite preview` on the built site (dist/) and returns its URL.
import { preview } from 'vite';

export async function startPreview(port = 4173) {
  const server = await preview({ preview: { port, strictPort: true, host: '127.0.0.1' }, logLevel: 'silent' });
  return { url: `http://127.0.0.1:${port}/`, close: () => server.close() };
}
