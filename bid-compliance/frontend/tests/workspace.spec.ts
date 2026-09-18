import { expect, test } from "@playwright/test";

// Test-only response: the running application contains no fixture/demo path.
const requirement = {
  id: "REQ-001",
  category: "integrity_pact",
  name: "Integrity Pact",
  description: "Submission is mandatory.",
  mandatory: true,
  conditional: false,
  condition: null,
  applicability: "applicable",
  operator: null,
  value: null,
  unit: null,
  clause: "8A",
  source_page: 6,
  sources: [],
  required_documents: ["Signed Integrity Pact"],
  confidence: 0.95,
  rule: null,
};
const extraction = {
  tender: {
    tender_id: "TEST-001",
    title: "Test-only municipal works tender",
    organisation: "Test Procurement Office",
    estimated_value: null,
    currency: null,
  },
  eligibility_requirements: [requirement],
  financial_requirements: [],
  technical_requirements: [],
  statutory_requirements: [],
  evaluation_rules: [],
  contract_conditions: [],
  required_documents: [
    {
      name: "PAN Card",
      mandatory: true,
      condition: null,
      clause: "8C",
      source_page: 8,
      sources: [],
    },
  ],
  conflicts: [
    {
      description: "Conflicting Integrity Pact requirements",
      clause_a: "8A",
      page_a: 6,
      clause_b: "12",
      page_b: 65,
      requires_officer_review: true,
    },
  ],
  warnings: ["Test-only review warning"],
};

test("upload, server state, requirements, conflicts and raw JSON", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/api/tenders/extract", async (route) => {
    expect(route.request().headers()["content-type"]).toContain(
      "multipart/form-data",
    );
    expect(route.request().postDataBuffer()?.toString()).toContain(
      "tender.pdf",
    );
    await route.fulfill({ json: extraction });
  });
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Analyze Tender" }),
  ).toBeDisabled();
  await page
    .getByLabel("Choose tender PDF")
    .setInputFiles({
      name: "tender.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.7\n%%EOF"),
    });
  await expect(page.getByText("tender.pdf", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Analyze Tender" }).click();
  await expect(page.getByText("✓ COMPLETE", { exact: true })).toBeVisible();
  await expect(page.getByText("OFFICER REVIEW", { exact: true })).toBeVisible();
  await expect(
    page.getByText("Conflicting Integrity Pact requirements", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Page 6", { exact: true })).toBeVisible();
  await expect(page.getByText("95%", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Documents", exact: true }).click();
  await expect(page.getByText("PAN Card", { exact: true })).toBeVisible();
  await page.getByText("View Raw JSON", { exact: true }).click();
  await expect(page.locator("pre")).toContainText("TEST-001");
  expect(errors).toEqual([]);
  await page.screenshot({
    path: "test-results/results-desktop.png",
    fullPage: true,
  });
});

test("mobile file removal, invalid selection and safe server error", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("**/api/tenders/extract", (route) =>
    route.fulfill({
      status: 503,
      json: {
        detail: {
          code: "configuration_error",
          message:
            "Set S3_BUCKET_NAME in the backend environment before uploading.",
        },
      },
    }),
  );
  await page.goto("/");
  await page
    .getByLabel("Choose tender PDF")
    .setInputFiles({
      name: "wrong.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("hello"),
    });
  await expect(page.getByRole("alert")).toContainText("Please select a PDF");
  await page
    .getByLabel("Choose tender PDF")
    .setInputFiles({
      name: "tender.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.7\n%%EOF"),
    });
  await page.getByLabel("Remove selected file").click();
  await expect(
    page.getByRole("button", { name: "Analyze Tender" }),
  ).toBeDisabled();
  await page
    .getByLabel("Choose tender PDF")
    .setInputFiles({
      name: "tender.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.7\n%%EOF"),
    });
  await page.getByRole("button", { name: "Analyze Tender" }).click();
  await expect(page.getByRole("alert")).toContainText("Set S3_BUCKET_NAME");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: "test-results/upload-mobile.png",
    fullPage: true,
  });
});
