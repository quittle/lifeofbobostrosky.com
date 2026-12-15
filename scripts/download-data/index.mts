import { downloadMemorialWall, downloadUpdates } from "./download.mjs";
import {
  generateContactReport,
  generateMemorialWallReport,
  generateUpdatesReport,
} from "./report.mjs";
import { CloudFormationClient } from "@aws-sdk/client-cloudformation";
import process from "process";

const STACK_NAME = "lifeofbobostrosky-com";

async function main() {
  const stackName = process.env["STACK_NAME"] ?? STACK_NAME;

  const cloudformation = new CloudFormationClient({ region: "us-east-1" });
  await Promise.all([
    downloadUpdates(stackName, cloudformation),
    downloadMemorialWall(stackName, cloudformation),
  ]);

  await Promise.all([
    generateContactReport(stackName),
    generateMemorialWallReport(stackName),
    generateUpdatesReport(stackName),
  ]);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
