import { queryOptions } from "@tanstack/react-query";
import { getHours, getProducts, getServiceAreas, getServices } from "./clinic.functions";

export const servicesQuery = queryOptions({
  queryKey: ["services"],
  queryFn: () => getServices(),
  staleTime: 30_000,
});
export const areasQuery = queryOptions({
  queryKey: ["areas"],
  queryFn: () => getServiceAreas(),
  staleTime: 30_000,
});
export const hoursQuery = queryOptions({
  queryKey: ["hours"],
  queryFn: () => getHours(),
  staleTime: 30_000,
});
export const productsQuery = queryOptions({
  queryKey: ["products"],
  queryFn: () => getProducts(),
  staleTime: 5 * 60_000,
});
