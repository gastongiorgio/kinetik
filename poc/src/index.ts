import { platform, arch } from "node:os";

const appName: string = "Kinetik";
const appVersion: string = "0.1.0";

console.log(`${appName} v${appVersion}`);
console.log("Proof of Concept");
console.log("------------------------------");
console.log(`Node.js: ${process.version}`);
console.log(`Platform: ${platform()}`);
console.log(`Architecture: ${arch()}`);
console.log("------------------------------");
console.log("Environment ready.");