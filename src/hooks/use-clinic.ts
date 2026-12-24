import { useLoaderData } from "@tanstack/react-router";
import { clinicConfig } from "@/lib/clinic-config";

/** Clinic details the manager fills in on the management screen. An empty field is simply not shown. */
export function useClinic() {
  const details = useLoaderData({ from: "__root__" });
  return { phone: clinicConfig.phone, ...details };
}
