import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
// @ts-ignore — shared ESM RAG handlers reused across Vercel serverless & Vite dev
import { runRagChat } from './api/_rag/rag_handler.js'
// @ts-ignore
import { generateRagQuestions } from './api/_rag/rag_quiz_handler.js'

function readJsonBody(req: any): Promise<any> {
    return new Promise((resolve, reject) => {
        let body = ''
        req.on('data', (chunk: any) => { body += chunk })
        req.on('end', () => {
            try {
                resolve(JSON.parse(body || '{}'))
            } catch (err) {
                reject(err)
            }
        })
        req.on('error', reject)
    })
}

export default defineConfig({
    build: {
        rollupOptions: {
            output: {
                manualChunks: {
                    'react-vendor': ['react', 'react-dom', 'react-router-dom'],
                },
            },
        },
    },
    plugins: [
        react(),
        {
            name: 'api-rag-dev-middleware',
            configureServer(server) {
                server.middlewares.use('/api/chat', async (req, res) => {
                    if (req.method !== 'POST') {
                        res.statusCode = 405
                        res.setHeader('Content-Type', 'application/json')
                        res.end(JSON.stringify({ error: 'Method not allowed' }))
                        return
                    }
                    try {
                        const { message, history, currentChapter } = await readJsonBody(req)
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

                server.middlewares.use('/api/generate-questions', async (req, res) => {
                    if (req.method !== 'POST') {
                        res.statusCode = 405
                        res.setHeader('Content-Type', 'application/json')
                        res.end(JSON.stringify({ error: 'Method not allowed' }))
                        return
                    }
                    try {
                        const parsed = await readJsonBody(req)
                        const result = await generateRagQuestions({
                            chapter: Number(parsed.chapter),
                            count: Math.min(10, Math.max(1, Number(parsed.count) || 5)),
                            difficulty: parsed.difficulty || 'all',
                            topic: parsed.topic || '',
                            domain: parsed.domain || 'Dharma & Ethics',
                            excludeStems: Array.isArray(parsed.excludeStems) ? parsed.excludeStems : [],
                        })
                        res.statusCode = !result.grounded && result.error ? 503 : 200
                        res.setHeader('Content-Type', 'application/json')
                        res.end(JSON.stringify(result))
                    } catch (err: any) {
                        res.statusCode = 500
                        res.setHeader('Content-Type', 'application/json')
                        res.end(JSON.stringify({ error: err?.message || 'Internal error' }))
                    }
                })
            }
        }
    ],
})
