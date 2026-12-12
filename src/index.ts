import { createServer } from "node:http";
import { McpServer } from "@modelcontextprotocol/server";
import { NodeStreamableHTTPServerTransport } from "@modelcontextprotocol/node";
import * as z from "zod";

const PORT = Number(process.env.PORT || 3000);
const API_TOKEN = process.env.API_TOKEN;

function createMcpServer() {
  const server = new McpServer({
    name: "youtube-shorts-mcp",
    version: "1.0.0"
  });

  server.registerTool(
    "ping",
    {
      description: "YouTube Shorts MCP sunucusunun çalışmasını kontrol eder.",
      inputSchema: z.object({})
    },
    async () => ({
      content: [{
        type: "text",
        text: "YouTube Shorts MCP başarıyla çalışıyor!"
      }]
    })
  );

  return server;
}

const httpServer = createServer(async (req, res) => {
  if (req.url === "/health" && req.method === "GET") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ status: "ok" }));
    return;
  }

  if (req.url !== "/mcp") {
    res.writeHead(404);
    res.end("Not Found");
    return;
  }

  if (!API_TOKEN || req.headers.authorization !== `Bearer ${API_TOKEN}`) {
    res.writeHead(401, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "Unauthorized" }));
    return;
  }

  try {
    const server = createMcpServer();

    const transport = new NodeStreamableHTTPServerTransport({
      sessionIdGenerator: undefined
    });

    await server.connect(transport);
    await transport.handleRequest(req, res);
  } catch (error) {
    console.error("MCP hatası:", error);

    if (!res.headersSent) {
      res.writeHead(500);
      res.end("Internal Server Error");
    }
  }
});

httpServer.listen(PORT, "0.0.0.0", () => {
  console.log("-----------------------------------");
  console.log("YOUTUBE SHORTS MCP AKTIF");
  console.log(`Port: ${PORT}`);
  console.log("Host: 0.0.0.0");
  console.log("Güvenlik: BEARER TOKEN");
  console.log("-----------------------------------");
});
