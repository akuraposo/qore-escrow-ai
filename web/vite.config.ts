import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  const target = env.QORE_REST_PROXY_TARGET || 'https://api-testnet.qore.host';
  const evmTarget = env.QORE_EVM_PROXY_TARGET || 'https://evm-testnet.qore.host';
  const proxy = {
    '/lcd': {
      target,
      changeOrigin: true,
      rewrite: (p: string) => p.replace(/^\/lcd/, ''),
    },
    '/evm-rpc': {
      target: evmTarget,
      changeOrigin: true,
      rewrite: (p: string) => p.replace(/^\/evm-rpc/, ''),
    },
  };
  return {
    plugins: [react(), tailwindcss()],
    server: { port: 5173, proxy },
    preview: { port: 4173, proxy },
  };
});
