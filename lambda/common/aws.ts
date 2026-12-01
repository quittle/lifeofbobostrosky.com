import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { S3Client } from "@aws-sdk/client-s3";

export const dynamoDBClient = new DynamoDBClient();
export const s3Client = new S3Client();
