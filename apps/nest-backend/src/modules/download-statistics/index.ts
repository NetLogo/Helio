import type makeDownloadStatisticsRepository from '#src/modules/download-statistics/download-statistics.repository.ts';
import type makeDownloadStatisticsService from '#src/modules/download-statistics/download-statistics.service.ts';

declare global {
  export interface Dependencies {
    downloadStatisticsRepository: ReturnType<typeof makeDownloadStatisticsRepository>;
    downloadStatisticsService: ReturnType<typeof makeDownloadStatisticsService>;
  }
}
