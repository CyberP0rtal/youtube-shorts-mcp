import { createServer } from "node:http";
import { McpServer } from "@modelcontextprotocol/server";
import { NodeStreamableHTTPServerTransport } from "@modelcontextprotocol/node";
import * as z from "zod";

const PORT = Number(process.env.PORT || 3000);
const API_TOKEN = process.env.API_TOKEN;

const studioSettings = {
  animationStyle: "3D cinematic animation",
  videoDurationSeconds: 30,
  aspectRatio: "9:16",
  language: "English",
  voiceSelection: "automatic",
  subtitles: {
    enabled: true,
    language: "English",
    synchronized: true
  },
  metadataLanguage: "English",
  publishing: {
    requireApproval: true,
    platform: "YouTube Shorts"
  }
};

function createMcpServer() {
  const server = new McpServer({
    name: "youtube-shorts-mcp",
    version: "1.1.0"
  });

  server.registerTool(
    "ping",
    {
      description: "Checks whether the YouTube Shorts MCP server is working.",
      inputSchema: z.object({})
    },
    async () => ({
      content: [{
        type: "text",
        text: "YouTube Shorts MCP server is running successfully!"
      }]
    })
  );

  server.registerTool(
    "get_studio_settings",
    {
      description: "Returns the default YouTube Shorts Studio production settings.",
      inputSchema: z.object({})
    },
    async () => ({
      content: [{
        type: "text",
        text: JSON.stringify(studioSettings, null, 2)
      }]
    })
  );

  server.registerTool(
    "create_story_plan",
    {
      description:
        "Validates an AI-generated English 30-second 3D animated story plan. " +
        "Create an original story with 3 to 6 scenes. Each scene must include " +
        "timing, English narration and a detailed visual prompt.",
      inputSchema: z.object({
        title: z.string().min(3).max(100),
        premise: z.string().min(10).max(1000),
        scenes: z.array(
          z.object({
            startSecond: z.number().int().min(0).max(29),
            endSecond: z.number().int().min(1).max(30),
            narration: z.string().min(1).max(500),
            visualPrompt: z.string().min(10).max(1000)
          })
        ).min(3).max(6)
      })
    },
    async ({ title, premise, scenes }) => {
      if (scenes[0].startSecond !== 0) {
        throw new Error("The first scene must start at second 0.");
      }

      if (scenes[scenes.length - 1].endSecond !== 30) {
        throw new Error("The final scene must end at second 30.");
      }

      for (let i = 0; i < scenes.length; i++) {
        const scene = scenes[i];

        if (scene.endSecond <= scene.startSecond) {
          throw new Error(`Scene ${i + 1} has invalid timing.`);
        }

        if (i > 0 && scenes[i - 1].endSecond !== scene.startSecond) {
          throw new Error(
            `Scene ${i + 1} must start when the previous scene ends.`
          );
        }
      }

      const plan = {
        status: "validated",
        productionSettings: studioSettings,
        title,
        premise,
        scenes: scenes.map((scene, index) => ({
          sceneNumber: index + 1,
          ...scene
        })),
        nextSteps: [
          "Generate consistent 3D characters and scene images.",
          "Generate animated video scenes.",
          "Create English voice narration.",
          "Generate synchronized English subtitles.",
          "Assemble the final vertical MP4 video.",
          "Prepare English YouTube metadata.",
          "Request approval before publishing."
        ]
      };

      return {
        content: [{
          type: "text",
          text: JSON.stringify(plan, null, 2)
        }]
      };
    }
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
    console.error("MCP error:", error);

    if (!res.headersSent) {
      res.writeHead(500);
      res.end("Internal Server Error");
    }
  }
});

httpServer.listen(PORT, "0.0.0.0", () => {
  console.log("-----------------------------------");
  console.log("YOUTUBE SHORTS MCP ACTIVE");
  console.log(`Port: ${PORT}`);
  console.log("Host: 0.0.0.0");
  console.log("Security: BEARER TOKEN");
  console.log("-----------------------------------");
});
