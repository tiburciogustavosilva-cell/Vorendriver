import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// Para onde o /api vai. Padrão: a API local (porta 3001).
// Para usar a API já hospedada, crie web/.env.local com API_TARGET=https://seu-dominio (sem /api no fim).
export default defineConfig(({ mode }) => {
  const target = loadEnv(mode, process.cwd(), '').API_TARGET || 'http://localhost:3001';
  const remote = !/^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(target);
  // O proxy deixa tudo na mesma origem (cookie de login funciona sem CORS).
  // Com a API remota, o cookie volta sem domínio para o navegador guardá-lo em localhost.
  const proxy = { '/api': remote ? { target, changeOrigin: true, secure: true, cookieDomainRewrite: '' } : target };
  if (remote) console.log('API remota: ' + target);
  return {
    plugins: [react()],
    server: { port: 5173, proxy },
    preview: { proxy },
  };
});
