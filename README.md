# ChaiLine

**A little warmth, right on time.** ChaiLine helps students choose a nearby chai stall using the latest community queue reports and walking time.

## The winter problem

On a cold campus morning, students want a warm drink without spending their short break standing in a long queue. A stall that was quiet ten minutes ago may now be crowded. ChaiLine shows the age of each report, estimates walk plus wait time, and lets a student share a one-tap update for the next person. Queue reports expire after 45 minutes. The demo uses clearly labeled sample stalls and queue reports.

## AWS architecture

```text
Mobile browser → AWS Amplify Hosting → static HTML/CSS/JavaScript
                                      │
                                      └→ Amazon API Gateway → AWS Lambda (Node.js 22)
                                                               └→ Amazon DynamoDB
                                                                   (45-minute TTL)
```

- **AWS Amplify Hosting** serves the static web app.
- **Amazon API Gateway** exposes `GET /reports` and `POST /reports`.
- **AWS Lambda** validates the fixed stall IDs and wait choices, and reads or stores the latest report per stall.
- **Amazon DynamoDB** holds one current queue report per stall. Its TTL removes expired records after 45 minutes.
- **AWS SAM / CloudFormation** defines the deployable API, function, table and least-scope table policy in `template.yaml`.

No account, personal identity, or precise location is collected by the prototype. The browser retains a local demo report if the live API is not configured. The sample stall list is fictional and must be replaced with verified campus stalls before real use.

## Run the demo locally

From this directory, serve the files with any static web server. For example:

```sh
python -m http.server 8080
```

Open `http://localhost:8080`. Use **Update a queue** to submit a sample report. It is saved in this browser and expires from the demo view after 45 minutes.

## Deploy the API

From a configured AWS SAM environment:

```sh
sam build --template-file template.yaml
sam deploy --guided --template-file .aws-sam/build/template.yaml
```

Set `window.CHAI_CONFIG.apiBaseUrl` in `config.js` to the deployed `QueueApiUrl`, including `/prod`. Deploy the static files in this directory to Amplify Hosting, then test both the queue list and a report update. This repository does not yet contain an AWS deployment URL. AWS usage can incur charges, so check account pricing and budgets before deploying.

## Demo flow

1. See the top pick ranked by walk plus the latest queue wait.
2. Compare the three nearby stalls and inspect report freshness.
3. Submit a queue update and watch the recommendation change.
4. Explain why a stale report is marked unavailable rather than presented as live.
