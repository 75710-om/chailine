const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient, ScanCommand, PutCommand } = require("@aws-sdk/lib-dynamodb");
const db = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const TABLE = process.env.REPORTS_TABLE;
const TTL_SECONDS = 45 * 60;
const ALLOWED = new Set(["sukhna", "library", "hostel"]);
const headers = { "content-type": "application/json; charset=utf-8", "access-control-allow-origin": "*", "access-control-allow-headers": "content-type,accept", "access-control-allow-methods": "GET,POST,OPTIONS" };
const result = (statusCode, value) => ({ statusCode, headers, body: JSON.stringify(value) });
exports.handler = async event => {
  try {
    if (event.httpMethod === "OPTIONS") return { statusCode: 204, headers, body: "" };
    if (event.httpMethod === "GET") {
      const now = Math.floor(Date.now() / 1000);
      const rows = await db.send(new ScanCommand({ TableName: TABLE, ProjectionExpression: "stallId, waitMinutes, reportedAt, expiresAt", FilterExpression: "expiresAt > :now", ExpressionAttributeValues: { ":now": now } }));
      return result(200, { reports: rows.Items || [] });
    }
    if (event.httpMethod !== "POST") return result(405, { error: "Method not allowed." });
    const body = JSON.parse(event.body || "{}");
    const { stallId, waitMinutes } = body;
    if (!ALLOWED.has(stallId) || ![2, 7, 15].includes(waitMinutes)) return result(400, { error: "Choose a listed stall and one of the three wait options." });
    const now = Math.floor(Date.now() / 1000);
    const report = { stallId, waitMinutes, reportedAt: Date.now(), expiresAt: now + TTL_SECONDS };
    await db.send(new PutCommand({ TableName: TABLE, Item: report }));
    return result(201, { report });
  } catch (error) {
    console.error("Queue API error", error);
    return result(500, { error: "The queue feed is temporarily unavailable." });
  }
};
