#!/usr/bin/env tsx

import { MCPServer } from '@mastra/mcp';
import { docsTool } from './tools/docs-tool';
import { config } from 'dotenv';

config({ quiet: true });

// Create MCP server with tools
const mcpServer = new MCPServer({
  name: 'Kepler Docs MCP Server',
  version: '1.0.0',
  description: 'Provides access to documentation and planet information tools',

  // Expose individual tools
  tools: {
    docsTool,
  },
});

// If this file is run directly, start the stdio server (for npx compatibility)
if (import.meta.url === `file://${process.argv[1]}`) {
  const transport = process.env.MCP_TRANSPORT || 'stdio';
  
  if (transport === 'stdio') {
    mcpServer.startStdio().catch(console.error);
  } else {
    // For SSE/HTTP transport
    const port = parseInt(process.env.MCP_PORT || '4112', 10);
    const { createServer } = await import('http');
    const baseUrl = process.env.SERVER_BASE_URL || `http://localhost:${port}`;

    const httpServer = createServer(async (req, res) => {
      const url = new URL(req.url || '', baseUrl);

      // Handle CORS for web clients
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

      if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
      }

      await mcpServer.startSSE({
        url,
        ssePath: '/sse',
        messagePath: '/message',
        req,
        res,
      });
    });

    httpServer.listen(port, () => {
      console.log(`MCP server running on ${baseUrl}/sse`);
    });

    // Graceful shutdown
    process.on('SIGINT', async () => {
      console.log('Shutting down MCP server...');
      await mcpServer.close();
      httpServer.close(() => {
        console.log('MCP server shut down complete');
        process.exit(0);
      });
    });
  }
}

export { mcpServer };