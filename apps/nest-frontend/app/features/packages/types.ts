export type PackagesPage = ResponseSuccessData<"GET", "/api/v1/packages">;
export type PackageListItem = PackagesPage["data"][number];
export type PackageDetail = ResponseSuccessData<"GET", "/api/v1/packages/{name}">;
export type PackageVersion = ResponseSuccessData<
  "GET",
  "/api/v1/packages/{name}/versions/{version}"
>;
export type Publishable = ResponseSuccessData<"GET", "/api/v1/me/publishable/{name}">;
