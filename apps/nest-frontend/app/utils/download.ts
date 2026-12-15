export class DownloadFailedError extends Error {
  constructor(readonly status: number) {
    super(`Download failed with status ${status}`);
  }
}

export async function saveUrlAs(url: string, fileName: string): Promise<void> {
  const response = await fetch(url);
  if (!response.ok) throw new DownloadFailedError(response.status);
  const objectUrl = URL.createObjectURL(await response.blob());
  try {
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = fileName;
    anchor.click();
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
