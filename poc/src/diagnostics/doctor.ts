import { runProcess } from "../process/run-process.js";

interface ToolDefinition {
  name: string;
  command: string;
  args: string[];
}

interface ToolStatus {
  name: string;
  available: boolean;
  version?: string;
  error?: string;
}

const tools: ToolDefinition[] = [
  {
    name: "FFmpeg",
    command: "ffmpeg",
    args: ["-version"],
  },
  {
    name: "FFprobe",
    command: "ffprobe",
    args: ["-version"],
  },
];

async function checkTool(
  tool: ToolDefinition,
): Promise<ToolStatus> {
  try {
    const result = await runProcess(
      tool.command,
      tool.args,
    );

    const version = (result.stdout || result.stderr)
      .trim()
      .split(/\r?\n/)[0];

    return {
      name: tool.name,
      available: true,
      version: version ?? "Unknown version",
    };
  } catch (error: unknown) {
    return {
      name: tool.name,
      available: false,
      error: error instanceof Error
        ? error.message
        : String(error),
    };
  }
}

async function main(): Promise<void> {
  console.log("Kinetik Doctor");
  console.log("------------------------------");
  console.log(`Node.js: ${process.version}`);
  console.log(`Platform: ${process.platform}`);
  console.log(`Architecture: ${process.arch}`);
  console.log("------------------------------");

  const results: ToolStatus[] = [];

  for (const tool of tools) {
    const status = await checkTool(tool);

    results.push(status);

    if (status.available) {
      console.log(`[OK] ${status.name}`);
      console.log(`     ${status.version}`);
    } else {
      console.error(`[ERROR] ${status.name}`);
      console.error(`        ${status.error}`);
    }
  }

  console.log("------------------------------");

  const available = results.filter(
    (tool) => tool.available,
  ).length;

  console.log(
    `Available tools: ${available}/${tools.length}`,
  );

  if (available === tools.length) {
    console.log("All required tools are available.");
  } else {
    console.error("Some required tools are unavailable.");
    process.exitCode = 1;
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});