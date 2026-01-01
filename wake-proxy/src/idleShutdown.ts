import { exec } from "child_process";
import fs from "fs";
import path from 'path';

// tmp folder inside the service's working directory
const tmpDir = path.join(process.cwd(), "tmp");

// create the tmp folder if it doesn't exist
if (!fs.existsSync(tmpDir)) {
  fs.mkdirSync(tmpDir, { recursive: true });
}

function checkContainers(
  services: Record<string, { route: string; composeDir: string }>,
  idleThreshold: number
) {
  Object.values(services).forEach(async (svc) => {
    const lastFile = path.join(tmpDir, `last_access_${svc.route}`);
    let lastAccess: number;
    if (fs.existsSync(lastFile)) {
      lastAccess = parseInt(fs.readFileSync(lastFile, "utf8"), 10);
    } else {
      // If no last access file, use container start time
      lastAccess = getContainerStartedAt(svc.route);
    }
    const now = Date.now();
    const idleTime = now - lastAccess;
    if (idleTime > idleThreshold * 1000) {
      //console.log(`Service ${svc.route} has been idle for ${idleTime / 1000}s, stopping...`);
      await stopContainer(svc.route, svc.composeDir);
    }
  });
}

export function startIdleShutdownChecker(services: Record<string, { route: string; composeDir: string }>, idleThreshold: number) {
  setInterval(() => {
    checkContainers(services, idleThreshold);
  }, 5 * 60 * 1000); // 5 minutes
  console.log("Initial idle shutdown check started");
  checkContainers(services, idleThreshold);
}

function getContainerStartedAt(containerName: string): number {
  // Get startedAt from docker inspect
  try {
    const cmd = `docker inspect -f '{{.State.StartedAt}}' ${containerName}`;
    const startedAtStr = require("child_process").execSync(cmd).toString().trim();
    const startedAt = new Date(startedAtStr).getTime();
    return startedAt || Date.now();
  } catch {
    return Date.now();
  }
}

async function areServicesRunning(composeDir: string): Promise<boolean> {
  return new Promise((resolve) => {
    const cmd = "docker compose ps --format=json";
    
    exec(
      cmd,
      { cwd: composeDir, env: process.env },
      (err: Error | null, stdout: string, stderr: string) => {
        if (err) {
          console.error(`Failed to check compose services:`, stderr);
          return resolve(false);
        }
        
        try {
          if (!stdout) {
            return resolve(false);
          }
          const result = JSON.parse(stdout);
          console.log("Docker compose ps result:", result);
          return resolve(Array.isArray(result) && result.length > 0);
        } catch {
          console.error(`Failed to parse docker compose ls output:`, stdout);
          return resolve(false);
        }
      }
    );
  });
}

async function stopContainer(containerName: string, composeDir: string) {
  return new Promise(async (resolve, reject) => {
    if (!await areServicesRunning(composeDir)) {
      return resolve("");
    }

    const cmd = "docker compose -f docker-compose.yml down";

    exec(
      cmd,
      { cwd: composeDir, env: process.env },
      (err: Error | null, stdout: string, stderr: string) => {
        if (!err) {
          console.log(`Stopped idle services: ${containerName}`);
          return resolve(stdout);
        }
        else {
          return reject(stderr);
        }
      }
    );
  });
  // const cmd = `docker stop ${containerName}`;
  // exec(cmd, (err, stdout, stderr) => {
  //   if (err) {
  //     console.error(`Failed to stop container ${containerName}:`, stderr);
  //   } else {
  //     console.log(`Stopped idle container: ${containerName}`);
  //   }
  // });
}
