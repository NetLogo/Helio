import packageRules from "~/features/packages/package-rules.json";

const firstPageIndex = 0;

export async function fetchPackages(
  page: number,
  keyword?: string,
  limit: number = packageRules.pageLimit,
): Promise<PackagesPage> {
  const result = await useApi().GET("/api/v1/packages", {
    params: { query: { limit, page, keyword } },
  });
  return handleApiError(result, packageLiterals.when.fetchPackages);
}

export function fetchPackageSuggestions(keyword: string): Promise<PackagesPage> {
  return fetchPackages(firstPageIndex, keyword, packageRules.autocompleteLimit);
}

export async function fetchPackage(name: string): Promise<PackageDetail> {
  const result = await useApi().GET("/api/v1/packages/{name}", {
    params: { path: { name } },
  });
  return handleApiError(result, packageLiterals.when.fetchPackage);
}

export async function fetchPackageVersion(name: string, version: string): Promise<PackageVersion> {
  const result = await useApi().GET("/api/v1/packages/{name}/versions/{version}", {
    params: { path: { name, version } },
  });
  return handleApiError(result, packageLiterals.when.fetchPackageVersion);
}

export async function unpublishPackageVersion(name: string, version: string): Promise<void> {
  const result = await useApi().POST("/api/v1/packages/{name}/versions/{version}/unpublish", {
    params: { path: { name, version } },
  });
  handleApiError(result, packageLiterals.when.unpublishPackageVersion);
}

export async function checkPublishable(name: string, version?: string): Promise<Publishable> {
  const result = await useApi().GET("/api/v1/me/publishable/{name}", {
    params: { path: { name }, query: { version } },
  });
  return handleApiError(result, packageLiterals.when.checkPublishable);
}
