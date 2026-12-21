CREATE TABLE "PackageDownloadStatistic" (
    "packageId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "downloads" INTEGER NOT NULL CHECK ("downloads" > 0),

    CONSTRAINT "PackageDownloadStatistic_pkey" PRIMARY KEY ("packageId", "date"),
    CONSTRAINT "PackageDownloadStatistic_packageId_fkey" FOREIGN KEY ("packageId")
        REFERENCES "Package"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "PackageDownloadStatistic_date_idx" ON "PackageDownloadStatistic"("date");
