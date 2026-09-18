# AI-Powered Bid Compliance Verification

A working local MVP for **PDF → FastAPI → private S3 → Bedrock Converse / Amazon Nova → Pydantic → React**. No Textract, OCR service, queues, database, authentication, or bidder verification integrations are included. The normal path always uses real AWS services; only automated tests substitute AWS clients.

## Prerequisites

- Python 3.12+ and Node.js 22.12+ (or Node 24), npm.
- An AWS account with a private S3 bucket and permission to invoke Amazon Nova 2 Lite.
- S3 AWS credentials from a role, profile, environment, or backend `.env`.
- Either a Bedrock API key or IAM credentials permitted to invoke the configured inference profile.
- AWS CLI is optional for setup and diagnostics. Never paste credentials into the frontend.

## Start the backend

From `bid-compliance`:

```bash
cd backend
python -m venv .venv
# macOS/Linux
source .venv/bin/activate
# Windows PowerShell instead:
# .\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
cp .env.example .env
# Edit .env with your bucket and credentials before extracting.
uvicorn app.main:app --reload
```

PowerShell supports `Copy-Item .env.example .env`. If activation is unavailable, run `.\.venv\Scripts\python -m pip install -r requirements.txt` and `.\.venv\Scripts\python -m uvicorn app.main:app --reload` directly.

API: [http://localhost:8000](http://localhost:8000). Interactive API docs: [http://localhost:8000/docs](http://localhost:8000/docs). Health does not call AWS and can succeed before AWS is configured.

## Start the frontend

In a second terminal, from `bid-compliance`:

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). Select or drop a PDF, then click **Analyze Tender**. Keep the tab open until it completes. Backend errors appear in the upload view. Requirements, documents, compound rules, sources, conflicts, warnings and raw JSON appear after success. The frontend reports actual upload completion and an indeterminate server-processing state; it does not fabricate percentages or individual backend-stage completion.

## Environment configuration

Backend `.env` (loaded relative to the backend directory regardless of current working directory):

```dotenv
AWS_REGION=ap-south-1
S3_BUCKET_NAME=your-private-bucket-name
BEDROCK_MODEL_ID=global.amazon.nova-2-lite-v1:0
AWS_BEARER_TOKEN_BEDROCK=
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
AWS_SESSION_TOKEN=
MAX_FILE_SIZE_MB=100
BEDROCK_READ_TIMEOUT=600
BEDROCK_MAX_TOKENS=30000
ENABLE_CHUNK_FALLBACK=true
FALLBACK_ON_WARNINGS=false
CHUNK_PAGES=20
DELETE_UPLOAD_AFTER_PROCESSING=false
CORS_ORIGINS=["http://localhost:5173","http://127.0.0.1:5173"]
```

Leave access/secret keys blank when using the normal boto3 credential chain (for example an IAM role or a local AWS profile). Both keys are required if either is configured. Set `AWS_SESSION_TOKEN` for temporary credentials. Use `AWS_PROFILE` in the backend process environment to select a named CLI profile. The backend exports the Bedrock token from its `.env` into its own process for boto3's native bearer authentication; S3 uses its own SigV4 credentials. Restart FastAPI after configuration changes.

Frontend `.env` contains **only** public configuration:

```dotenv
VITE_API_BASE_URL=http://localhost:8000
VITE_API_TIMEOUT_MS=7200000
```

Every `VITE_` value is public build-time configuration. Never place AWS keys there. `.env` files are ignored by Git at both project and backend level; `.env.example` files contain no credentials.

## Set up private S3

