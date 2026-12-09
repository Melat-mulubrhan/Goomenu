 import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
 import process from 'node:process'

 export default defineConfig(({ mode }) => {
   const env = loadEnv(mode, process.cwd(), "");

   return {
     plugins: [react()],
     server: {
       port: 1576,
       strictPort: true,
       host: "0.0.0.0",
       open: false,
       proxy: {
         "/api": {
           target: env.VITE_API_PROXY_TARGET || "http://127.0.0.1:5000",
           changeOrigin: true,
         },
       },
     },
     optimizeDeps: {
       include: ['react', 'react-dom'],
     },
     build: {
       outDir: 'dist',
       assetsDir: 'assets',
       sourcemap: false,
     },
   };
 })