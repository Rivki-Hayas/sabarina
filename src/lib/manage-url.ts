import { clinicConfig } from "./clinic-config";

export const manageUrl = (id: string, key: string) =>
  `${clinicConfig.siteUrl}/manage?id=${id}&k=${key}`;
