import axios from "axios";
import type { Extraction } from "../types/tender";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "http://localhost:8000",
  timeout: Number(import.meta.env.VITE_API_TIMEOUT_MS || 7200000),
});

export async function extractTender(
  file: File,
  onUploaded?: () => void,
): Promise<Extraction> {
  const data = new FormData();
  data.append("file", file);
  const response = await api.post<Extraction>("/api/tenders/extract", data, {
    onUploadProgress: (event) => {
      if (event.total && event.loaded >= event.total) onUploaded?.();
    },
  });
  return response.data;
}

export function errorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    if (error.code === "ECONNABORTED")
      return "The request timed out. The server may still be processing; check its logs before retrying.";
    const detail = error.response?.data?.detail;
    if (typeof detail?.message === "string") return detail.message;
    if (error.response?.status === 413)
      return "This PDF exceeds the server upload limit.";
    if (error.response?.status === 422)
      return "The server could not validate this upload. Select a valid PDF and try again.";
    return "Could not complete the request. Check that the backend is running and reachable.";
  }
  return "Something went wrong while processing the tender. Please try again.";
}