1. Create a general-purpose S3 bucket in `ap-south-1`, matching `AWS_REGION`. Set `S3_BUCKET_NAME` to its name, without an S3 URI prefix.
2. Enable **all four Block Public Access controls** at bucket level. Keep Object Ownership set to **Bucket owner enforced** (ACLs disabled).
3. Use SSE-S3 encryption. The upload explicitly requests `AES256`; adapting to a mandatory customer-managed KMS key requires changing that setting and adding KMS permissions.
4. Add the following identity policy to the backend's IAM identity, replacing `YOUR_BUCKET`. This is an identity policy, not a public bucket policy.

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": "s3:GetBucketPublicAccessBlock",
      "Resource": "arn:aws:s3:::YOUR_BUCKET"
    },
    {
      "Effect": "Allow",
      "Action": ["s3:PutObject", "s3:GetObject", "s3:DeleteObject"],
      "Resource": "arn:aws:s3:::YOUR_BUCKET/tenders/*"
    }
  ]
}
```

The backend verifies bucket-level public access blocking before uploading. It creates `tenders/{uuid}/original.pdf` and, if needed, `tenders/{uuid}/chunk-{first-page}.pdf`. Original names are sanitized for validation and never used as object keys. No ACL, permanent URL, S3 key, or AWS credential is included in API responses.

The **Bedrock invoking identity** must also be allowed to read `arn:aws:s3:::YOUR_BUCKET/tenders/*`. When a Bedrock API key belongs to a different identity from the S3 uploader, grant that API-key identity `s3:GetObject` too. For long-term keys, use the key's **Manage in IAM Console** action. A separate account also requires a narrowly scoped bucket policy granting that identity access. Do not grant public access or disable public access blocking to fix an access error. See [Converse document input](https://docs.aws.amazon.com/bedrock/latest/userguide/conversation-inference.html) and [API key permissions](https://docs.aws.amazon.com/bedrock/latest/userguide/api-keys.html).

`DELETE_UPLOAD_AFTER_PROCESSING=true` attempts deletion on success and failure, including chunk objects. Cleanup failure is logged without object contents, and is returned as a warning when an extraction succeeds. Configure an S3 lifecycle expiration on `tenders/` as a backstop for process crashes and failed deletes. On a versioned bucket, normal deletion creates a delete marker; lifecycle rules must also expire noncurrent versions if permanent removal is required.

## Set up Bedrock and its API key

1. Open Amazon Bedrock in the configured source Region. Check Nova 2 Lite in the model catalog and test access in the playground with your invoking identity.
2. Use `global.amazon.nova-2-lite-v1:0` as the default inference profile. The model is configurable in one backend setting. AWS currently lists Mumbai as a supported **global** source Region. Global inference may process outside India; it does not imply India-only residency. See the [Nova 2 Lite model card](https://docs.aws.amazon.com/bedrock/latest/userguide/model-card-amazon-nova-2-lite.html).
3. Grant `bedrock:InvokeModel` for the inference profile and its destination foundation models. Organization SCPs and permission boundaries must allow the destinations used by global inference.
4. For development API-key authentication, open **Bedrock → API keys**. Generate a short-term key in the configured Region, or a development long-term key with an appropriate expiry. Paste it into **backend** `.env` as `AWS_BEARER_TOKEN_BEDROCK=...`. Keep separate S3 credentials or a role configured.
5. The bearer principal needs permission for `bedrock:CallWithBearerToken` and inference, as well as S3 document read access. Never log or commit the key. Keys expire; update the backend environment and restart when needed. See [AWS's boto3 bearer authentication example](https://docs.aws.amazon.com/bedrock/latest/userguide/api-keys-use.html).
6. To use IAM-only authentication later, remove the bearer token from the backend environment and `.env`, leave static keys blank, and assign the permissions to the runtime role. Service logic does not change.

Example inference identity policy for this default model (replace `ACCOUNT_ID`; adjust model resources if you select another model):

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": "bedrock:InvokeModel",
      "Resource": [
        "arn:aws:bedrock:ap-south-1:ACCOUNT_ID:inference-profile/global.amazon.nova-2-lite-v1:0",
        "arn:aws:bedrock:*::foundation-model/amazon.nova-2-lite-v1:0"
      ]
    },
    {
      "Effect": "Allow",
      "Action": "bedrock:CallWithBearerToken",
      "Resource": "*"
    },
    {
      "Effect": "Allow",
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::YOUR_BUCKET/tenders/*"
    }
  ]
}
```

These are setup examples; account-specific explicit denies still apply. No AWS resources or policies are created automatically by the application.

## API

```bash
curl http://localhost:8000/api/health
curl --max-time 7200 -X POST http://localhost:8000/api/tenders/extract \
  -F "file=@/path/to/tender.pdf;type=application/pdf"
```

On Windows, use `curl.exe` and a Windows file path; place the POST command on one line. Success is an `Extraction` JSON object; the exact schema is available from OpenAPI at `/docs`. Errors use:

```json
{"detail":{"code":"configuration_error","message":"Set S3_BUCKET_NAME in the backend environment before uploading."}}
```

Only PDFs are accepted. Extension, MIME type, nonempty content, header/EOF markers and configured size are checked. This is lightweight file validation, not a full PDF conformance/security scanner. Malformed internal structures are rejected by Bedrock or the fallback parser. Encrypted PDFs should be decrypted before upload. FastAPI spools multipart uploads before the route runs; configure a reverse-proxy request-body cap too if exposing beyond local development.

## Long documents, normalization and conflict handling

Before strict validation, a narrow format adapter converts a single evidence-document string to a one-element array and null evidence lists to empty arrays with a warning. A misplaced document-level review boolean is retained as a warning. Descriptive `conditional` values are retained as condition text (or a warning if a condition already exists), while the boolean becomes unknown. Unknown fields and incomplete extraction objects still fail validation; the adapter never supplies thresholds or eligibility decisions.

When page references lack clause labels, a single targeted Nova follow-up inspects those pages for printed headings, subclauses and list labels. Only missing clause fields can change; page numbers and requirement values are retained. A matching page and model-provided quotation containing the label are required. This is model-assisted reference recovery, not independent verification of the quotation. Unresolved labels remain null with review warnings. This adds at most one model call per whole document or fallback chunk (with bounded SDK retries), separate from JSON repair. Re-analyze previously uploaded PDFs to apply this improvement.

- The entire private S3 PDF is always attempted first. Nova receives a `document.source.s3Location.uri` block plus a text instruction via Converse. It can interpret digital text and scanned visual content. Nothing calls Textract.
- SDK read timeout defaults to 600 seconds per attempt; standard retries are capped at **3 total attempts** for transient failures. An individual extraction may involve one initial model call and at most one JSON/schema repair call, each with these bounded SDK retries.
- JSON is parsed and validated against Pydantic, with unknown fields rejected. Missing tender facts remain null; absent categories are empty arrays. Missing top-level categories are rejected rather than silently interpreted as complete extraction.
- Token-limit/context-limit stop reasons are rejected as truncation. Unsupported model stop reasons and empty responses are rejected. An invalid JSON/schema response receives one repair attempt with the original PDF still attached.
- With fallback enabled, timeout, input-limit/configuration rejection, truncation, invalid output after repair, or zero extracted requirements triggers sequential 15–20-page PDF chunks (20 by default). It does not retry every failure: authentication, access denial and service-unavailable errors are returned directly. A chunk that fails causes the whole request to fail, so partial extraction is never presented as complete.
- `pypdf` is imported only on the fallback path. It preserves the PDF pages, including scans, without extracting local text. Chunk-local physical page references are offset to original physical pages. Out-of-range chunk references are cleared and flagged. Printed page labels can differ from physical PDF page numbers; verify references during review.
- Exact semantic-payload duplicates are merged deterministically, ignoring generated IDs, confidence and sources. All differing clause/page references are retained in `sources`; the first source is also in `clause`/`source_page`. The lower known confidence is kept. Requirements with differing descriptions or conditions are retained rather than aggressively merged.
- Atomic values and recursive `AND`/`OR` rules support a future deterministic engine. Explicit turnover percentages receive narrow deterministic normalization; complex formulas remain in descriptions when they cannot be represented safely. A rule's `count` means the number of works meeting that child's threshold, not total value across works. No compliance decision is made in this slice.
- AI conflict extraction is complemented by conservative deterministic conflict candidates for matching subjects with explicit applicability disagreement or differing comparable thresholds, including Integrity Pact statements versus document requirements. Both clauses remain. Differing tender metadata is recorded in conflicts. Cross-chunk semantic contradictions with different names can escape these heuristics, so fallback adds an officer-review warning. Neither schema validation nor nonempty output proves complete extraction; model confidence is not calibrated accuracy.
- Set `FALLBACK_ON_WARNINGS=true` to also activate fallback when the whole-document model reports quality warnings. This may increase inference cost; it is off by default. The application does not split again recursively or perform an unbounded quality-repair loop. If extraction is nonempty but poor without warnings, review the source PDF and tune the prompt/model or extend the small fallback eligibility check in `tender_extractor.py`. Scanned text quality and unsupported images can require a better source PDF.

AWS documents a 1M-token context, up to five documents per request and S3 media-document input up to 2 GB combined; the application deliberately defaults to a lower 100 MB upload cap. PDFs containing CMYK/SVG image content are unsupported. These limits vary by model and can change: consult [Nova document guidelines](https://docs.aws.amazon.com/nova/latest/nova2-userguide/using-multimodal-models.html). There is no guarantee that every 80-page tender fits its output budget; increase `BEDROCK_MAX_TOKENS` within the selected model's limit or use fallback.

This is a synchronous local MVP. Each browser request waits for processing; there is no persisted job recovery or cancellation. A browser timeout/disconnect may leave server processing running, and restarting the server loses in-flight work. Align any proxy idle timeout with the multi-call fallback budget. Do not expose this unauthenticated, billable endpoint publicly without a separate deployment access boundary.

## Common errors and troubleshooting

| HTTP / code | What to check |
| --- | --- |
| 415 `invalid_file` | Select a PDF with a `.pdf` extension and PDF MIME type. |
| 422 `empty_file` / `invalid_pdf` | Empty, incomplete, encrypted or malformed PDF; re-export an unencrypted original. |
| 413 `file_too_large` | Backend `MAX_FILE_SIZE_MB` and any proxy body cap. |
| 503 `configuration_error` | Bucket name or partially configured access/secret key pair. |
| 503 `aws_authentication` | S3 needs ordinary credentials; check IAM profile/session expiry. Bedrock token expiry is independent. |
| 503 `unsafe_bucket` | Enable all four bucket Block Public Access controls. |
| 403 `s3_access_denied` | Uploader needs public-access-check and put permissions; cleanup needs delete. |
| 403 `model_access_denied` | Invoking principal needs model/profile access and S3 read permission. API-key identity can differ from the uploader. Check bucket policy, organization SCP, permission boundary and cross-region destination access. |
| 422 `model_input_rejected` | Check configured inference profile, Region, supported S3 document input, token settings, CMYK/SVG content and model limits. Fallback cannot fix a wrong model ID. |
| 502 `s3_upload_failure` | Bucket exists in the intended Region; endpoint reachable; SSE policy permits AES256. |
| 502 `bedrock_unavailable` | Service status, throttling, quotas, endpoint connectivity; SDK retries are already bounded. |
| 504 `inference_timeout` | Raise read timeout or use smaller fallback chunks; check proxy and frontend timeouts too. |
| 502 `truncated_response` | Raise allowed output tokens or enable fallback. No truncated result is returned. |
| 502 `json_parsing_failure` / `invalid_model_response` | One repair attempt failed. Verify the selected model supports the requested extraction task. |
| 502 `poor_extraction` | No requirements found, even after fallback when enabled. Check PDF readability. |

Use the Bedrock playground to separate model-access problems from the application. Confirm the **same identity**, Region and inference profile are used. A successful text-only request does not prove S3 read permission. Avoid enabling botocore debug logging on tender requests because SDK logs may contain sensitive input or authentication material. Application logs record stages, byte counts and safe error codes only.

## Development and checks

```bash
cd backend
python -m pytest -q
cd ../frontend
npm run build
npm run test:e2e
```

Tests cover upload validation, safe missing configuration, CORS, structured API responses, JSON repair bounds, truncation, an 80-page PDF split, source offset/deduplication, compound rules, Integrity Pact contradictions, private S3 checks, fallback and cleanup. These use fake AWS clients **only in tests**, do not use credentials, and do not demonstrate live Nova extraction quality. `npm run build` type-checks TypeScript before building. Browser tests use an intercepted test-only API response to verify upload, results, conflicts, document tabs, raw JSON, mobile layout, removal and errors. Playwright starts Vite automatically; it uses installed Edge on Windows. On other platforms first run `npx playwright install chromium` (or install Edge on Windows if missing).

For live acceptance: configure AWS, start both servers, upload a representative 60–80-page tender, inspect logs for the five processing stages, review page/clause references and conflicts against the PDF, and confirm the browser network tab contains only backend requests and extraction JSON. No live acceptance success should be assumed until that run completes in your account.

## Project layout

```text
backend/app/
  main.py                   FastAPI, CORS and safe error handlers
  config.py                 Environment settings and credentials
  routes/tender.py          Upload validation and extraction endpoint
  schemas/tender.py         Tender, requirement, recursive rule and conflict models
  services/s3_service.py    Private storage and cleanup
  services/bedrock_service.py  Converse, extraction prompt and one repair
  services/tender_extractor.py Whole-document-first orchestration and fallback
  services/pdf_service.py   PDF page splitting only
  services/normalization.py Normalization, page offsets, merging and conflicts
  services/errors.py        Safe AWS errors
  utils/json_parser.py      JSON and Pydantic validation
frontend/src/
  components/               Upload, processing and reusable tables
  pages/                    Tender workspace and extraction results
  services/api.ts           Axios / FormData client
  types/tender.ts           Typed extraction contract
```

The next stage can consume the extracted rules and evidence requirements for bidder-document comparison and PASS / FAIL / MISSING / MISMATCH / REVIEW outcomes. That stage is intentionally not implemented here.
