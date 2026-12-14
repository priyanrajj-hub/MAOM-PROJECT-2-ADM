import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
// @ts-ignore — shared ESM RAG handler reused across Vercel serverless & Vite dev
import { runRagChat } from './api/_rag/rag_handler.js'

// https://vitejs.dev/config/
export default defineConfig({
    plugins: [
        react(),
        {
            name: 'api-chat-rag-dev-middleware',
            configureServer(server) {
                server.middlewares.use('/api/chat', async (req, res) => {
                    if (req.method !== 'POST') {
                        res.statusCode = 405
                        res.setHeader('Content-Type', 'application/json')
                        res.end(JSON.stringify({ error: 'Method not allowed' }))
                        return
                    }

                    let body = ''
                    req.on('data', chunk => { body += chunk })
                    req.on('end', async () => {
                        try {
                            const parsed = JSON.parse(body || '{}')
                            const { message, history, currentChapter } = parsed

                            if (!message || typeof message !== 'string' || !message.trim()) {
                                res.statusCode = 400
                                res.setHeader('Content-Type', 'application/json')
                                res.end(JSON.stringify({ error: 'Message is required' }))
                                return
                            }
                            if (message.length > 2000) {
                                res.statusCode = 400
                                res.setHeader('Content-Type', 'application/json')
                                res.end(JSON.stringify({ error: 'Message too long (max 2000 chars)' }))
                                return
                            }

                            const result = await runRagChat({
                                message: message.trim(),
                                history: Array.isArray(history) ? history : [],
                                currentChapter: currentChapter ?? null,
                            })
                            res.statusCode = 200
                            res.setHeader('Content-Type', 'application/json')
                            res.end(JSON.stringify(result))
                        } catch (err: any) {
                            res.statusCode = 500
                            res.setHeader('Content-Type', 'application/json')
                            res.end(JSON.stringify({ error: err?.message || 'Internal error' }))
                        }
                    })
                })
            }
        }
    ],
})
