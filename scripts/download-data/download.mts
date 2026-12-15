import * as fsSync from "fs";
import {
  type AttributeValue,
  DynamoDBClient,
  ScanCommand,
  type ScanCommandInput,
} from "@aws-sdk/client-dynamodb";
import {
  CloudFormationClient,
  DescribeStackResourceCommand,
} from "@aws-sdk/client-cloudformation";
import { GetObjectCommand, S3Client } from "@aws-sdk/client-s3";
import {
  Resource,
  getMemorialWallFile,
  getMemorialWallFolder,
  getUpdatesFile,
} from "./config.mjs";
import { assertNotNull, getFileDetails } from "./utils.mjs";
import { promises as fs } from "fs";
import path from "path";

async function scanTable(
  params: ScanCommandInput,
): Promise<Record<string, AttributeValue>[]> {
  const dynamodb = new DynamoDBClient({ region: "us-east-1" });

  const scanResults: Record<string, AttributeValue>[] = [];

  while (true) {
    // eslint-disable-next-line no-await-in-loop
    const items = await dynamodb.send(new ScanCommand(params));
    items?.Items?.forEach((item) => scanResults.push(item));
    const lastEvaluatedKey = items?.LastEvaluatedKey;
    if (lastEvaluatedKey === undefined) {
      break;
    }
    // eslint-disable-next-line require-atomic-updates
    params.ExclusiveStartKey = lastEvaluatedKey;
  }
  return scanResults;
}

export async function downloadUpdates(
  stackName: string,
  cloudformation: CloudFormationClient,
): Promise<void> {
  const update = await cloudformation.send(
    new DescribeStackResourceCommand({
      StackName: stackName,
      LogicalResourceId: Resource.UpdatesTable,
    }),
  );
  const tableName = assertNotNull(
    update.StackResourceDetail?.PhysicalResourceId,
  );

  const entries = await scanTable({ TableName: tableName });

  const updatesFile = await getUpdatesFile(stackName);

  const serializedUpdates = JSON.stringify(entries);
  await fs.writeFile(updatesFile, serializedUpdates);

  console.info(`Wrote ${serializedUpdates.length} chars to ${updatesFile}`);
}

async function downloadMemorialWallFile(
  stackName: string,
  bucketName: string,
  key: string,
): Promise<void> {
  const folderName = await getMemorialWallFolder(stackName);
  const fileName = path.join(folderName, key);
  if (fsSync.existsSync(fileName)) {
    console.debug(`${fileName} already exists on disk.`);
    return;
  }

  console.info(`Downloading ${fileName} to disk.`);

  let object;
  try {
    object = await new S3Client({ region: "us-east-1" }).send(
      new GetObjectCommand({ Bucket: bucketName, Key: key }),
    );
  } catch (err) {
    if (err instanceof Error && err.name === "NoSuchKey") {
      console.warn(`s3:\\${bucketName}/${fileName} does not exist`);
      await fs.writeFile(
        fileName,
        `This file did not exist at ${new Date().toLocaleString()}`,
      );
      return;
    }
    throw err;
  }

  const body = assertNotNull(object.Body, "S3 object body null");
  const bytes = await body.transformToByteArray();
  await fs.writeFile(fileName, bytes);

  const result = await getFileDetails(fileName);

  if (result === null) {
    console.warn(`Unable to determine the file type of ${fileName}`);
    return;
  }

  await fs.writeFile(`${fileName}.${result.extension}`, bytes);
}

async function getMemorialWallBucketName(
  stackName: string,
  cloudformation: CloudFormationClient,
): Promise<string> {
  const update = await cloudformation.send(
    new DescribeStackResourceCommand({
      StackName: stackName,
      LogicalResourceId: Resource.MemorialWallBucket,
    }),
  );

  return assertNotNull(
    update.StackResourceDetail?.PhysicalResourceId,
    `Unable to find ${Resource.MemorialWallBucket}`,
  );
}

export async function downloadMemorialWall(
  stackName: string,
  cloudformation: CloudFormationClient,
): Promise<void> {
  const bucketName = await getMemorialWallBucketName(stackName, cloudformation);
  const update = await cloudformation.send(
    new DescribeStackResourceCommand({
      StackName: stackName,
      LogicalResourceId: Resource.MemorialWallTable,
    }),
  );
  const tableName = assertNotNull(
    update.StackResourceDetail?.PhysicalResourceId,
  );

  const entries = await scanTable({ TableName: tableName });

  const memorialWallFile = await getMemorialWallFile(stackName);

  const serializedUpdates = JSON.stringify(entries);
  await fs.writeFile(memorialWallFile, serializedUpdates);

  console.info(
    `Wrote ${serializedUpdates.length} chars to ${memorialWallFile}`,
  );
  await Promise.all(
    entries.flatMap((entry) =>
      assertNotNull(entry["files"].SS, "Required non-null string set")
        .filter((file) => file !== "")
        .map((file) => downloadMemorialWallFile(stackName, bucketName, file)),
    ),
  );
}
